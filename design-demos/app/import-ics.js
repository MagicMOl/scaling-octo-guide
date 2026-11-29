/* 日历导入：解析 .ics（iCalendar），按年份归集事件
   只读 DTSTART 与 SUMMARY，不处理重复规则与提醒 */
(function (root) {
  // iCalendar 允许折行：以空格或 tab 开头的行是上一行的延续
  function unfold(text) {
    return String(text || '')
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      .replace(/\n[ \t]/g, '');
  }

  function unescapeText(s) {
    return String(s || '')
      .replace(/\\n/gi, ' ')
      .replace(/\\,/g, ',')
      .replace(/\\;/g, ';')
      .replace(/\\\\/g, '\\')
      .trim();
  }

  // 支持 20180503 / 20180503T120000 / 20180503T120000Z
  function parseDate(value) {
    var m = /^(\d{4})(\d{2})(\d{2})/.exec(String(value || '').trim());
    if (!m) return null;
    var year = Number(m[1]);
    var month = Number(m[2]);
    var day = Number(m[3]);
    if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return null;
    return { year: year, month: month, day: day };
  }

  function parseICS(text) {
    var lines = unfold(text).split('\n');
    var events = [];
    var cur = null;
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      if (/^BEGIN:VEVENT/i.test(line)) { cur = {}; continue; }
      if (/^END:VEVENT/i.test(line)) {
        if (cur && cur.date) {
          events.push({ year: cur.date.year, month: cur.date.month, date: cur.date, summary: cur.summary || '' });
        }
        cur = null;
        continue;
      }
      if (!cur) continue;
      var idx = line.indexOf(':');
      if (idx < 0) continue;
      var head = line.slice(0, idx);
      var value = line.slice(idx + 1);
      var name = head.split(';')[0].toUpperCase();
      if (name === 'DTSTART') {
        cur.date = parseDate(value);
      } else if (name === 'SUMMARY') {
        cur.summary = unescapeText(value);
      }
    }
    return events;
  }

  // 同类事件合并：同一年多条只出一条汇总，避免把日历塞满
  function groupByYear(events) {
    var byYear = {};
    (events || []).forEach(function (e) {
      if (!byYear[e.year]) byYear[e.year] = { year: e.year, count: 0, samples: [] };
      byYear[e.year].count += 1;
      if (e.summary && byYear[e.year].samples.length < 3) byYear[e.year].samples.push(e.summary);
    });
    return Object.keys(byYear).map(function (y) { return byYear[y]; }).sort(function (a, b) { return b.year - a.year; });
  }

  function recordsFor(group) {
    var sample = group.samples.length ? '（' + group.samples.slice(0, 2).join('、') + '）' : '';
    return group.year + ' 年 · 日历事件 ' + group.count + ' 条' + sample;
  }

  function describe(plan) {
    if (!plan.groups.length) return '没有从日历里识别到事件';
    var parts = plan.groups.slice(0, 3).map(function (g) { return g.year + ' 年 ' + g.count + ' 条'; });
    var more = plan.groups.length > 3 ? ' 等 ' + plan.groups.length + ' 个年份' : '';
    return '将写入 ' + parts.join('、') + more;
  }

  root.RL_IMPORT_ICS = {
    parseICS: parseICS,
    parseDate: parseDate,
    groupByYear: groupByYear,
    recordsFor: recordsFor,
    describe: describe,
  };
})(typeof window !== 'undefined' ? window : globalThis);
