// 解码 Figma .fig 的 canvas.fig（kiwi 二进制），导出结构化摘要：画板、文本、颜色、尺寸
// 用法：node tools/decode-fig.mjs <canvas.fig 路径> [输出 json 路径]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(path.join(process.env.TEMP, 'fig-kiwi-parse', 'package.json'));
const zlib = require('zlib');
const { ByteBuffer, decodeBinarySchema, compileSchema } = require('kiwi-schema');

const src = process.argv[2];
if (!src) { console.error('缺少输入文件'); process.exit(2); }
const out = process.argv[3] || path.resolve('crops9/fig-summary.json');

const buf = fs.readFileSync(src);
let off = 0;
const readU32 = () => { const v = buf.readUInt32LE(off); off += 4; return v; };

const magic = buf.toString('utf8', 0, 8);
if (magic !== 'fig-kiwi') throw new Error('不是 fig-kiwi 格式：' + magic);
off = 8;
const version = readU32();
const schemaLen = readU32();
const schemaRaw = buf.subarray(off, off + schemaLen);
// schema 是 raw deflate，data 是 zstd（Node 22+ 内置）
const schemaBuf = zlib.inflateRawSync(schemaRaw);
off += schemaLen;
const dataLen = readU32();
const dataRaw = buf.subarray(off, off + dataLen);
const dataBuf = zlib.zstdDecompressSync ? zlib.zstdDecompressSync(dataRaw) : dataRaw;

const compiled = compileSchema(decodeBinarySchema(schemaBuf));
const message = compiled.decodeMessage(dataBuf);

const nodes = message.nodeChanges || [];
const byGuid = new Map();
for (const n of nodes) {
  if (n.guid) byGuid.set(n.guid.sessionID + ':' + n.guid.localID, n);
}

function colorHex(c) {
  if (!c) return null;
  const to = (v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0');
  return '#' + to(c.r) + to(c.g) + to(c.b) + (c.a !== undefined && c.a < 1 ? to(c.a) : '');
}

const frames = [];
const texts = [];
const fills = new Map();

for (const n of nodes) {
  if (n.type === 'FRAME' || n.type === 'GROUP' || n.type === 'SECTION') {
    const t = n.transform || {};
    const size = n.size || {};
    frames.push({
      name: n.name || '',
      type: n.type,
      x: t.m02 !== undefined ? Math.round(t.m02) : null,
      y: t.m12 !== undefined ? Math.round(t.m12) : null,
      w: size.x ? Math.round(size.x) : null,
      h: size.y ? Math.round(size.y) : null,
      radius: n.cornerRadius !== undefined ? Math.round(n.cornerRadius) : null,
      bg: n.backgroundColor ? colorHex(n.backgroundColor) : (n.fillPaints && n.fillPaints[0] && n.fillPaints[0].color ? colorHex(n.fillPaints[0].color) : null),
    });
  }
  if (n.type === 'TEXT' && n.textData && n.textData.characters) {
    const t = n.transform || {};
    const size = n.size || {};
    const f = (n.fillPaints && n.fillPaints[0] && n.fillPaints[0].color) ? colorHex(n.fillPaints[0].color) : null;
    if (f) fills.set(f, (fills.get(f) || 0) + 1);
    texts.push({
      text: n.textData.characters.replace(/\s+/g, ' ').slice(0, 80),
      x: t.m02 !== undefined ? Math.round(t.m02) : null,
      y: t.m12 !== undefined ? Math.round(t.m12) : null,
      w: size.x ? Math.round(size.x) : null,
      size: n.fontSize ? Math.round(n.fontSize * 100) / 100 : null,
      font: n.fontName ? n.fontName.family + ' ' + n.fontName.style : null,
      color: f,
      lh: n.lineHeight ? n.lineHeight.value : null,
    });
  }
  if (n.fillPaints) {
    for (const p of n.fillPaints) {
      if (p && p.color) {
        const h = colorHex(p.color);
        fills.set(h, (fills.get(h) || 0) + 1);
      }
    }
  }
}

const summary = {
  version,
  nodeCount: nodes.length,
  frameCount: frames.length,
  textCount: texts.length,
  // 顶层画板（手机屏）
  screens: frames.filter((f) => f.w && f.w > 300 && f.w < 500).sort((a, b) => (a.x || 0) - (b.x || 0)),
  allFrames: frames.slice(0, 60),
  topColors: [...fills.entries()].sort((a, b) => b[1] - a[1]).slice(0, 14),
  sampleTexts: texts.slice(0, 40),
};

fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(summary, null, 1), 'utf8');
console.log(JSON.stringify({
  nodeCount: summary.nodeCount,
  frames: summary.frameCount,
  texts: summary.textCount,
  screens: summary.screens.map((s) => `${s.name} ${s.w}x${s.h}`),
  out,
}, null, 1));
