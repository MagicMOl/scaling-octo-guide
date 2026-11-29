// 日历与简历两路导入的解析测试
import fs from 'node:fs';
import path from 'node:path';

function load(file, globalName) {
  const src = fs.readFileSync(path.resolve(file), 'utf8');
  const sandbox = {};
  new Function('window', 'globalThis', src)(sandbox, sandbox);
  return sandbox[globalName];
}

const ICS = load('design-demos/app/import-ics.js', 'RL_IMPORT_ICS');
const RES = load('design-demos/app/import-resume.js', 'RL_IMPORT_RESUME');

const results = [];
const check = (name, pass, detail) => results.push({ name, pass, detail: String(detail ?? '').slice(0, 100) });

const icsText = [
  'BEGIN:VCALENDAR',
  'VERSION:2.0',
  'BEGIN:VEVENT',
  'DTSTART:20180503T120000Z',
  'SUMMARY:产品评审',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'DTSTART;TZID=Asia/Shanghai:20180701T090000',
  'SUMMARY:团队出行',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'DTSTART:20210202',
  'SUMMARY:一次很长的会议名称\\, 带逗号',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'DTSTART:20180815',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'SUMMARY:没有时间的日程',
  'END:VEVENT',
  'END:VCALENDAR',
].join('\r\n');

// 1 基础解析
{
  const ev = ICS.parseICS(icsText);
  check('解析出 4 个事件（无时间那条被丢）', ev.length === 4, ev.length);
  check('年份正确', ev.map((e) => e.year).join(',') === '2018,2018,2021,2018', ev.map((e) => e.year).join(','));
  check('转义逗号还原', ev[2].summary.includes('带逗号'), ev[2].summary);
  check('缺 SUMMARY 不崩', ev[3].summary === '', JSON.stringify(ev[3]));
}

// 2 折行处理
{
  const folded = 'BEGIN:VEVENT\r\nDTSTART:20200101\r\nSUMMARY:很长的标题\r\n 后半段\r\nEND:VEVENT';
  const ev = ICS.parseICS(folded);
  check('折行被拼接', ev.length === 1 && ev[0].summary.includes('后半段'), ev[0] && ev[0].summary);
}

// 3 非法日期被拒
{
  check('13 月被拒', ICS.parseDate('20201301') === null, '');
  check('年份越界被拒', ICS.parseDate('18000101') === null, '');
  check('空值被拒', ICS.parseDate('') === null, '');
}

// 4 分组与文案
{
  const groups = ICS.groupByYear(ICS.parseICS(icsText));
  const y2018 = groups.find((g) => g.year === 2018);
  check('2018 归到 3 条', y2018 && y2018.count === 3, JSON.stringify(groups.map((g) => g.year + ':' + g.count)));
  check('文案含年份与条数', ICS.recordsFor(y2018).includes('2018 年 · 日历事件 3 条'), ICS.recordsFor(y2018));
  check('预览文案可读', ICS.describe({ groups }).includes('2018 年 3 条'), ICS.describe({ groups }));
  check('空日历文案', ICS.describe({ groups: [] }).includes('没有'), '');
}

// ---------- 简历 ----------
const resume = [
  '张三  产品经理',
  '2018.05 - 2021.07  某某科技有限公司  高级产品经理',
  '2021.08 - 至今    另一家科技  产品负责人',
  '2015-2016 创业公司 联合创始人',
  '教育经历：某大学 2010.09 - 2014.06 计算机',
  '爱好：摄影、跑步',
].join('\n');

// 5 简历解析
{
  const items = RES.parseResume(resume);
  check('识别出 4 条', items.length === 4, JSON.stringify(items.map((i) => i.startYear)));
  check('区间起点正确', items[0].startYear === 2018 && items[0].endYear === 2021, JSON.stringify(items[0]));
  check('至今被识别', items[1].startYear === 2021 && items[1].endYear === null, JSON.stringify(items[1]));
  check('抽出去掉年份的正文', items[0].text.includes('某某科技') && !items[0].text.startsWith('2018'), items[0].text);
  check('无关行被跳过', !items.some((i) => i.text.includes('爱好')), '');
  check('教育经历也能认', items.some((i) => i.startYear === 2010), '');
}

// 6 简历分组与文案
{
  const groups = RES.groupByYear(RES.parseResume(resume));
  check('简历按年分组', groups.length === 4, groups.map((g) => g.year).join(','));
  check('简历文案含公司', RES.recordsFor(groups.find((g) => g.year === 2018)).includes('某某科技'), '');
  check('空简历文案', RES.describe({ groups: [] }).includes('没有'), '');
}

// 7 脏输入
{
  check('空字符串不崩', RES.parseResume('').length === 0, '');
  check('纯噪声不崩', RES.parseResume('!!!\n\n???').length === 0, '');
  check('1899 年被拒', RES.parseResume('1899-1900 太早的公司').length === 0, '');
}

const failed = results.filter((r) => !r.pass);
console.log(JSON.stringify({ total: results.length, failed: failed.length, results }, null, 1));
if (failed.length) process.exitCode = 1;
