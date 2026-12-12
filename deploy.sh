#!/usr/bin/env bash
set -e

echo "🐜 Project RedAnt93 — 1-Click Run & GitHub Pages Deploy"
echo ""
echo "  [1] Run Local Dev Server (Vite + HMR)"
echo "  [2] Git Commit & Push to GitHub Pages (main)"
echo ""
read -p "Choose action [1 or 2]: " ACTION

if [ "$ACTION" = "1" ]; then
  if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies..."
    npm install
  fi
  echo "🚀 Starting Project RedAnt93 local dev server..."
  npm run dev
elif [ "$ACTION" = "2" ]; then
  if [ ! -d ".git" ]; then
    git init
    git branch -M main
    read -p "Paste your GitHub repo URL (e.g. https://github.com/user/redant93.git): " REPO_URL
    git remote add origin "$REPO_URL"
  fi
  echo "🔍 Running TypeScript & production build check..."
  npm run build
  git add .
  read -p "Commit message [Deploy Project RedAnt93]: " MSG
  MSG=${MSG:-"Deploy Project RedAnt93"}
  git commit -m "$MSG" || echo "ℹ️ No new changes to commit."
  git push -u origin main
  echo "✅ Pushed to main! GitHub Actions (.github/workflows/deploy.yml) is deploying to GitHub Pages."
else
  echo "❌ Invalid choice. Run ./deploy.sh again and select 1 or 2."
  exit 1
fi
