// 提取 fig 里的视觉参数：填充（含透明度）、圆角、阴影/模糊、字号
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';

const require = createRequire(path.join(process.env.TEMP, 'fig-kiwi-parse', 'package.json'));
const { ByteBuffer, decodeBinarySchema, compileSchema } = require('kiwi-schema');

const b = fs.readFileSync(process.argv[2]);
const sLen = b.readUInt32LE(12);
const schema = zlib.inflateRawSync(b.subarray(16, 16 + sLen));
const dOff = 16 + sLen + 4;
const dLen = b.readUInt32LE(16 + sLen);
const data = zlib.zstdDecompressSync(b.subarray(dOff, dOff + dLen));
const msg = compileSchema(decodeBinarySchema(new ByteBuffer(schema))).decodeMessage(new ByteBuffer(data));
const nodes = msg.nodeChanges || [];

const hex = (c) => {
  if (!c) return null;
  const t = (v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0');
  const a = c.a === undefined ? 1 : c.a;
  return '#' + t(c.r) + t(c.g) + t(c.b) + (a < 0.999 ? '/' + a.toFixed(2) : '');
};

function paint(p) {
  if (!p) return null;
  const base = { type: p.type, op: p.opacity === undefined ? 1 : p.opacity };
  if (p.color) base.color = hex(p.color);
  if (p.stops) base.stops = p.stops.map((s) => hex(s.color) + '@' + s.position.toFixed(2));
  if (p.type === 'IMAGE') base.image = true;
  return base;
}

function effect(e) {
  const o = { type: e.type, radius: e.radius, op: e.opacity };
  if (e.color) o.color = hex(e.color);
  if (e.offset) o.offset = [Math.round(e.offset.x), Math.round(e.offset.y)];
  if (e.spread) o.spread = e.spread;
  return o;
}

const want = nodes.filter((n) => {
  const nm = n.name || '';
  return /^film\.cell|tabbar$|stepbar$|\.chip$|cover\.start|p1\.overview|p2\.founder|p3\.progress|p4\.hard1|p5\.item1$|me\.profile|screen\./.test(nm);
});

const out = [];
for (const n of want) {
  out.push({
    name: n.name,
    type: n.type,
    radius: n.cornerRadius !== undefined ? Math.round(n.cornerRadius) : null,
    fills: (n.fillPaints || []).map(paint).filter(Boolean),
    bg: n.backgroundColor ? hex(n.backgroundColor) : null,
    effects: (n.effects || []).map(effect),
    blur: n.backgroundBlur ? n.backgroundBlur : null,
  });
}

// 去重（同名同参数只留一条）
const seen = new Set();
const uniq = out.filter((o) => {
  const k = JSON.stringify(o);
  if (seen.has(k)) return false;
  seen.add(k);
  return true;
});

fs.writeFileSync(process.argv[3] || 'crops9/fig4-tokens.json', JSON.stringify(uniq, null, 1), 'utf8');
console.log(JSON.stringify(uniq.slice(0, 18), null, 1));
