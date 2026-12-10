# Rsync Runner

桌面端 Obsidian 插件：点击左侧 ♻️ 按钮或运行命令“执行同步脚本”，调用设置中的 shell 脚本。显示脚本的 stdout 状态行；失败时额外显示退出码和最后一条错误信息，支持超时终止。

## 安装

1. 在此目录运行 `npm install && npm run build`。
2. 将 `manifest.json`、`main.js` 复制到库目录 `.obsidian/plugins/rsync/`。
3. 在 Obsidian 设置中启用插件并设置脚本路径和超时。

## 密码

插件使用设置中的 SSH 私钥启动临时 `ssh-agent`，同步脚本可通过该 agent 使用私钥。若私钥已加密，可填写口令；口令保存在 Obsidian 插件数据文件中，不是加密存储。不要把口令写入脚本或输出日志。

脚本由 Bash 执行。macOS 图形界面启动 Obsidian 时，插件会将常见 Homebrew 路径加入脚本的 `PATH`。
