import { App, Notice, Plugin, PluginSettingTab, Setting } from 'obsidian';
import { spawn, ChildProcessWithoutNullStreams, ChildProcess } from 'child_process';
import * as path from 'path';
import * as os from 'os';
import * as fs from 'fs';
import * as net from 'net';
import { randomBytes } from 'crypto';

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
    const script = this.settings.scriptPath.trim();
    if (!script) { new Notice('请先在插件设置中指定脚本路径'); return; }
    this.running = true;
    new Notice('开始执行同步脚本');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'obsidian-rsync-'));
    const socketPath = path.join(dir, 'agent.sock');
    let agent: ChildProcess | undefined;
    let child: ChildProcessWithoutNullStreams | undefined;
    let finished = false;
    let timedOut = false;
    let buffer = '';
    let agentServer: net.Server | undefined;
    const cleanup = () => {
      if (finished) return;
      finished = true;
      if (agent && agent.exitCode === null) agent.kill('SIGTERM');
      agentServer?.close();
      try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* best effort */ }
      this.running = false;
    };
    const consume = (chunk: Buffer) => {
      buffer += chunk.toString('utf8');
      const lines = buffer.split(/\r?\n/); buffer = lines.pop() ?? '';
      for (const line of lines) if (line.trim()) new Notice(line, 7000);
    };
    const launchScript = () => {
      if (finished) return;
      try {
        const env = { ...process.env, SSH_AUTH_SOCK: socketPath };
        child = spawn('/bin/sh', [script], { cwd: path.dirname(script), env, stdio: ['ignore', 'pipe', 'pipe'] });
        child.stdout.on('data', consume); child.stderr.on('data', consume);
        child.on('error', err => { new Notice(`启动失败：${err.message}`, 10000); cleanup(); });
        child.on('close', code => {
          if (buffer.trim()) new Notice(buffer.trim(), 7000);
          if (!timedOut) new Notice(code === 0 ? '同步完成' : `同步失败（退出码 ${code ?? '未知'}）`, 10000);
          cleanup();
        });
      } catch (err) { new Notice(`启动失败：${String(err)}`, 10000); cleanup(); }
    };
    const timeout = window.setTimeout(() => {
      timedOut = true;
      child?.kill('SIGTERM');
      window.setTimeout(() => { if (child?.exitCode === null) child.kill('SIGKILL'); cleanup(); }, 3000);
      new Notice(`同步超时失败（${this.settings.timeoutSeconds}s）`, 10000);
    }, Math.max(1, this.settings.timeoutSeconds) * 1000);
    try {
      const key = this.settings.privateKeyPath.trim();
      if (!key) throw new Error('请先在设置中指定 SSH 私钥文件路径');
      if (!fs.existsSync(key)) throw new Error('找不到 SSH 私钥文件');
      const env = { ...process.env, SSH_AUTH_SOCK: socketPath };
      agent = spawn('ssh-agent', ['-a', socketPath, '-D'], { env, stdio: ['ignore', 'pipe', 'pipe'] });
      agent.on('error', err => { clearTimeout(timeout); new Notice(`无法启动 ssh-agent：${err.message}`, 10000); cleanup(); });
      agentServer = net.createServer(socket => {
        let sent = false;
        const done = (passphrase: string) => {
          if (sent || socket.destroyed) return; sent = true;
          const add = spawn('ssh-add', ['-t', '1h', key], { env, stdio: ['pipe', 'pipe', 'pipe'] });
          let errout = ''; add.stderr.on('data', d => errout += d.toString());
          add.on('close', code => {
            socket.end('HTTP/1.1 200 OK\r\nContent-Length: 2\r\n\r\nOK');
            if (code !== 0 && errout.trim()) new Notice(`SSH 私钥加载失败：${errout.trim()}`, 10000);
            else launchScript();
          });
          add.stdin.end(passphrase ? `${passphrase}\n` : '');
        };
        if (this.settings.keyPassphrase) done(this.settings.keyPassphrase);
        else {
          let request = ''; socket.on('data', d => {
            request += d.toString();
            if (/SSH_ASKPASS_PROMPT=.+/.test(request)) done('');
            else if (request.includes('\r\n\r\n') && !request.includes('SSH_ASKPASS_PROMPT')) done('');
          });
        }
      });
      agentServer.listen(socketPath, () => {
        const addEnv = { ...env, SSH_ASKPASS: '/usr/bin/false', SSH_ASKPASS_REQUIRE: 'never' };
        const add = spawn('ssh-add', ['-t', '1h', key], { env: addEnv, stdio: ['pipe', 'pipe', 'pipe'] });
        let errout = ''; add.stderr.on('data', d => errout += d.toString());
        add.on('close', code => {
          // ssh-add without a passphrase succeeds for unencrypted keys; encrypted keys need explicit passphrase.
          if (code === 0) launchScript();
          else {
            if (!this.settings.keyPassphrase) { clearTimeout(timeout); new Notice(`加载私钥失败：${errout.trim() || '若私钥有口令，请填写密钥口令'}`, 10000); cleanup(); return; }
            const retry = spawn('ssh-add', ['-t', '1h', key], { env, stdio: ['pipe', 'ignore', 'pipe'] });
            retry.stdin.end(`${this.settings.keyPassphrase}\n`);
            retry.on('close', rc => { if (rc === 0) launchScript(); else { clearTimeout(timeout); new Notice('SSH 私钥或口令无效', 10000); cleanup(); } });
          }
        });
      });
    } catch (err) { clearTimeout(timeout); new Notice(String(err), 10000); cleanup(); }
    const originalClose = child?.listenerCount('close'); void originalClose;
  }
}
class RunnerSettingTab extends PluginSettingTab {
  plugin: RsyncRunnerPlugin;
  constructor(app: App, plugin: RsyncRunnerPlugin) { super(app, plugin); this.plugin = plugin; }
  display() {
    const { containerEl } = this; containerEl.empty();
    containerEl.createEl('h2', { text: 'Rsync Runner 设置' });
    new Setting(containerEl).setName('Shell 脚本路径').setDesc('例如 /Users/me/bin/sync.sh。脚本由 /bin/sh 执行。').addText(t => t.setPlaceholder('/path/to/sync.sh').setValue(this.plugin.settings.scriptPath).onChange(async v => { this.plugin.settings.scriptPath = v.trim(); await this.plugin.saveSettings(); }));
    new Setting(containerEl).setName('超时（秒）').setDesc('超时后终止脚本并提示失败。').addText(t => t.setPlaceholder('300').setValue(String(this.plugin.settings.timeoutSeconds)).onChange(async v => { const n = Number(v); if (Number.isFinite(n) && n > 0) { this.plugin.settings.timeoutSeconds = Math.floor(n); await this.plugin.saveSettings(); } }));
    new Setting(containerEl).setName('SSH 私钥文件').setDesc('填写本机私钥路径，例如 ~/.ssh/id_ed25519（请使用完整路径）。私钥不会复制到插件目录。').addText(t => t.setPlaceholder('/Users/me/.ssh/id_ed25519').setValue(this.plugin.settings.privateKeyPath).onChange(async v => { this.plugin.settings.privateKeyPath = v.trim(); await this.plugin.saveSettings(); }));
    new Setting(containerEl).setName('私钥口令（可选）').setDesc('只在私钥已加密时填写；此口令保存在 Obsidian 插件数据中。').addText(t => { t.inputEl.type = 'password'; t.setValue(this.plugin.settings.keyPassphrase).onChange(async v => { this.plugin.settings.keyPassphrase = v; await this.plugin.saveSettings(); }); });
  }
}
