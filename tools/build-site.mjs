// 构建 GitHub Pages 站点：招募页 + 可试用的原型
// 产物：site/  （Pages 直接发布这个目录）
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve('.');
const SITE = path.join(ROOT, 'site');

function rm(dir) { fs.rmSync(dir, { recursive: true, force: true }); }
function cp(src, dest) { fs.cpSync(src, dest, { recursive: true }); }

rm(SITE);
fs.mkdirSync(SITE, { recursive: true });

// 1 招募页 → 站点首页
cp(path.join(ROOT, 'recruit/index.html'), path.join(SITE, 'index.html'));

// 2 原型 → /try/ （作为可试用入口）
const TRY = path.join(SITE, 'try');
fs.mkdirSync(TRY, { recursive: true });
fs.copyFileSync(path.join(ROOT, 'design-demos/dir-1-v7.html'), path.join(TRY, 'index.html'));
cp(path.join(ROOT, 'design-demos/app'), path.join(TRY, 'app'));
cp(path.join(ROOT, 'design-demos/icons'), path.join(TRY, 'icons'));
fs.copyFileSync(path.join(ROOT, 'design-demos/manifest.webmanifest'), path.join(TRY, 'manifest.webmanifest'));
fs.copyFileSync(path.join(ROOT, 'design-demos/sw.js'), path.join(TRY, 'sw.js'));

// 原型的壳里写的是 dir-1-v7.html 的自我引用，改名为 index.html 后 sync 一下
const shell = fs.readFileSync(path.join(TRY, 'index.html'), 'utf8');
fs.writeFileSync(path.join(TRY, 'index.html'), shell.replace(/"\.\/dir-1-v7\.html"/g, '"./index.html"'), 'utf8');

// sw.js 的 SHELL 常量指向的也是旧文件名
const sw = fs.readFileSync(path.join(TRY, 'sw.js'), 'utf8');
fs.writeFileSync(path.join(TRY, 'sw.js'), sw.replace(/'\.\/dir-1-v7\.html'/g, "'./index.html'"), 'utf8');

// 3 招募页里加一个「先试试」入口（指向 /try/）
const recruit = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
const injected = recruit.replace(
  '<h2>报名<span>我会在 48 小时内回你</span></h2>',
  '<p style="margin:28px 0 0;font-size:13px;color:#6F6858;">想先看看长什么样再决定？<a href="./try/" style="color:#2B5C86;">直接打开原型 →</a>（无需登录，数据只存在你自己的浏览器里）</p>\n\n  <h2>报名<span>我会在 48 小时内回你</span></h2>',
);
fs.writeFileSync(path.join(SITE, 'index.html'), injected, 'utf8');

// 4 统计产物
function sizeOf(dir) {
  let n = 0;
  (function walk(d) {
    for (const f of fs.readdirSync(d)) {
      const p = path.join(d, f);
      const st = fs.statSync(p);
      if (st.isDirectory()) walk(p); else n += st.size;
    }
  })(dir);
  return n;
}

const files = [];
(function walk(d, base = '') {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) walk(p, base + f + '/');
    else files.push(base + f);
  }
})(SITE);

console.log(JSON.stringify({
  site: SITE,
  files: files.length,
  mb: +(sizeOf(SITE) / 1024 / 1024).toFixed(2),
  sample: files.slice(0, 6),
}, null, 1));
