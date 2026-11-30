// 从 canvas.fig 里提取可读文本（UTF-8 片段），用于还原设计稿文案
import fs from 'node:fs';

const buf = fs.readFileSync(process.argv[2]);
const out = [];

// 扫可打印的 UTF-8 序列（含中文），按出现顺序收集
let i = 0;
while (i < buf.length) {
  const b = buf[i];
  let len = 0;
  if (b >= 0x20 && b < 0x7f) len = 1;
  else if (b >= 0xc2 && b <= 0xdf) len = 2;
  else if (b >= 0xe0 && b <= 0xef) len = 3;
  else if (b >= 0xf0 && b <= 0xf4) len = 4;
  if (len && i + len <= buf.length) {
    const slice = buf.subarray(i, i + len);
    let ok = true;
    try {
      const s = new TextDecoder('utf-8', { fatal: true }).decode(slice);
      if (!s || /[\u0000-\u001f]/.test(s)) ok = false;
    } catch { ok = false; }
    if (ok) {
      let start = i;
      let j = i + len;
      while (j < buf.length) {
        const nb = buf[j];
        let nl = 0;
        if (nb >= 0x20 && nb < 0x7f) nl = 1;
        else if (nb >= 0xc2 && nb <= 0xdf) nl = 2;
        else if (nb >= 0xe0 && nb <= 0xef) nl = 3;
        else if (nb >= 0xf0 && nb <= 0xf4) nl = 4;
        if (!nl || j + nl > buf.length) break;
        try {
          const s2 = new TextDecoder('utf-8', { fatal: true }).decode(buf.subarray(j, j + nl));
          if (!s2 || /[\u0000-\u001f]/.test(s2)) break;
        } catch { break; }
        j += nl;
      }
      const text = buf.toString('utf8', start, j).trim();
      // 只留像文案的：含中文，或长度 ≥ 3 的可读英文/数字短语
      if (text.length >= 2 && (/[\u4e00-\u9fa5]/.test(text) || /^[A-Za-z0-9][A-Za-z0-9 .,:%\-/()?？、，。￥¥]{2,}$/.test(text))) {
        out.push(text);
      }
      i = j;
      continue;
    }
  }
  i += 1;
}

// 去重保序
const seen = new Set();
const uniq = out.filter((t) => {
  const k = t.replace(/\s+/g, '');
  if (k.length < 2 || seen.has(k)) return false;
  seen.add(k);
  return true;
});

fs.writeFileSync(process.argv[3] || 'crops9/fig-strings.txt', uniq.join('\n'), 'utf8');
console.log(JSON.stringify({
  total: out.length,
  unique: uniq.length,
  sample: uniq.slice(0, 25),
  out: process.argv[3] || 'crops9/fig-strings.txt',
}, null, 1));
