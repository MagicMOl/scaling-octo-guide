// 给详情页加「重新判断」按钮，并实现重判逻辑
import fs from 'node:fs';

const htmlPath = 'design-demos/ui-idea/index.html';
let html = fs.readFileSync(htmlPath, 'utf8');

// 1 按钮（默认隐藏）
if (!html.includes('id="rejudgeBtn"')) {
  html = html.replace(
    '      <div class="ai-note">',
    [
      '      <button class="pbtn" id="rejudgeBtn" style="display:none;margin-top:12px;width:100%">重新判断</button>',
      '',
      '      <div class="ai-note">',
    ].join('\n')
  );
}

// 2 脚本里补上显示逻辑与点击行为
const start = html.indexOf('<script>\n(function () {');
const end = html.indexOf('</script>', start);
let script = html.slice(start + '<script>\n'.length, end);

if (!script.includes('renderRejudge')) {
  // 2.1 在 renderDetail 末尾按状态控制按钮
  script = script.replace(
    "    show('detail');\n  }",
    [
      "    renderRejudge(item, a);",
      "    show('detail');",
      "  }",
      "",
      "  // 需要重判的情况：还没判断，或上次是失败的演示结论",
      "  function renderRejudge(item, analysis) {",
      "    var btn = document.getElementById('rejudgeBtn');",
      "    if (!btn) return;",
      "    var need = !analysis || analysis.demo === true;",
      "    btn.style.display = need ? '' : 'none';",
      "    btn.disabled = false;",
      "    btn.textContent = analysis && analysis.demo ? '重新判断（上次没连上）' : '马上判断';",
      "  }",
    ].join('\n')
  );

  // 2.2 点击重判
  script = script.replace(
    "  // 归档 / 推进",
    [
      "  // 重判：把这条重新送一次接口",
      "  document.getElementById('rejudgeBtn').onclick = function () {",
      "    if (!current) return;",
      "    var btn = document.getElementById('rejudgeBtn');",
      "    btn.disabled = true;",
      "    btn.textContent = '正在判断…';",
      "    api.analyze(current.text, loadCtx()).then(function (res) {",
      "      if (res.ok && res.data && res.data.verdict) {",
      "        return store.setStatus(current.id, api.statusOf(res.data.verdict), res.data).then(function (upd) {",
      "          refresh();",
      "          renderDetail(upd);",
      "          toast('已重新判断');",
      "        });",
      "      }",
      "      btn.disabled = false;",
      "      btn.textContent = '重新判断';",
      "      toast('还是没连上（' + (res.error && res.error.code) + '），稍后再试');",
      "    });",
      "  };",
      "",
      "  // 归档 / 推进",
    ].join('\n')
  );
}

html = html.slice(0, start + '<script>\n'.length) + script + html.slice(end);
fs.writeFileSync(htmlPath, html, 'utf8');

// 同步到 app-script.js（保持两处一致）
fs.writeFileSync('design-demos/ui-idea/app-script.js', script, 'utf8');

console.log(JSON.stringify({
  hasBtn: html.includes('id="rejudgeBtn"'),
  hasRenderRejudge: html.includes('function renderRejudge'),
  hasHandler: html.includes("rejudgeBtn').onclick"),
}, null, 1));
