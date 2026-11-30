// 探测 canvas.fig 的压缩块：找 zlib 头（78 01/9c/da）并尝试解压出 kiwi schema 与数据
import fs from 'node:fs';
import zlib from 'node:zlib';

const buf = fs.readFileSync(process.argv[2]);
console.log('文件大小', buf.length);
console.log('头 32 字节:', [...buf.subarray(0, 32)].map((b) => b.toString(16).padStart(2, '0')).join(' '));

const hits = [];
for (let i = 0; i < buf.length - 2; i++) {
  if (buf[i] === 0x78 && (buf[i + 1] === 0x01 || buf[i + 1] === 0x9c || buf[i + 1] === 0xda)) hits.push(i);
}
console.log('候选 zlib 起点数量:', hits.length, '前几个:', hits.slice(0, 6));

for (const off of hits.slice(0, 4)) {
  try {
    const out = zlib.inflateSync(buf.subarray(off));
    const head = out.subarray(0, 16).toString('utf8').replace(/[^\x20-\x7e]/g, '.');
    console.log(`offset ${off} 解压成功 → ${out.length} 字节，头: ${head}`);
  } catch (e) {
    console.log(`offset ${off} 失败: ${e.message.slice(0, 40)}`);
  }
}
