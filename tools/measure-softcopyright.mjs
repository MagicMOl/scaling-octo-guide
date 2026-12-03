// 统计软著材料：源程序行数、说明书页内截图数
import fs from 'node:fs';

const src = fs.readFileSync('softcopyright-output/源程序_奇思妙想_20261203.html', 'utf8');
const lines = (src.match(/\n/g) || []).length;
const declared = (src.match(/共\s*(\d+)\s*行/) || [])[1] || null;

const man = fs.readFileSync('softcopyright-output/软件说明书_奇思妙想_20261203.html', 'utf8');
const imgs = (man.match(/data:image/g) || []).length;
const h2 = (man.match(/<h2>/g) || []).length;
const h3 = (man.match(/<h3>/g) || []).length;

console.log(JSON.stringify({ source: { htmlLines: lines, declared, kb: Math.round(src.length / 1024) }, manual: { imgs, h2, h3, kb: Math.round(man.length / 1024) } }, null, 1));
