// 修复 .gitignore：清掉乱码行，写入正确规则
import fs from 'node:fs';

const p = '.gitignore';
let s = fs.readFileSync(p, 'utf8');

// 删掉包含乱码或重复的旧行
s = s.split('\n').filter((line) => {
  const t = line.trim();
  if (!t) return true;
  if (t.startsWith('#')) return !/store-assets|crops9|鍟|鎴|澶|鐢/.test(t);
  if (t === 'crops9/*.png') return false;
  if (t.startsWith('store-assets/')) return false;
  return true;
}).join('\n').replace(/\n{3,}/g, '\n\n');

if (!s.endsWith('\n')) s += '\n';
s += [
  '',
  '# 商店截图体积大，由脚本生成，不入库',
  'store-assets/**/*.png',
  'crops9/*.png',
  '',
].join('\n');

fs.writeFileSync(p, s, 'utf8');

const out = fs.readFileSync(p, 'utf8').split('\n');
console.log(JSON.stringify({ tail: out.slice(-6) }, null, 1));
