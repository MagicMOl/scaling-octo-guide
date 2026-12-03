// 文档：一键检查命令 + README
import fs from 'node:fs';

const base = 'docs/需求基线_v1.md';
let b = fs.readFileSync(base, 'utf8');
if (!b.includes('npm run check')) {
  b = b.replace(
    '改动合并前，以下必须全绿：',
    [
      '改动合并前跑一条命令即可（会自己起服务、跑完清理）：',
      '',
      '```powershell',
      'npm run check        # 10 套（当前维护中）',
      'npm run check:all    # 13 套（含历史套件）',
      '```',
      '',
      '以下必须全绿：',
    ].join('\n')
  );
  b = b.replace(
    '| `server/idea.test.mjs` | 24 | 契约与编排 |',
    [
      '| `server/idea.test.mjs` | 24 | 契约与编排 |',
      '| `qa/run-nav-audit.mjs` | 14 | 所有按钮的跳转目标 |',
      '| `qa/run-team-next-e2e.mjs` | 5 | 团队 → 预算接力 |',
      '| `qa/run-bilingual-e2e.mjs` | 8 | 中英切换 |',
      '| `qa/run-hints-e2e.mjs` | 9 | 敏感词与边界提示 |',
      '| `qa/run-sync-ideas-e2e.mjs` | 6 | 云同步 |',
    ].join('\n')
  );
  b = b.replace('合计 **121 项**。', '合计约 **160 项**，用 `npm run check` 一次跑完。');
  fs.writeFileSync(base, b, 'utf8');
  console.log('需求基线已更新');
}

if (!fs.existsSync('README.md')) {
  const readme = [
    '# 奇思妙想',
    '',
    '记一条灵感，判断值不值得做，再拆成能开工的清单。',
    '',
    '## 快速开始',
    '',
    '```powershell',
    'npm run dev      # 本地服务，打开 http://127.0.0.1:8092/design-demos/dir-1-v7.html',
    'npm run check    # 跑全部检查（自动起服务、跑完清理）',
    '```',
    '',
    '## 目录',
    '',
    '| 目录 | 内容 |',
    '|---|---|',
    '| `design-demos/` | 原型，`dir-1-v7.html` 是主入口 |',
    '| `server/` | BFF：灵感判断、云同步 |',
    '| `contracts/` | 判断结果契约校验 |',
    '| `qa/` | 自动化测试 |',
    '| `tools/` | 构建脚本：软著 PDF、商店素材、批量改文案 |',
    '| `docs/` | 需求基线、隐私政策、上架准备、软著清单 |',
    '| `softcopyright-output/` | 软著材料（PDF + 截图） |',
    '| `store-assets/` | 商店素材，脚本生成，不入库 |',
    '',
    '## 产品边界',
    '',
    '- 不涉及资金往来、交易与投资建议；预算页仅展示成本与市场行情',
    '- AI 结论必须标注来源、给出依据、提供反馈入口',
    '- 灵感与背景卡只存本机；不收姓名、手机号、位置、通讯录',
    '',
    '## 上线地址',
    '',
    '- 原型：https://magicmol.github.io/scaling-octo-guide/design-demos/dir-1-v7.html',
    '- 隐私政策：https://magicmol.github.io/scaling-octo-guide/design-demos/privacy.html',
    '',
  ].join('\n');
  fs.writeFileSync('README.md', readme, 'utf8');
  console.log('README 已创建');
}
