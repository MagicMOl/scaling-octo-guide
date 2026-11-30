// 加首次同意页：默认不勾选、可拒绝 AI 只用记录、可回看政策
import fs from 'node:fs';

const page = 'design-demos/ui-idea/index.html';
let html = fs.readFileSync(page, 'utf8');

// ---------- 1 样式 ----------
if (!html.includes('.consent {')) {
  const css = [
    '  /* 首次同意页 */',
    '  .consent {',
    '    position: absolute; inset: 0; z-index: 40; display: none;',
    '    background: linear-gradient(180deg, #edeeef 0%, #e7e8ea 100%);',
    '    padding: 0 24px;',
    '  }',
    '  .consent.on { display: block; }',
    '  .consent .inner { position: absolute; left: 24px; right: 24px; bottom: 32px; }',
    '  .consent h2 { font-size: 24px; font-weight: 700; letter-spacing: -.01em; margin-top: 96px; }',
    '  .consent .pts { margin-top: 18px; display: grid; gap: 10px; }',
    '  .consent .pt {',
    '    display: flex; gap: 10px; padding: 12px 14px; border-radius: 14px;',
    '    background: rgba(255, 255, 255, .55); font-size: 12.5px; line-height: 1.6; color: #43454b;',
    '  }',
    '  .consent .pt b { flex: 0 0 auto; color: var(--ink); font-weight: 600; }',
    '  .consent .agree {',
    '    margin-top: 16px; display: flex; align-items: flex-start; gap: 8px;',
    '    font-size: 12px; color: var(--sec); line-height: 1.6;',
    '  }',
    '  .consent .agree input { margin-top: 2px; width: 16px; height: 16px; accent-color: #2e3134; flex: 0 0 16px; }',
    '  .consent .btns { margin-top: 16px; display: grid; gap: 10px; }',
    '  .consent .btn { width: 100%; height: 48px; border: 0; border-radius: 24px; font: 600 14px/1 inherit; }',
    '  .consent .btn.solid { background: var(--dark); color: #fff; }',
    '  .consent .btn.solid[disabled] { background: rgba(46,49,52,.28); }',
    '  .consent .btn.ghost { background: rgba(255,255,255,.62); color: var(--ink); }',
    '  .consent .link { margin-top: 12px; text-align: center; font-size: 11.5px; }',
    '  .consent .link a { color: var(--sec); text-decoration: underline; text-underline-offset: 3px; }',
    '',
  ].join('\n');
  html = html.replace('  /* 轻提示 */', css + '  /* 轻提示 */');
}

// ---------- 2 结构 ----------
if (!html.includes('id="consent"')) {
  const markup = [
    '  <!-- 首次同意 -->',
    '  <div class="consent" id="consent">',
    '    <h2>开始前，<br>先说清楚数据怎么处理</h2>',
    '    <div class="pts">',
    '      <div class="pt"><b>只存本机</b><span>灵感与背景卡默认只在这台设备上，不上传。</span></div>',
    '      <div class="pt"><b>不收身份</b><span>不收集姓名、手机号、位置、通讯录；判断时不带账号。</span></div>',
    '      <div class="pt"><b>判断才发送</b><span>点「判断」时正文才发给模型，服务端不保存、不写日志。</span></div>',
    '      <div class="pt"><b>随时可删</b><span>可查看、导出、删除全部数据，也可关掉 AI 只当记录用。</span></div>',
    '    </div>',
    '    <div class="inner">',
    '      <label class="agree">',
    '        <input type="checkbox" id="consentCheck">',
    '        <span>我已了解上述数据处理方式，同意在使用 AI 判断时把灵感正文发送给模型服务商处理。</span>',
    '      </label>',
    '      <div class="btns">',
    '        <button class="btn solid" id="consentOk" disabled>同意并开始</button>',
    '        <button class="btn ghost" id="consentNoAi">只用记录，不开 AI</button>',
    '      </div>',
    '      <div class="link"><a href="../privacy.html" target="_blank" rel="noopener">查看隐私政策全文</a></div>',
    '    </div>',
    '  </div>',
    '',
  ].join('\n');
  html = html.replace('  <!-- 底部导航 -->', markup + '  <!-- 底部导航 -->');
}

fs.writeFileSync(page, html, 'utf8');
console.log(JSON.stringify({
  css: html.includes('.consent .agree'),
  markup: html.includes('id="consentCheck"'),
  policyLink: html.includes('../privacy.html'),
}, null, 1));
