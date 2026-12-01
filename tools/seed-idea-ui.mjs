// 灵感屏首次挂载时灌入示例，避免空列表
import fs from 'node:fs';

const p = 'design-demos/app/idea-ui.js';
let s = fs.readFileSync(p, 'utf8');
if (!s.includes('seedIfEmpty')) {
  s = s.replace(
    '    refresh();\n    refreshPill();',
    [
      '    // 首次使用灌一份示例（只在库为空时执行）',
      '    store.seedIfEmpty([',
      "      { text: '给老人做一个大字版记账，子女能远程看', status: 'pending', daysAgo: 3 },",
      "      { text: '租相机按天算，学生党拍作业用', status: 'worth', daysAgo: 7 },",
      "      { text: '做一个只记录好事的日记，不好的不存', status: 'maybe', daysAgo: 14 },",
      "      { text: '帮小餐馆把菜单做成扫码能改的', status: 'pending', daysAgo: 21 },",
      '    ]).then(function () {',
      '      refresh();',
      '      refreshPill();',
      '    });',
    ].join('\n')
  );
  fs.writeFileSync(p, s, 'utf8');
}
console.log(s.includes('seedIfEmpty') ? '已加种子' : '未写入');
