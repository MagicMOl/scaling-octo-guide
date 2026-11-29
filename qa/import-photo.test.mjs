// 相册导入解析测试：构造带 EXIF 的最小 JPEG
import fs from 'node:fs';
import path from 'node:path';

const src = fs.readFileSync(path.resolve('design-demos/app/import-photo.js'), 'utf8');
const sandbox = {};
new Function('window', 'globalThis', src)(sandbox, sandbox);
const I = sandbox.RL_IMPORT;

const results = [];
const check = (name, pass, detail) => results.push({ name, pass, detail: String(detail ?? '').slice(0, 100) });

// 构造一个只含 EXIF + 空图像段的最小 JPEG
function buildJpeg(dateStr, littleEndian = true) {
  const tiff = Buffer.alloc(64);
  if (littleEndian) {
    tiff.write('II', 0, 'ascii');
    tiff.writeUInt16LE(42, 2);
    tiff.writeUInt32LE(8, 4);
    // IFD0：一条 0x8769 指向 Exif 子目录
    tiff.writeUInt16LE(1, 8);
    tiff.writeUInt16LE(0x8769, 10);
    tiff.writeUInt16LE(4, 12);
    tiff.writeUInt32LE(1, 14);
    tiff.writeUInt32LE(26, 18);
    tiff.writeUInt32LE(0, 22);
    // Exif 子目录：一条 0x9003 DateTimeOriginal
    tiff.writeUInt16LE(1, 26);
    tiff.writeUInt16LE(0x9003, 28);
    tiff.writeUInt16LE(2, 30);
    tiff.writeUInt32LE(20, 32);
    tiff.writeUInt32LE(44, 36);
    tiff.writeUInt32LE(0, 40);
    tiff.write(dateStr, 44, 'ascii');
  } else {
    tiff.write('MM', 0, 'ascii');
    tiff.writeUInt16BE(42, 2);
    tiff.writeUInt32BE(8, 4);
    tiff.writeUInt16BE(1, 8);
    tiff.writeUInt16BE(0x8769, 10);
    tiff.writeUInt16BE(4, 12);
    tiff.writeUInt32BE(1, 14);
    tiff.writeUInt32BE(26, 18);
    tiff.writeUInt32BE(0, 22);
    tiff.writeUInt16BE(1, 26);
    tiff.writeUInt16BE(0x9003, 28);
    tiff.writeUInt16BE(2, 30);
    tiff.writeUInt32BE(20, 32);
    tiff.writeUInt32BE(44, 36);
    tiff.writeUInt32BE(0, 40);
    tiff.write(dateStr, 44, 'ascii');
  }
  const payload = Buffer.concat([Buffer.from('Exif\0\0', 'binary'), tiff]);
  const app1 = Buffer.alloc(4);
  app1.writeUInt16BE(0xFFE1, 0);
  app1.writeUInt16BE(payload.length + 2, 2);
  const sos = Buffer.from([0xFF, 0xDA, 0x00, 0x02]);
  return Buffer.concat([Buffer.from([0xFF, 0xD8]), app1, payload, sos]);
}

// 1 小端日期
{
  const buf = buildJpeg('2018:05:03 12:00:00');
  const d = I.readExifDate(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  check('解析小端 EXIF 日期', d === '2018:05:03 12:00:00', d);
}

// 2 大端日期
{
  const buf = buildJpeg('2024:11:20 08:30:00', false);
  const d = I.readExifDate(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  check('解析大端 EXIF 日期', d === '2024:11:20 08:30:00', d);
}

// 3 非 JPEG 不崩
{
  const junk = new Uint8Array([1, 2, 3, 4]).buffer;
  check('非 JPEG 返回 null', I.readExifDate(junk) === null, '');
  check('空 buffer 不崩', I.readExifDate(new ArrayBuffer(0)) === null, '');
}

// 4 归年与兜底
{
  const files = [
    { name: 'a.jpg', lastModified: 0, arrayBuffer: async () => buildJpeg('2018:05:03 12:00:00') },
    { name: 'b.jpg', lastModified: 0, arrayBuffer: async () => buildJpeg('2018:07:01 09:00:00') },
    { name: 'c.jpg', lastModified: 0, arrayBuffer: async () => buildJpeg('2021:02:02 10:00:00') },
    // 无 EXIF，用文件时间兜底
    { name: 'd.jpg', lastModified: Date.UTC(2024, 5, 1), arrayBuffer: async () => new Uint8Array([0xFF, 0xD8]).buffer },
    // 既无 EXIF 也无时间
    { name: 'e.jpg', lastModified: 0, arrayBuffer: async () => new Uint8Array([0xFF, 0xD8]).buffer },
  ];
  const plan = await I.planImport(files);
  const y2018 = plan.groups.find((g) => g.year === 2018);
  const y2024 = plan.groups.find((g) => g.year === 2024);
  check('按年归组', Boolean(y2018) && y2018.count === 2, JSON.stringify(plan.groups.map((g) => g.year + ':' + g.count)));
  check('排序为新到旧', plan.groups[0].year >= plan.groups[plan.groups.length - 1].year, plan.groups.map((g) => g.year).join(','));
  check('无 EXIF 时用文件时间', y2024 && y2024.count === 1 && y2024.fallback === 1, JSON.stringify(y2024));
  check('两者都没有进 unknown', plan.unknown.length === 1 && plan.unknown[0] === 'e.jpg', JSON.stringify(plan.unknown));
  check('总数正确', plan.total === 5, plan.total);
}

// 5 预览文案
{
  const plan = { total: 5, groups: [{ year: 2018, count: 3, fallback: 1, samples: [] }, { year: 2021, count: 2, fallback: 0, samples: [] }], unknown: [] };
  const d = I.describe(plan);
  check('预览含年份与张数', d.includes('2018 年 3 张') && d.includes('2021 年 2 张'), d);
  check('预览标注兜底张数', d.includes('没有拍摄时间'), d);
}

// 6 空输入
{
  const plan = await I.planImport([]);
  check('空输入不崩', plan.groups.length === 0 && plan.total === 0, '');
  check('空输入文案可读', I.describe(plan).includes('没有识别到'), I.describe(plan));
}

const failed = results.filter((r) => !r.pass);
console.log(JSON.stringify({ total: results.length, failed: failed.length, results }, null, 1));
if (failed.length) process.exitCode = 1;
