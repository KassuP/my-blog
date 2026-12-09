
#!/bin/bash

set -e

# 进入博客项目目录
cd "$(dirname "$0")"

echo "===== Building Hugo Blog ====="

hugo --minify

echo "===== Uploading to VPS ====="

rsync -avz --delete \
    public/ \
    root@81.31.232.192:/var/www/blog/public/

echo "===== Deployment Completed ====="

# Git 提交，附带更新时间
git add .
git commit -m "Update blog - $TIME"
git push

echo "===== Git Push Completed ====="
