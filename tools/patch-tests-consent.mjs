// 给灵感相关测试预置同意状态（同意页是产品行为，测试里跳过它）
import fs from 'node:fs';

const files = [
  'qa/run-idea-e2e.mjs',
  'qa/run-idea-api-e2e.mjs',
  'qa/run-idea-to-project-e2e.mjs',
];

const consentLine = "localStorage.setItem('zuoguo.consent.v1', JSON.stringify({ v: 1, ai: true, at: Date.now() }));";

for (const f of files) {
  let s = fs.readFileSync(f, 'utf8');
  if (s.includes('zuoguo.consent.v1')) { console.log(f, '已有，跳过'); continue; }

  // 情况 A：代码里显式清了 localStorage
  if (s.includes('localStorage.clear();')) {
    s = s.split('localStorage.clear();').join('localStorage.clear(); ' + consentLine);
    fs.writeFileSync(f, s, 'utf8');
    console.log(f, '已在 clear 后补同意');
    continue;
  }

  // 情况 B：没有 clear，在首次 goto 之后插入
  const marker = 'await page.waitForTimeout(700);';
  if (s.includes(marker)) {
    s = s.replace(
      marker,
      "await page.evaluate(() => { " + consentLine + " });\nawait page.reload({ waitUntil: 'load' });\n" + marker
    );
    fs.writeFileSync(f, s, 'utf8');
    console.log(f, '已在首次加载后补同意');
  } else {
    console.log(f, '未找到插入点');
  }
}
