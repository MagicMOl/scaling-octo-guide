// 演示用报价源：按标题关键词匹配 server/prices.json
// 上线前替换成真实商品接口，接口签名保持不变：({key,title,category}) => [{vendor,priceCents,deliveryDays}]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
let table = null;

function load() {
  if (table) return table;
  const raw = JSON.parse(fs.readFileSync(path.join(HERE, 'prices.json'), 'utf8'));
  table = raw.items || [];
  return table;
}

export async function demoPriceProvider({ title, category }) {
  const text = String(title || '') + ' ' + String(category || '');
  const rows = load().filter((row) => (row.match || []).some((kw) => text.includes(kw)));
  return rows.map((r) => ({ vendor: r.vendor, priceCents: r.priceCents, deliveryDays: r.deliveryDays }));
}
