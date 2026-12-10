var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// main.ts
var main_exports = {};
__export(main_exports, {
  default: () => RsyncRunnerPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian = require("obsidian");
var import_child_process = require("child_process");
var path = __toESM(require("path"));
var os = __toESM(require("os"));
var fs = __toESM(require("fs"));
var net = __toESM(require("net"));
var DEFAULTS = { scriptPath: "", timeoutSeconds: 300, privateKeyPath: "", keyPassphrase: "" };
var RsyncRunnerPlugin = class extends import_obsidian.Plugin {
  constructor() {
    super(...arguments);
    this.settings = { ...DEFAULTS };
    this.running = false;
  }
  async onload() {
    this.settings = Object.assign({}, DEFAULTS, await this.loadData());
    this.addRibbonIcon("refresh-cw", "\u6267\u884C\u540C\u6B65\u811A\u672C", () => void this.runScript());
    this.addSettingTab(new RunnerSettingTab(this.app, this));
    this.addCommand({ id: "run-sync-script", name: "\u6267\u884C\u540C\u6B65\u811A\u672C", callback: () => void this.runScript() });
  }
  async saveSettings() {
    await this.saveData(this.settings);
  }
  async runScript() {
    if (this.running) {
      new import_obsidian.Notice("\u540C\u6B65\u4EFB\u52A1\u5DF2\u5728\u8FD0\u884C");
      return;
    }
    const script = this.settings.scriptPath.trim();
    if (!script) {
      new import_obsidian.Notice("\u8BF7\u5148\u5728\u63D2\u4EF6\u8BBE\u7F6E\u4E2D\u6307\u5B9A\u811A\u672C\u8DEF\u5F84");
      return;
    }
    this.running = true;
    new import_obsidian.Notice("\u5F00\u59CB\u6267\u884C\u540C\u6B65\u811A\u672C");
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "obsidian-rsync-"));
    const socketPath = path.join(dir, "agent.sock");
    let agent;
    let child;
    let finished = false;
    let timedOut = false;
    let buffer = "";
    let agentServer;
    const cleanup = () => {
      if (finished)
        return;
      finished = true;
      if (agent && agent.exitCode === null)
        agent.kill("SIGTERM");
      agentServer?.close();
      try {
        fs.rmSync(dir, { recursive: true, force: true });
      } catch {
      }
      this.running = false;
    };
    const consume = (chunk) => {
      buffer += chunk.toString("utf8");
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? "";
      for (const line of lines)
        if (line.trim())
          new import_obsidian.Notice(line, 7e3);
    };
    const launchScript = () => {
      if (finished)
        return;
      try {
        const env = { ...process.env, SSH_AUTH_SOCK: socketPath };
        child = (0, import_child_process.spawn)("/bin/sh", [script], { cwd: path.dirname(script), env, stdio: ["ignore", "pipe", "pipe"] });
        child.stdout.on("data", consume);
        child.stderr.on("data", consume);
        child.on("error", (err) => {
          new import_obsidian.Notice(`\u542F\u52A8\u5931\u8D25\uFF1A${err.message}`, 1e4);
          cleanup();
        });
        child.on("close", (code) => {
          if (buffer.trim())
            new import_obsidian.Notice(buffer.trim(), 7e3);
          if (!timedOut)
            new import_obsidian.Notice(code === 0 ? "\u540C\u6B65\u5B8C\u6210" : `\u540C\u6B65\u5931\u8D25\uFF08\u9000\u51FA\u7801 ${code ?? "\u672A\u77E5"}\uFF09`, 1e4);
          cleanup();
        });
      } catch (err) {
        new import_obsidian.Notice(`\u542F\u52A8\u5931\u8D25\uFF1A${String(err)}`, 1e4);
        cleanup();
      }
    };
    const timeout = window.setTimeout(() => {
      timedOut = true;
      child?.kill("SIGTERM");
      window.setTimeout(() => {
        if (child?.exitCode === null)
          child.kill("SIGKILL");
        cleanup();
      }, 3e3);
      new import_obsidian.Notice(`\u540C\u6B65\u8D85\u65F6\u5931\u8D25\uFF08${this.settings.timeoutSeconds}s\uFF09`, 1e4);
    }, Math.max(1, this.settings.timeoutSeconds) * 1e3);
    try {
      const key = this.settings.privateKeyPath.trim();
      if (!key)
        throw new Error("\u8BF7\u5148\u5728\u8BBE\u7F6E\u4E2D\u6307\u5B9A SSH \u79C1\u94A5\u6587\u4EF6\u8DEF\u5F84");
      if (!fs.existsSync(key))
        throw new Error("\u627E\u4E0D\u5230 SSH \u79C1\u94A5\u6587\u4EF6");
      const env = { ...process.env, SSH_AUTH_SOCK: socketPath };
      agent = (0, import_child_process.spawn)("ssh-agent", ["-a", socketPath, "-D"], { env, stdio: ["ignore", "pipe", "pipe"] });
      agent.on("error", (err) => {
        clearTimeout(timeout);
        new import_obsidian.Notice(`\u65E0\u6CD5\u542F\u52A8 ssh-agent\uFF1A${err.message}`, 1e4);
        cleanup();
      });
      agentServer = net.createServer((socket) => {
        let sent = false;
        const done = (passphrase) => {
          if (sent || socket.destroyed)
            return;
          sent = true;
          const add = (0, import_child_process.spawn)("ssh-add", ["-t", "1h", key], { env, stdio: ["pipe", "pipe", "pipe"] });
          let errout = "";
          add.stderr.on("data", (d) => errout += d.toString());
          add.on("close", (code) => {
            socket.end("HTTP/1.1 200 OK\r\nContent-Length: 2\r\n\r\nOK");
            if (code !== 0 && errout.trim())
              new import_obsidian.Notice(`SSH \u79C1\u94A5\u52A0\u8F7D\u5931\u8D25\uFF1A${errout.trim()}`, 1e4);
            else
              launchScript();
          });
          add.stdin.end(passphrase ? `${passphrase}
` : "");
        };
        if (this.settings.keyPassphrase)
          done(this.settings.keyPassphrase);
        else {
          let request = "";
          socket.on("data", (d) => {
            request += d.toString();
            if (/SSH_ASKPASS_PROMPT=.+/.test(request))
              done("");
            else if (request.includes("\r\n\r\n") && !request.includes("SSH_ASKPASS_PROMPT"))
              done("");
          });
        }
      });
      agentServer.listen(socketPath, () => {
        const addEnv = { ...env, SSH_ASKPASS: "/usr/bin/false", SSH_ASKPASS_REQUIRE: "never" };
        const add = (0, import_child_process.spawn)("ssh-add", ["-t", "1h", key], { env: addEnv, stdio: ["pipe", "pipe", "pipe"] });
        let errout = "";
        add.stderr.on("data", (d) => errout += d.toString());
        add.on("close", (code) => {
          if (code === 0)
            launchScript();
          else {
            if (!this.settings.keyPassphrase) {
              clearTimeout(timeout);
              new import_obsidian.Notice(`\u52A0\u8F7D\u79C1\u94A5\u5931\u8D25\uFF1A${errout.trim() || "\u82E5\u79C1\u94A5\u6709\u53E3\u4EE4\uFF0C\u8BF7\u586B\u5199\u5BC6\u94A5\u53E3\u4EE4"}`, 1e4);
              cleanup();
              return;
            }
            const retry = (0, import_child_process.spawn)("ssh-add", ["-t", "1h", key], { env, stdio: ["pipe", "ignore", "pipe"] });
            retry.stdin.end(`${this.settings.keyPassphrase}
`);
            retry.on("close", (rc) => {
              if (rc === 0)
                launchScript();
              else {
                clearTimeout(timeout);
                new import_obsidian.Notice("SSH \u79C1\u94A5\u6216\u53E3\u4EE4\u65E0\u6548", 1e4);
                cleanup();
              }
            });
          }
        });
      });
    } catch (err) {
      clearTimeout(timeout);
      new import_obsidian.Notice(String(err), 1e4);
      cleanup();
    }
    const originalClose = child?.listenerCount("close");
  }
};
var RunnerSettingTab = class extends import_obsidian.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  display() {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.createEl("h2", { text: "Rsync Runner \u8BBE\u7F6E" });
    new import_obsidian.Setting(containerEl).setName("Shell \u811A\u672C\u8DEF\u5F84").setDesc("\u4F8B\u5982 /Users/me/bin/sync.sh\u3002\u811A\u672C\u7531 /bin/sh \u6267\u884C\u3002").addText((t) => t.setPlaceholder("/path/to/sync.sh").setValue(this.plugin.settings.scriptPath).onChange(async (v) => {
      this.plugin.settings.scriptPath = v.trim();
      await this.plugin.saveSettings();
    }));
    new import_obsidian.Setting(containerEl).setName("\u8D85\u65F6\uFF08\u79D2\uFF09").setDesc("\u8D85\u65F6\u540E\u7EC8\u6B62\u811A\u672C\u5E76\u63D0\u793A\u5931\u8D25\u3002").addText((t) => t.setPlaceholder("300").setValue(String(this.plugin.settings.timeoutSeconds)).onChange(async (v) => {
      const n = Number(v);
      if (Number.isFinite(n) && n > 0) {
        this.plugin.settings.timeoutSeconds = Math.floor(n);
        await this.plugin.saveSettings();
      }
    }));
    new import_obsidian.Setting(containerEl).setName("SSH \u79C1\u94A5\u6587\u4EF6").setDesc("\u586B\u5199\u672C\u673A\u79C1\u94A5\u8DEF\u5F84\uFF0C\u4F8B\u5982 ~/.ssh/id_ed25519\uFF08\u8BF7\u4F7F\u7528\u5B8C\u6574\u8DEF\u5F84\uFF09\u3002\u79C1\u94A5\u4E0D\u4F1A\u590D\u5236\u5230\u63D2\u4EF6\u76EE\u5F55\u3002").addText((t) => t.setPlaceholder("/Users/me/.ssh/id_ed25519").setValue(this.plugin.settings.privateKeyPath).onChange(async (v) => {
      this.plugin.settings.privateKeyPath = v.trim();
      await this.plugin.saveSettings();
    }));
    new import_obsidian.Setting(containerEl).setName("\u79C1\u94A5\u53E3\u4EE4\uFF08\u53EF\u9009\uFF09").setDesc("\u53EA\u5728\u79C1\u94A5\u5DF2\u52A0\u5BC6\u65F6\u586B\u5199\uFF1B\u6B64\u53E3\u4EE4\u4FDD\u5B58\u5728 Obsidian \u63D2\u4EF6\u6570\u636E\u4E2D\u3002").addText((t) => {
      t.inputEl.type = "password";
      t.setValue(this.plugin.settings.keyPassphrase).onChange(async (v) => {
        this.plugin.settings.keyPassphrase = v;
        await this.plugin.saveSettings();
      });
    });
  }
};
