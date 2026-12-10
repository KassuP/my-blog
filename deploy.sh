
#!/bin/bash

set -e

# 进入博客项目目录
cd "$(dirname "$0")"

echo "===== Building Hugo Blog ====="

hugo --minify >/dev/null

echo "===== Uploading to VPS ====="

rsync -avz --delete \
    public/ \
    root@81.31.232.192:/var/www/blog/public/ >/dev/null

echo "===== Deployment Completed ====="

# Git 提交，附带更新时间
git add . >/dev/null
if git diff --cached --quiet; then
    echo "No Git changes to commit"
else
    git commit -m "Update blog - $(date '+%Y-%m-%d %H:%M:%S')" >/dev/null
fi
git push >/dev/null

echo "===== Git Push Completed ====="
