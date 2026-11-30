// 两处补丁：交接时去掉旧编号；e2e 断言限定到手机模式
import fs from 'node:fs';

// 1 交接脚本：去掉「第 25 格」
const hf = 'design-demos/app/idea-handoff.js';
let h = fs.readFileSync(hf, 'utf8');
if (!h.includes('fnum')) {
  h = h.replace(
    "    var host = scr.querySelector('.proj');",
    [
      "    // 旧模板里的「第 25 格」是隐喻时代的编号，交接过来时去掉",
      "    var fnum = scr.querySelector('.pblock.framefilm .fnum');",
      "    if (fnum) fnum.remove();",
      '',
      "    var host = scr.querySelector('.proj');",
    ].join('\n')
  );
}
fs.writeFileSync(hf, h, 'utf8');

// 2 e2e：作用域改到 #mstage，并补一条「已切到立项」的断言
const ef = 'qa/run-idea-to-project-e2e.mjs';
let e = fs.readFileSync(ef, 'utf8');

const oldQ = "const filled = await page.evaluate(() => {\n  const scr = document.querySelector('.scr[data-name=\"project\"]');";
const newQ = "const filled = await page.evaluate(() => {\n  const scr = document.querySelector('#mstage .scr[data-name=\"project\"]') || document.querySelector('.scr[data-name=\"project\"]');";
if (e.includes(oldQ)) e = e.replace(oldQ, newQ);

const oldR = "const afterReload = await page.evaluate(() => {\n  const scr = document.querySelector('.scr[data-name=\"project\"]');";
const newR = "const afterReload = await page.evaluate(() => {\n  const scr = document.querySelector('#mstage .scr[data-name=\"project\"]') || document.querySelector('.scr[data-name=\"project\"]');";
if (e.includes(oldR)) e = e.replace(oldR, newR);

if (!e.includes('手机模式已切到立项')) {
  e = e.replace(
    "rec('出现来源条'",
    "rec('手机模式已切到立项', (await page.locator('#mstage .scr[data-name=\"project\"].on').count()) === 1, await page.locator('#mstep').innerText());\nrec('出现来源条'"
  );
}

fs.writeFileSync(ef, e, 'utf8');
console.log(JSON.stringify({
  handoffPatched: h.includes('fnum'),
  e2eScoped: e.includes('#mstage .scr[data-name="project"]'),
  e2eStepAssert: e.includes('手机模式已切到立项'),
}, null, 1));
