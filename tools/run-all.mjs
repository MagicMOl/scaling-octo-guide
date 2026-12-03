// 一键检查：起服务 → 跑单测与端到端 → 汇总 → 清理
import { spawn } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';

const NODE = process.execPath;
const ROOT = process.cwd();

const SERVERS = [
  { name: '静态站点', port: 8092, script: 'tools/serve.mjs', env: { PORT: '8092' } },
  { name: 'BFF', port: 8798, script: 'server/node-server.mjs', env: { PORT: '8798' } },
  { name: '模型桩', port: 8802, script: 'eval/mock-idea-server.mjs', env: { PORT: '8802' } },
];

// 当前维护中的套件（历史套件用 --all 一并跑）
const UNIT = [
  ['存储单测', 'qa/store-idea.test.mjs'],
  ['接口单测', 'server/idea.test.mjs'],
];
const E2E = [
  ['UI 回归', 'qa/run-ui.mjs'],
  ['导航审计', 'qa/run-nav-audit.mjs'],
  ['团队下一步', 'qa/run-team-next-e2e.mjs'],
  ['双语', 'qa/run-bilingual-e2e.mjs'],
  ['敏感提示', 'qa/run-hints-e2e.mjs'],
  ['合并原型', 'qa/run-merged-prototype-e2e.mjs'],
  ['云同步', 'qa/run-sync-ideas-e2e.mjs'],
  ['同意页', 'qa/run-consent-e2e.mjs'],
];
const LEGACY = [
  ['灵感库', 'qa/run-idea-e2e.mjs'],
  ['灵感接口', 'qa/run-idea-api-e2e.mjs'],
  ['灵感交接', 'qa/run-idea-to-project-e2e.mjs'],
];

function probe(port, timeout = 800) {
  return new Promise((resolve) => {
    const s = net.connect({ host: '127.0.0.1', port });
    const done = (ok) => { s.destroy(); resolve(ok); };
    s.setTimeout(timeout);
    s.once('connect', () => done(true));
    s.once('timeout', () => done(false));
    s.once('error', () => done(false));
  });
}

async function waitPort(port, ms = 15000) {
  const start = Date.now();
  while (Date.now() - start < ms) {
    if (await probe(port)) return true;
    await new Promise((r) => setTimeout(r, 300));
  }
  return false;
}

function run(cmd, args, env = {}) {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, {
      cwd: ROOT,
      stdio: 'inherit',           // 沙箱下允许 inherit，不允许 pipe
      env: { ...process.env, ...env },
    });
    child.on('exit', (code) => resolve(code ?? 1));
    child.on('error', () => resolve(1));
  });
}

const started = [];
const all = process.argv.includes('--all');

console.log('\n=== 准备服务 ===');
for (const s of SERVERS) {
  if (await probe(s.port)) {
    console.log(`  已在运行  ${s.name} :${s.port}`);
    continue;
  }
  const child = spawn(NODE, [s.script], {
    cwd: ROOT,
    stdio: 'ignore',
    env: { ...process.env, ...s.env },
  });
  started.push({ ...s, child });
  const ok = await waitPort(s.port);
  console.log(`  ${ok ? '已启动' : '启动失败'}  ${s.name} :${s.port}`);
}

const results = [];
const suites = all ? [...UNIT, ...E2E, ...LEGACY] : [...UNIT, ...E2E];

console.log('\n=== 单元测试 ===');
for (const [name, file] of UNIT) {
  process.stdout.write(`  ${name} … `);
  const code = await run(NODE, ['--test', file]);
  results.push({ name, ok: code === 0 });
  console.log(code === 0 ? '通过' : `失败（exit ${code}）`);
}

console.log('\n=== 端到端 ===');
for (const [name, file] of (all ? [...E2E, ...LEGACY] : E2E)) {
  process.stdout.write(`  ${name} … `);
  const code = await run(NODE, [file], { HUASHU_SKILL: process.env.HUASHU_SKILL || '' });
  results.push({ name, ok: code === 0 });
  console.log(code === 0 ? '通过' : `失败（exit ${code}）`);
}

// 清理自己启动的服务
for (const s of started) {
  try { s.child.kill(); } catch (e) {}
}

const failed = results.filter((r) => !r.ok);
console.log('\n=== 汇总 ===');
for (const r of results) console.log(`  ${r.ok ? '✓' : '✗'} ${r.name}`);
console.log(`\n共 ${results.length} 套，失败 ${failed.length} 套`);
if (failed.length) {
  console.log('失败项：' + failed.map((f) => f.name).join('、'));
  process.exitCode = 1;
} else {
  console.log('全部通过，可以提交。');
}
