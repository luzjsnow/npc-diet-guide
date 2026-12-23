import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectDir = path.resolve(__dirname, '..');
const distDir = path.join(projectDir, 'dist');

// ====== 当前子项目信息 ======
const APP_LABEL = '鼻咽食康';
const DEFAULT_SUBDIR = 'npc-diet';
const DEFAULT_REMOTE_URL = 'https://github.com/luzjsnow/ICU-app.git';
const REQUIRED_FILES = ['index.html', 'sw.js', 'manifest.webmanifest'];
// ============================

const missing = REQUIRED_FILES.filter((rel) => !fs.existsSync(path.join(distDir, rel)));
if (missing.length > 0) {
  console.error(`构建产物不完整（缺少 ${missing.join(', ')}），请先执行 npm run build`);
  process.exit(1);
}

const remoteUrl = process.env.PWA_REMOTE_URL || DEFAULT_REMOTE_URL;
const targetBranch = process.env.GH_PAGES_BRANCH || 'gh-pages';
const subDir = (process.env.GH_PAGES_SUBDIR || DEFAULT_SUBDIR).replace(/^\/+|\/+$/g, '');
if (!subDir) {
  console.error('子路径不能为空，禁止覆盖根路径应用');
  process.exit(1);
}

// 保护既有兄弟子目录，防止误填导致覆盖
const PROTECTED_SUBDIRS = new Set(['pocus', 'abg', 'vent', 'abx', 'ie', 'score', 'talk']);
if (PROTECTED_SUBDIRS.has(subDir)) {
  console.error(`子路径 ${subDir} 属于重症工具矩阵既有或预留目录，请更换为独立目录`);
  process.exit(1);
}

const pkg = JSON.parse(fs.readFileSync(path.join(projectDir, 'package.json'), 'utf-8'));
const version = pkg.version || '1.0.0';
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), `${subDir}-gh-pages-`));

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
  // 1. 增量浅克隆已有 gh-pages 分支（Windows 强制 HTTP/1.1 + 3 次重试防 schannel 断连）
  let cloned = false;
  let lastErr;
  for (let i = 1; i <= 3; i++) {
    try {
      if (i > 1) {
        fs.rmSync(tmpDir, { recursive: true, force: true });
        fs.mkdirSync(tmpDir, { recursive: true });
      }
      execFileSync(
        'git',
        [
          '-c', 'http.version=HTTP/1.1',
          'clone', '--branch', targetBranch, '--single-branch', '--depth', '1',
          remoteUrl, tmpDir,
        ],
        { stdio: 'inherit' }
      );
      cloned = true;
      break;
    } catch (err) {
      lastErr = err;
    }
  }
  if (!cloned) throw lastErr;

  // 2. 仅替换当前项目的子目录，绝不触碰根目录或其他兄弟应用目录
  const targetDir = path.join(tmpDir, subDir);
  if (fs.existsSync(targetDir)) {
    fs.rmSync(targetDir, { recursive: true, force: true });
  }
  copyRecursive(distDir, targetDir);

  if (!fs.existsSync(path.join(tmpDir, '.nojekyll'))) {
    fs.writeFileSync(path.join(tmpDir, '.nojekyll'), '', 'utf-8');
  }

  const runGit = (args) => execFileSync('git', args, { cwd: tmpDir, stdio: 'inherit' });
  runGit(['add', '-A', subDir, '.nojekyll']);

  const changed = execFileSync('git', ['status', '--porcelain'], {
    cwd: tmpDir,
    encoding: 'utf-8',
  }).trim();

  if (!changed) {
    console.log('线上产物已是最新版本，无需重复推送。');
  } else {
    runGit(['commit', '-m', `deploy(pwa): 发布${APP_LABEL} v${version} 离线 PWA (/${subDir}/)`]);

    // 3. 安全非强制推送（HTTP/1.1 + 500MB postBuffer + 3 次重试）
    let pushed = false;
    for (let i = 1; i <= 3; i++) {
      try {
        runGit([
          '-c', 'http.version=HTTP/1.1',
          '-c', 'http.postBuffer=524288000',
          'push', 'origin', targetBranch,
        ]);
        pushed = true;
        break;
      } catch (err) {
        lastErr = err;
      }
    }
    if (!pushed) throw lastErr;
  }

  console.log(`\n上线成功：https://luzjsnow.github.io/ICU-app/${subDir}/`);
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
