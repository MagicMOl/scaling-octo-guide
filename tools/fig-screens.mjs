// 按屏幕导出 fig 结构：每个 screen.* 下的节点树（含位置、尺寸、字号、颜色、文案）
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';

const require = createRequire(path.join(process.env.TEMP, 'fig-kiwi-parse', 'package.json'));
const { ByteBuffer, decodeBinarySchema, compileSchema } = require('kiwi-schema');

const src = process.argv[2];
const out = process.argv[3] || path.resolve('crops9/fig-screens.json');
const buf = fs.readFileSync(src);

const version = buf.readUInt32LE(8);
const schemaLen = buf.readUInt32LE(12);
const schema = zlib.inflateRawSync(buf.subarray(16, 16 + schemaLen));
const dataOff = 16 + schemaLen + 4;
const dataLen = buf.readUInt32LE(16 + schemaLen);
const data = zlib.zstdDecompressSync ? zlib.zstdDecompressSync(buf.subarray(dataOff, dataOff + dataLen)) : buf.subarray(dataOff, dataOff + dataLen);

const compiled = compileSchema(decodeBinarySchema(new ByteBuffer(schema)));
const message = compiled.decodeMessage(new ByteBuffer(data));
const nodes = message.nodeChanges || [];

// 建父子关系（parentIndex 指向父 GUID）
const key = (g) => g ? g.sessionID + ':' + g.localID : null;
const byKey = new Map();
for (const n of nodes) if (n.guid) byKey.set(key(n.guid), n);

const children = new Map();
for (const n of nodes) {
  const p = n.parentIndex && n.parentIndex.guid ? key(n.parentIndex.guid) : null;
  if (!p) continue;
  if (!children.has(p)) children.set(p, []);
  children.get(p).push(n);
}

const hex = (c) => {
  if (!c) return null;
  const t = (v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0');
  const a = c.a === undefined ? 1 : c.a;
  return '#' + t(c.r) + t(c.g) + t(c.b) + (a < 1 ? t(a) : '');
};
const fillOf = (n) => {
  if (n.fillPaints && n.fillPaints[0] && n.fillPaints[0].color) return hex(n.fillPaints[0].color);
  if (n.backgroundColor) return hex(n.backgroundColor);
  return null;
};

const screens = nodes.filter((n) => n.name && /^screen\./.test(n.name));

function dump(node, depth, maxDepth, acc) {
  const t = node.transform || {};
  const s = node.size || {};
  const item = {
    d: depth,
    name: node.name || node.type,
    type: node.type,
    x: t.m02 !== undefined ? Math.round(t.m02) : null,
    y: t.m12 !== undefined ? Math.round(t.m12) : null,
    w: s.x ? Math.round(s.x) : null,
    h: s.y ? Math.round(s.y) : null,
    r: node.cornerRadius !== undefined ? Math.round(node.cornerRadius) : null,
    fill: fillOf(node),
  };
  if (node.type === 'TEXT' && node.textData && node.textData.characters) {
    item.text = node.textData.characters.replace(/\s+/g, ' ').slice(0, 120);
    item.fontSize = node.fontSize ? Math.round(node.fontSize * 10) / 10 : null;
    item.font = node.fontName ? node.fontName.family : null;
    item.weight = node.fontName ? node.fontName.style : null;
  }
  acc.push(item);
  if (depth >= maxDepth) return;
  const kids = children.get(key(node.guid)) || [];
  kids.sort((a, b) => ((a.transform?.m12 || 0) - (b.transform?.m12 || 0)) || ((a.transform?.m02 || 0) - (b.transform?.m02 || 0)));
  for (const k of kids) dump(k, depth + 1, maxDepth, acc);
}

const result = { version, screens: [] };
for (const sc of screens) {
  const acc = [];
  const kids = children.get(key(sc.guid)) || [];
  kids.sort((a, b) => (a.transform?.m12 || 0) - (b.transform?.m12 || 0));
  for (const k of kids) dump(k, 1, 4, acc);
  const t = sc.transform || {};
  const s = sc.size || {};
  result.screens.push({
    name: sc.name,
    x: Math.round(t.m02 || 0),
    y: Math.round(t.m12 || 0),
    w: Math.round(s.x || 0),
    h: Math.round(s.y || 0),
    bg: fillOf(sc),
    nodes: acc,
  });
}

fs.writeFileSync(out, JSON.stringify(result, null, 1), 'utf8');
console.log(JSON.stringify({
  screens: result.screens.map((s) => `${s.name} ${s.w}x${s.h} nodes=${s.nodes.length}`),
  out,
}, null, 1));
