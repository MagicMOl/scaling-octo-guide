/* 相册导入：在端上解析拍摄时间并按年归集
   硬约束：照片本身**不上传**，只读元信息；无拍摄时间时退回文件修改时间 */
(function (root) {
  function readTiff(view, base) {
    var little;
    var order = view.getUint16(base);
    if (order === 0x4949) little = true;
    else if (order === 0x4D4D) little = false;
    else return null;
    if (view.getUint16(base + 2, little) !== 42) return null;
    var ifd0 = view.getUint32(base + 4, little);

    function entries(offset, length) {
      var n = view.getUint16(base + offset, little);
      var out = {};
      for (var i = 0; i < n; i++) {
        var e = base + offset + 2 + i * 12;
        if (e + 12 > base + length) break;
        var tag = view.getUint16(e, little);
        var type = view.getUint16(e + 2, little);
        var count = view.getUint32(e + 4, little);
        var valueOff = view.getUint32(e + 8, little);
        out[tag] = { type: type, count: count, valueOff: valueOff, at: e + 8 };
      }
      return out;
    }

    var ifd = entries(ifd0, view.byteLength - base);
    var exifPtr = ifd[0x8769];
    var wanted = [0x9003, 0x9004]; // DateTimeOriginal, DateTimeDigitized
    var pools = [];
    if (exifPtr) pools.push(entries(exifPtr.valueOff, view.byteLength - base));
    pools.push(ifd);

    for (var p = 0; p < pools.length; p++) {
      for (var w = 0; w < wanted.length; w++) {
        var ent = pools[p][wanted[w]];
        if (!ent) continue;
        var start = ent.count > 4 ? base + ent.valueOff : ent.at;
        var chars = [];
        for (var k = 0; k < Math.min(ent.count, 20); k++) {
          var code = view.getUint8(start + k);
          if (!code) break;
          chars.push(String.fromCharCode(code));
        }
        var s = chars.join('').trim();
        if (/^\d{4}[:/-]\d{2}[:/-]\d{2}/.test(s)) return s;
      }
    }
    // 兜底：IFD0 的 DateTime（0132）
    var dt = ifd[0x0132];
    if (dt) {
      var st = dt.count > 4 ? base + dt.valueOff : dt.at;
      var cs = [];
      for (var q = 0; q < Math.min(dt.count, 20); q++) {
        var c = view.getUint8(st + q);
        if (!c) break;
        cs.push(String.fromCharCode(c));
      }
      var ss = cs.join('').trim();
      if (/^\d{4}[:/-]\d{2}[:/-]\d{2}/.test(ss)) return ss;
    }
    return null;
  }

  function toView(input) {
    if (!input) return null;
    if (input instanceof ArrayBuffer) return new DataView(input);
    // 兼容 Buffer / Uint8Array 等视图类型
    if (ArrayBuffer.isView(input)) return new DataView(input.buffer, input.byteOffset, input.byteLength);
    return null;
  }

  function readExifDate(arrayBuffer) {
    try {
      var view = toView(arrayBuffer);
      if (!view) return null;
      if (view.byteLength < 12 || view.getUint16(0) !== 0xFFD8) return null;
      var off = 2;
      while (off + 4 <= view.byteLength) {
        var marker = view.getUint16(off);
        if ((marker & 0xFF00) !== 0xFF00) return null;
        if (marker === 0xFFDA) return null; // 到图像数据了，没有 EXIF
        var len = view.getUint16(off + 2);
        if (len < 2) return null;
        if (marker === 0xFFE1) {
          var start = off + 4;
          if (view.getUint32(start) === 0x45786966) {
            return readTiff(view, start + 6);
          }
        }
        off += 2 + len;
      }
      return null;
    } catch (e) {
      return null;
    }
  }

  function yearOf(dateStr) {
    var m = /^(\d{4})/.exec(String(dateStr || ''));
    return m ? Number(m[1]) : null;
  }

  // files: [{ name, lastModified, arrayBuffer() }]
  async function planImport(files) {
    var out = { groups: [], unknown: [], total: 0 };
    var byYear = {};
    for (var i = 0; i < files.length; i++) {
      var f = files[i];
      var date = null;
      try {
        var buf = await f.arrayBuffer();
        date = readExifDate(buf);
      } catch (e) { date = null; }
      var year = yearOf(date);
      var fallback = false;
      if (!year) {
        var t = Number(f.lastModified || 0);
        if (t) { year = new Date(t).getFullYear(); fallback = true; }
      }
      out.total += 1;
      if (!year) { out.unknown.push(f.name); continue; }
      if (!byYear[year]) byYear[year] = { year: year, count: 0, samples: [], fallback: 0 };
      byYear[year].count += 1;
      if (fallback) byYear[year].fallback += 1;
      if (byYear[year].samples.length < 3) byYear[year].samples.push(f.name);
    }
    out.groups = Object.keys(byYear).map(function (y) { return byYear[y]; }).sort(function (a, b) { return b.year - a.year; });
    return out;
  }

  // 生成要写入本地档案的记录文案
  function recordsFor(group) {
    var n = group.count;
    var label = group.year + ' 年 · 相册导入 ' + n + ' 张';
    return label;
  }

  function describe(plan) {
    if (!plan.groups.length) return '没有识别到可归年的照片';
    var parts = plan.groups.slice(0, 3).map(function (g) { return g.year + ' 年 ' + g.count + ' 张'; });
    var more = plan.groups.length > 3 ? ' 等 ' + plan.groups.length + ' 个年份' : '';
    var fb = plan.total - plan.groups.reduce(function (a, g) { return a + (g.count - g.fallback); }, 0);
    var tail = fb ? '，其中 ' + fb + ' 张没有拍摄时间，按文件时间归年' : '';
    return '将写入 ' + parts.join('、') + more + tail;
  }

  root.RL_IMPORT = {
    readExifDate: readExifDate,
    planImport: planImport,
    recordsFor: recordsFor,
    describe: describe,
  };
})(typeof window !== 'undefined' ? window : globalThis);
