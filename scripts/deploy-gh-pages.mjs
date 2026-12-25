import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectDir = path.resolve(__dirname, '..');
const distDir = path.join(projectDir, 'dist');

// 独立仓库发布脚本（默认仅推送本应用独立仓库，不再触碰 ICU-app）
const REMOTE_URL =
  process.env.PAGES_REMOTE_URL || 'https://github.com/luzjsnow/npc-diet-guide.git';
const BRANCH = process.env.PAGES_BRANCH || 'gh-pages';

if (REMOTE_URL.toLowerCase().includes('icu-app')) {
  console.error('安全拦截：本脚本已与 ICU-app 彻底解耦，禁止向 ICU-app 推送。');
  process.exit(1);
}

for (const rel of ['index.html', 'sw.js', 'manifest.webmanifest']) {
  if (!fs.existsSync(path.join(distDir, rel))) {
    console.error(`构建产物缺少 ${rel}，请先运行 npm run build`);
    process.exit(1);
  }
}

const pkg = JSON.parse(fs.readFileSync(path.join(projectDir, 'package.json'), 'utf-8'));
const version = pkg.version || '1.0.0';
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'npc-diet-guide-pages-'));

function copyRecursive(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) copyRecursive(srcPath, destPath);
    else fs.copyFileSync(srcPath, destPath);
  }
}

try {
  copyRecursive(distDir, tmpDir);
  fs.writeFileSync(path.join(tmpDir, '.nojekyll'), '', 'utf-8');

  const runGit = (args) => execFileSync('git', args, { cwd: tmpDir, stdio: 'inherit' });
  runGit(['init', '-b', BRANCH]);
  runGit(['add', '-A']);
  runGit(['commit', '-m', `deploy: 发布鼻咽食康 v${version} 独立 GitHub Pages`]);
  runGit([
    '-c', 'http.version=HTTP/1.1',
    '-c', 'http.postBuffer=524288000',
    'push', '--force', REMOTE_URL, `HEAD:${BRANCH}`,
  ]);

  console.log('\n独立站点推送完成：https://luzjsnow.github.io/npc-diet-guide/');
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
