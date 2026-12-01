// 合规检查升级：投资页改为成本与行情后，禁词表同步收紧
import fs from 'node:fs';

const f = 'qa/run-ui.mjs';
let s = fs.readFileSync(f, 'utf8');

const before = "const BANNED = /认购|募集|打款|立即投资|参与投资|本金全损|合格投资者/;";
const after = "const BANNED = /认购|募集|打款|立即投资|参与投资|本金全损|合格投资者|投前估值|出让股份|回购|分红|锁定期|投资人|本轮融资/;";
s = s.replace(before, after);

s = s.replace(
  "const cleaned = invText.replace(/[^。\\n]*(不提供|不构成|不可|仅展示|仅信息|无需)[^。\\n]*/g, '');",
  "// 剔除否定句后再匹配（「不涉及任何资金往来」「不构成投资建议」这类不算违规）\n  const cleaned = invText.replace(/[^。\\n]*(不提供|不构成|不可|不做|不接受|不涉及|仅展示|仅信息|仅做|无需)[^。\\n]*/g, '');"
);

// 额外断言：页面必须出现「市场行情」与「投入明细」两块
if (!s.includes('TC-30')) {
  s = s.replace(
    "rec('TC-29', '投资页无募资类词汇', !banned, banned ? '命中：' + banned[0] : '未出现');",
    [
      "rec('TC-29', '投资页无募资类词汇', !banned, banned ? '命中：' + banned[0] : '未出现');",
      "  const hasMarket = /市场行情/.test(invText) && /投入明细/.test(invText);",
      "  rec('TC-30', '投资页含行情与投入明细', hasMarket, hasMarket ? '两块都在' : '缺失');",
    ].join('\n')
  );
}

fs.writeFileSync(f, s, 'utf8');
console.log(JSON.stringify({
  banned: s.includes('投前估值'),
  strip: s.includes('不涉及'),
  tc30: s.includes('TC-30'),
}, null, 1));
