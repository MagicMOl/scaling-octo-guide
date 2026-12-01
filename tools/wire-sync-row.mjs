// 隐私中心「云端」行接上真实同步
import fs from 'node:fs';

// 1 模板加标记
const tpl = 'design-demos/app/templates.js';
let t = fs.readFileSync(tpl, 'utf8');
if (!t.includes('data-sync-row')) {
  t = t.replace(
    '<div><span>云端</span><b>未登录 · 未开启同步</b></div>',
    '<div data-sync-row><span>云端</span><b data-sync-state>未配置同步</b></div>'
  );
  fs.writeFileSync(tpl, t, 'utf8');
}

// 2 挂载逻辑
const ui = 'design-demos/app/idea-ui.js';
let u = fs.readFileSync(ui, 'utf8');
if (!u.includes('data-sync-row')) {
  const block = [
    "    // 云端同步：点一下执行一次，未配置则提示",
    "    var syncRow = scr.querySelector('[data-sync-row]');",
    "    if (syncRow) {",
    "      syncRow.onclick = function () {",
    "        var state = scr.querySelector('[data-sync-state]');",
    "        var sync = window.RL_CLOUD_SYNC;",
    "        if (!sync || !sync.configured()) {",
    "          if (state) state.textContent = '未配置同步地址';",
    "          return;",
    "        }",
    "        if (state) state.textContent = '同步中…';",
    "        sync.syncOnce(store).then(function (r) {",
    "          if (state) {",
    "            state.textContent = r.ok",
    "              ? ('已同步 · 推送 ' + r.pushed + ' · 更新 ' + r.updated)",
    "              : ('同步失败 · ' + (r.error && r.error.code));",
    "          }",
    "          refresh();",
    "        });",
    "      };",
    "    }",
    "",
    "    [sheetCompose, sheetDetail, sheetCtx, sheetPriv].forEach(function (sh) {",
  ].join('\n');

  u = u.replace("    [sheetCompose, sheetDetail, sheetCtx, sheetPriv].forEach(function (sh) {", block);
  fs.writeFileSync(ui, u, 'utf8');
}

console.log(JSON.stringify({
  template: fs.readFileSync(tpl, 'utf8').includes('data-sync-row'),
  handler: fs.readFileSync(ui, 'utf8').includes('syncOnce(store)'),
}, null, 1));
