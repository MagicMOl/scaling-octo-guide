/* 简历导入：从纯文本里抽「年份 + 公司/学校 + 职位」
   只做保守匹配：认得「2018.05 - 2021.07 某公司 产品经理」这类写法；
   认不出的行一律跳过，不猜。 */
(function (root) {
  // 用非捕获写年份，避免捕获组错位（否则 m[2] 拿到的是「20」而不是结束年）
  var Y = '(?:19|20)\\d{2}';
  var MONTH = '(?:[.\\-/年]\\s?\\d{1,2}\\s?月?)?';
  // 2018.05 - 2021.07 / 2018-2021 / 2018 年 5 月 - 2021 年 7 月
  var RANGE = new RegExp('(' + Y + ')' + MONTH + '\\s*[-–—~至到]+\\s*(' + Y + '|至今|现在|present|now)' + MONTH, 'i');
  var SINGLE = new RegExp('^\\s*(' + Y + ')\\s*[.\\-/年]\\s*\\d{1,2}', 'i');

  function clean(s) {
    return String(s || '')
      .replace(/[|｜·•]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function parseResume(text) {
    var lines = String(text || '').split(/\r?\n/);
    var out = [];
    lines.forEach(function (raw) {
      var line = clean(raw);
      if (!line) return;
      var m = RANGE.exec(line);
      var startYear = null;
      var endYear = null;
      var rest = line;
      if (m) {
        startYear = Number(m[1]);
        var tail = m[2];
        endYear = /^\d{4}$/.test(tail) ? Number(tail) : null;
        rest = line.slice(m.index + m[0].length);
      } else {
        var s = SINGLE.exec(line);
        if (s) { startYear = Number(s[1]); rest = line.slice(s[0].length); }
      }
      if (!startYear || startYear < 1950 || startYear > 2100) return;
      rest = clean(rest).replace(/^[-–—:：,，.、\s\d]+/, '');
      if (!rest || rest.length < 2) return;
      out.push({ startYear: startYear, endYear: endYear, text: rest.slice(0, 60) });
    });
    return out;
  }

  function groupByYear(items) {
    var byYear = {};
    (items || []).forEach(function (it) {
      var y = it.startYear;
      if (!byYear[y]) byYear[y] = { year: y, count: 0, samples: [] };
      byYear[y].count += 1;
      if (byYear[y].samples.length < 3) byYear[y].samples.push(it.text);
    });
    return Object.keys(byYear).map(function (y) { return byYear[y]; }).sort(function (a, b) { return b.year - a.year; });
  }

  function recordsFor(group) {
    return group.year + ' 年 · ' + group.samples.slice(0, 2).join(' / ');
  }

  function describe(plan) {
    if (!plan.groups.length) return '没有从简历里识别到可用条目';
    var parts = plan.groups.slice(0, 3).map(function (g) { return g.year + ' 年 ' + g.count + ' 条'; });
    var more = plan.groups.length > 3 ? ' 等 ' + plan.groups.length + ' 个年份' : '';
    return '将写入 ' + parts.join('、') + more;
  }

  root.RL_IMPORT_RESUME = {
    parseResume: parseResume,
    groupByYear: groupByYear,
    recordsFor: recordsFor,
    describe: describe,
  };
})(typeof window !== 'undefined' ? window : globalThis);
