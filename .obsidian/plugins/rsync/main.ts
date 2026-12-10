import { App, Notice, Plugin, PluginSettingTab, Setting } from 'obsidian';
import { spawn, ChildProcessWithoutNullStreams, ChildProcess } from 'child_process';
import * as path from 'path';
import * as os from 'os';
import * as fs from 'fs';

interface RunnerSettings { scriptPath: string; timeoutSeconds: number; privateKeyPath: string; keyPassphrase: string; }
const DEFAULTS: RunnerSettings = { scriptPath: '', timeoutSeconds: 300, privateKeyPath: '', keyPassphrase: '' };

export default class RsyncRunnerPlugin extends Plugin {
  settings: RunnerSettings = { ...DEFAULTS };
  private running = false;
  async onload() {
    this.settings = Object.assign({}, DEFAULTS, await this.loadData());
    this.addRibbonIcon('refresh-cw', '执行同步脚本', () => void this.runScript());
    this.addSettingTab(new RunnerSettingTab(this.app, this));
    this.addCommand({ id: 'run-sync-script', name: '执行同步脚本', callback: () => void this.runScript() });
  }
  async saveSettings() { await this.saveData(this.settings); }
  async runScript() {
    if (this.running) { new Notice('同步任务已在运行'); return; }
    const scriptSetting = this.settings.scriptPath.trim();
    if (!scriptSetting) { new Notice('请先在插件设置中指定脚本路径'); return; }
    const script = path.resolve(scriptSetting);
    if (!fs.existsSync(script)) { new Notice('找不到同步脚本'); return; }
    this.running = true;
    let dir: string;
    try { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'obsidian-rsync-')); }
    catch (err) { this.running = false; new Notice(`无法创建临时目录：${String(err)}`, 10000); return; }
    const socketPath = path.join(dir, 'agent.sock');
    let agent: ChildProcess | undefined;
    let child: ChildProcessWithoutNullStreams | undefined;
    let addProcess: ChildProcess | undefined;
    let finished = false;
    let timedOut = false;
    let buffer = '';
    let stderrBuffer = '';
    let agentError = '';
    let timeout: number | undefined;
    let killTimeout: number | undefined;
    let socketCheckTimeout: number | undefined;
    const key = this.settings.privateKeyPath.trim();
    const keyPassphrase = this.settings.keyPassphrase;
    const pathEntries = ['/opt/homebrew/bin', '/usr/local/bin', process.env.PATH ?? ''];
    const env = {
      ...process.env,
      PATH: pathEntries.filter(Boolean).join(path.delimiter),
      SSH_AUTH_SOCK: socketPath,
    };
    const cleanup = () => {
      if (finished) return;
      finished = true;
      if (timeout !== undefined) window.clearTimeout(timeout);
      if (killTimeout !== undefined) window.clearTimeout(killTimeout);
      if (socketCheckTimeout !== undefined) window.clearTimeout(socketCheckTimeout);
      if (child?.exitCode === null) child.kill('SIGTERM');
      if (addProcess?.exitCode === null) addProcess.kill('SIGTERM');
      if (agent && agent.exitCode === null) agent.kill('SIGTERM');
      try { fs.rmSync(dir, { recursive: true, force: true }); }
      catch (err) { new Notice(`清理临时文件失败：${String(err)}`, 10000); }
      this.running = false;
    };
    const fail = (message: string) => {
      if (finished) return;
      new Notice(message, 10000);
      cleanup();
    };
    const consume = (chunk: Buffer) => {
      buffer += chunk.toString('utf8');
      const lines = buffer.split(/\r?\n/); buffer = lines.pop() ?? '';
      for (const line of lines) if (line.trim()) new Notice(line, 7000);
    };
    const launchScript = () => {
      if (finished) return;
      try {
        child = spawn('/bin/bash', [script], { cwd: path.dirname(script), env, stdio: ['ignore', 'pipe', 'pipe'] });
          child.stdout.on('data', consume);
          child.stderr.on('data', chunk => { stderrBuffer = (stderrBuffer + chunk.toString('utf8')).slice(-4000); });
        child.on('error', err => fail(`启动失败：${err.message}`));
        child.on('close', code => {
          if (finished) return;
          if (buffer.trim()) new Notice(buffer.trim(), 7000);
            if (!timedOut && code !== 0) {
              const details = stderrBuffer.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
              const lastError = details[details.length - 1];
              new Notice(`同步失败（退出码 ${code ?? '未知'}）${lastError ? `：${lastError}` : ''}`, 10000);
            }
          cleanup();
        });
      } catch (err) { fail(`启动失败：${String(err)}`); }
    };
    const timeoutSeconds = Number.isFinite(this.settings.timeoutSeconds) && this.settings.timeoutSeconds > 0
      ? Math.max(1, Math.floor(this.settings.timeoutSeconds))
      : DEFAULTS.timeoutSeconds;
    timeout = window.setTimeout(() => {
      timedOut = true;
      child?.kill('SIGTERM');
      addProcess?.kill('SIGTERM');
      new Notice(`同步超时失败（${timeoutSeconds}s）`, 10000);
      if (!child && !addProcess) { cleanup(); return; }
      killTimeout = window.setTimeout(() => {
        if (child?.exitCode === null) child.kill('SIGKILL');
        if (addProcess?.exitCode === null) addProcess.kill('SIGKILL');
        cleanup();
      }, 3000);
    }, timeoutSeconds * 1000);
    try {
      if (!key) throw new Error('请先在设置中指定 SSH 私钥文件路径');
      if (!fs.existsSync(key)) throw new Error('找不到 SSH 私钥文件');
      const askpassPath = path.join(dir, 'askpass.sh');
      const addKey = () => {
        if (finished) return;
        const addEnv: NodeJS.ProcessEnv = {
          ...env,
          SSH_ASKPASS: keyPassphrase ? askpassPath : '/usr/bin/false',
          SSH_ASKPASS_REQUIRE: 'force',
          DISPLAY: process.env.DISPLAY || ':0',
        };
        if (keyPassphrase) {
          fs.writeFileSync(askpassPath, '#!/bin/sh\nprintf "%s\\n" "$OBSIDIAN_SSH_KEY_PASSPHRASE"\n', { mode: 0o700 });
          addEnv.OBSIDIAN_SSH_KEY_PASSPHRASE = keyPassphrase;
        }
        addProcess = spawn('ssh-add', ['-t', '1h', key], { env: addEnv, stdio: ['ignore', 'ignore', 'pipe'] });
        let errout = '';
        addProcess.stderr?.on('data', data => { errout += data.toString(); });
        addProcess.on('error', err => fail(`无法启动 ssh-add：${err.message}`));
        addProcess.on('close', code => {
          if (finished) return;
          if (code === 0) { launchScript(); return; }
          const reason = errout.trim() || '请检查私钥文件及口令';
          fail(`加载 SSH 私钥失败：${reason}`);
        });
      };

      agent = spawn('ssh-agent', ['-a', socketPath, '-D'], { env, stdio: ['ignore', 'ignore', 'pipe'] });
      agent.stderr?.on('data', data => { agentError += data.toString(); });
      agent.on('error', err => fail(`无法启动 ssh-agent：${err.message}`));
      agent.on('close', code => {
        if (!finished && !child && !addProcess) {
          fail(`ssh-agent 意外退出（退出码 ${code ?? '未知'}）${agentError.trim() ? `：${agentError.trim()}` : ''}`);
        }
      });

      const startedAt = Date.now();
      const waitForSocket = () => {
        if (finished) return;
        if (fs.existsSync(socketPath)) { addKey(); return; }
        if (Date.now() - startedAt >= 5000) {
          fail(`ssh-agent 未能创建 socket${agentError.trim() ? `：${agentError.trim()}` : ''}`);
          return;
        }
        socketCheckTimeout = window.setTimeout(waitForSocket, 50);
      };
      waitForSocket();
    } catch (err) { fail(String(err)); }
  }
}
class RunnerSettingTab extends PluginSettingTab {
  plugin: RsyncRunnerPlugin;
  constructor(app: App, plugin: RsyncRunnerPlugin) { super(app, plugin); this.plugin = plugin; }
  display() {
    const { containerEl } = this; containerEl.empty();
    containerEl.createEl('h2', { text: 'Rsync Runner 设置' });
    new Setting(containerEl).setName('Shell 脚本路径').setDesc('例如 /Users/me/bin/sync.sh。脚本由 Bash 执行。').addText(t => t.setPlaceholder('/path/to/sync.sh').setValue(this.plugin.settings.scriptPath).onChange(async v => { this.plugin.settings.scriptPath = v.trim(); await this.plugin.saveSettings(); }));
    new Setting(containerEl).setName('超时（秒）').setDesc('超时后终止脚本并提示失败。').addText(t => t.setPlaceholder('300').setValue(String(this.plugin.settings.timeoutSeconds)).onChange(async v => { const n = Number(v); if (Number.isFinite(n) && n > 0) { this.plugin.settings.timeoutSeconds = Math.floor(n); await this.plugin.saveSettings(); } }));
    new Setting(containerEl).setName('SSH 私钥文件').setDesc('填写本机私钥路径，例如 ~/.ssh/id_ed25519（请使用完整路径）。私钥不会复制到插件目录。').addText(t => t.setPlaceholder('/Users/me/.ssh/id_ed25519').setValue(this.plugin.settings.privateKeyPath).onChange(async v => { this.plugin.settings.privateKeyPath = v.trim(); await this.plugin.saveSettings(); }));
    new Setting(containerEl).setName('私钥口令（可选）').setDesc('只在私钥已加密时填写；此口令保存在 Obsidian 插件数据中。').addText(t => { t.inputEl.type = 'password'; t.setValue(this.plugin.settings.keyPassphrase).onChange(async v => { this.plugin.settings.keyPassphrase = v; await this.plugin.saveSettings(); }); });
  }
}
