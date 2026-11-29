#!/bin/bash
# 发布：校验 → 生成页面 → 推 GitHub 开源仓库 → 部署 Cloudflare Pages。
# 用法：bash scripts/publish.sh "更新说明"
# 维护者本机用：开源仓库的 git 历史放在 $AITI_PUBLISH_DIR（默认 ~/.cache/aiti-publish），源码目录本身不带 .git。
set -euo pipefail
SRC="$(cd "$(dirname "$0")/.." && pwd)"
REPO="${AITI_REPO:-chennian080403/aiti}"
PROJECT="${AITI_PAGES_PROJECT:-aiti}"
STAGE="${AITI_PUBLISH_DIR:-$HOME/.cache/aiti-publish}"
MSG="${1:-更新}"

cd "$SRC"
node scripts/simulate.cjs 20000 >/dev/null || { echo "✗ 模拟校验没过，先跑 node scripts/simulate.cjs 看哪里错"; exit 1; }
node scripts/build-pages.cjs >/dev/null
# 外发前查个人痕迹
# （域名 huazaiai.dpdns.org 本来就公开，不算；本脚本自己不查）
if grep -rniE "/Users/|huazai([^a]|$)|花再|华仔|花仔|@gmail|@qq\.com" --exclude-dir=.git --exclude=publish.sh . ; then echo "✗ 有个人痕迹，先清掉"; exit 1; fi

if [ ! -d "$STAGE/.git" ]; then
  mkdir -p "$STAGE"
  git clone -q "https://github.com/$REPO.git" "$STAGE" 2>/dev/null || { git -C "$STAGE" init -q -b main; git -C "$STAGE" remote add origin "https://github.com/$REPO.git"; }
fi
# 公开仓库用 GitHub 匿名邮箱提交，不暴露个人邮箱
GH_ID=$(gh api user --jq .id 2>/dev/null || true)
[ -n "$GH_ID" ] && git -C "$STAGE" config user.email "$GH_ID+${REPO%%/*}@users.noreply.github.com" && git -C "$STAGE" config user.name "${REPO%%/*}"
rsync -a --delete --exclude .git --exclude .DS_Store "$SRC/" "$STAGE/"
cd "$STAGE"
git add -A
if git diff --cached --quiet; then echo "· GitHub：没有改动"; else git commit -q -m "$MSG" && git push -q -u origin main && echo "✓ GitHub：已推送 $REPO"; fi

if [ -z "${CLOUDFLARE_API_TOKEN:-}" ] && [ -f "$HOME/Library/Preferences/.wrangler/config/default.toml" ]; then
  CLOUDFLARE_API_TOKEN=$(python3 -c 'import re,pathlib; m=re.search(r"oauth_token\s*=\s*\"([^\"]+)\"", pathlib.Path.home().joinpath("Library/Preferences/.wrangler/config/default.toml").read_text()); print(m.group(1) if m else "")' 2>/dev/null || true)
  [ -n "$CLOUDFLARE_API_TOKEN" ] && export CLOUDFLARE_API_TOKEN
fi
npx --yes wrangler@latest pages deploy "$STAGE" --project-name "$PROJECT" --branch main --commit-dirty=true --commit-message "$MSG" 2>&1 | grep -E "✨|Deployment complete|https://|ERROR|✘" || true
echo "✓ 完成：https://aiti.huazaiai.dpdns.org"
