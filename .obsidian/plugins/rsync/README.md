# Rsync Runner

桌面端 Obsidian 插件：点击左侧 ♻️ 按钮或运行命令“执行同步脚本”，调用设置中的 shell 脚本。stdout/stderr 每行通过右上角通知显示，支持超时终止。

## 安装

1. 在此目录运行 `npm install && npm run build`。
2. 将 `manifest.json`、`main.js`、`styles.css`（如有）复制到库目录 `.obsidian/plugins/rsync-runner/`。
3. 在 Obsidian 设置中启用插件并设置脚本路径和超时。

## 密码

插件设置里的密码保存在 Obsidian 插件数据文件中，不是加密存储。执行时它会以 `RSYNC_VPS_PASSWORD` 环境变量提供给脚本。rsync over SSH 推荐改用 SSH 密钥；rsync 原生命令一般不能从环境变量接收远端密码。避免把密码打印到脚本输出或日志。
