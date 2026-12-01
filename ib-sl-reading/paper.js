(function () {
  var params = new URLSearchParams(location.search);
  var PID = params.get('id') || '';
  var ONLY = params.get('only');              // single-article practice (from theme page)
  ONLY = ONLY !== null && /^\d$/.test(ONLY) ? +ONLY : null;
  var TAB = ONLY !== null ? String(ONLY) : (params.get('t') !== null ? params.get('t') : '0');
  var NUM = ['一', '二', '三', '四', '五', '六'];
  var CIRC = ['', '❶', '❷', '❸', '❹', '❺', '❻', '❼', '❽', '❾', '❿'];
  var LET = 'ABCDEFGHIJKLMNOP';
  var KEY_A = 'ibsl.ans.' + PID + (ONLY !== null ? '.a' + ONLY : ''), KEY_D = 'ibsl.done.' + PID + (ONLY !== null ? '.a' + ONLY : ''), KEY_N = 'ibhl.name';
  var ANS = store.get(KEY_A, {});
  var DONE = store.get(KEY_D, false);
  var P = null;      // current-script paper
  var PS = null;     // simplified paper (grading keys)
  var RESULT = null;

  function L(s, t) { return SCRIPT === 't' ? t : s; }
  function save() { store.set(KEY_A, ANS); }

  if (!/^[0-9a-z-]+$/.test(PID)) { document.getElementById('main').textContent = 'Paper not found.'; return; }
  var sc = document.createElement('script');
  sc.src = 'data/' + PID + '.js?v=r1201ty';
  sc.onload = function () { if (!window.PAPERS || !PAPERS[PID]) return fail(); PS = PAPERS[PID].s; if (DONE) RESULT = grade(); render(); loadScript('data/' + PID + '.lx.js?v=r1201ty'); };
  sc.onerror = fail;
  document.body.appendChild(sc);
  function fail() { document.getElementById('main').innerHTML = '<p>找不到这份试卷。<a href="index.html">返回目录</a></p>'; }

  // ------------------------------------------------------------ grading
  function hasSet(input, sets) {
    var x = norm(input);
    if (!x) return false;
    return sets.some(function (set) { return set.every(function (k) { return x.indexOf(norm(k)) >= 0; }); });
  }
  function hasAny(input, words) { var x = norm(input); return (words || []).some(function (w) { return x.indexOf(norm(w)) >= 0; }); }
  // markscheme 'not acceptable on its own': answer that is exactly one of these is wrong
  function isOnly(input, words) { var x = norm(input); return (words || []).some(function (w) { return x === norm(w); }); }
  function okAns(v, acc, rej, only) { return hasSet(v, acc) && !hasAny(v, rej) && !isOnly(v, only); }
  function gradeQ(q) {
    // returns {got, max, parts:{key:bool}}
    var r = { got: 0, max: 0, parts: {} };
    function part(key, ok) { r.parts[key] = ok; r.max++; if (ok) r.got++; }
    switch (q.type) {
      case 'mc': part('q' + q.n, ANS['q' + q.n] === q.ans); break;
      case 'match':
        q.n.forEach(function (n, i) {
          var ok = ANS['q' + n] === q.ans[i];
          (q.anyorder || []).forEach(function (g) {
            // answers inside one group may come in any order (each correct letter counts once)
            if (g.indexOf(i) < 0) return;
            var want = g.map(function (j) { return q.ans[j]; }), mine = ANS['q' + n];
            var earlier = g.filter(function (j) { return j < i; }).map(function (j) { return ANS['q' + q.n[j]]; });
            ok = want.indexOf(mine) >= 0 && earlier.indexOf(mine) < 0;
          });
          part('q' + n, ok);
        }); break;
      case 'bank':
        q.n.forEach(function (n, i) { part('q' + n, !!ANS['q' + n] && (norm(ANS['q' + n]) === norm(q.ans[i]) || ((q.alt && q.alt[i]) || []).some(function (a) { return norm(a) === norm(ANS['q' + n]); }))); }); break;
      case 'multi':
        var sel = ANS['q' + q.n] || [];
        r.max = q.pick;
        sel.forEach(function (l) { if (q.ans.indexOf(l) >= 0) r.got++; });
        r.got = Math.min(r.got, q.pick);
        break;
      case 'short':
        var v = ANS['q' + q.n] || '';
        part('q' + q.n, okAns(v, q.accept, q.reject, q.only)); break;
      case 'short2':
        var used = {};
        'abcd'.slice(0, q.k || 2).split('').forEach(function (p) {
          var val = ANS['q' + q.n + p] || '', ok = false;
          q.pool.forEach(function (pe, i) {
            if (!ok && !used[i] && okAns(val, pe.k, pe.x, pe.o)) { ok = true; used[i] = 1; }
          });
          part('q' + q.n + p, ok);
        });
        break;
      case 'tf':
        var c = ANS['q' + q.n + 'tf'];
        var okTf = (c === 'T' && q.ans) || (c === 'F' && !q.ans);
        var okR = okAns(ANS['q' + q.n + 'r'] || '', q.accept, q.reject, q.only);
        r.max = 1; r.got = okTf && okR ? 1 : 0; r.tf = okTf; r.reason = okR;
        break;
    }
    return r;
  }
  function grade() {
    var res = { got: 0, max: 0, texts: [], q: {} };
    PS.texts.forEach(function (t, ti) {
      var g = 0, m = 0;
      if (ONLY !== null && ti !== ONLY) { res.texts.push(null); return; }
      t.questions.forEach(function (q, qi) {
        if (q.type === 'head' || q.type === 'write') return;
        var r = gradeQ(q); res.q[ti + '.' + qi] = r; g += r.got; m += r.max;
      });
      res.texts.push({ got: g, max: m }); res.got += g; res.max += m;
    });
    res.scaled = s40(res.got, res.max);
    return res;
  }
  // convert any raw score to a /40 score (1 decimal)
  function s40(got, max) { return max ? Math.round(got * 40 / max * 10) / 10 : 0; }

  // ------------------------------------------------------------ rendering
  var MYV = [];
  function hlRanges(line) {
    var sl = Array.from(toSimp(line)).join(''), marks = new Array(Array.from(sl).length).fill(0), arr = Array.from(sl);
    MYV.forEach(function (w) {
      var wa = Array.from(w); if (!wa.length) return;
      for (var i = 0; i + wa.length <= arr.length; i++) {
        var ok = true; for (var k = 0; k < wa.length; k++) if (arr[i + k] !== wa[k]) { ok = false; break; }
        if (ok) for (k = 0; k < wa.length; k++) marks[i + k] = 1;
      }
    });
    return marks;
  }
  function blanks(s) {
    if (MYV.length && /[^\x00-\x7f]/.test(s)) {
      var chars = Array.from(s), mk = hlRanges(s), out = '', on = false;
      if (mk.length === chars.length) {
        chars.forEach(function (c, i) { if (mk[i] && !on) { out += '\u0001'; on = true; } if (!mk[i] && on) { out += '\u0002'; on = false; } out += c; });
        if (on) out += '\u0002';
        s = out;
      }
    }
    return esc(s).replace(/\u0001/g, '<mark class="hl">').replace(/\u0002/g, '</mark>').replace(/\[(例|\d+)\]/g, function (_, n) {
      var v = n !== '例' && ANS['q' + n] ? ANS['q' + n] : '';
      return '<span class="blank' + (v ? ' filled' : '') + '" data-blank="' + n + '">[ – ' + (v ? esc(v) : n) + ' – ]</span>';
    });
  }
  function passage(t) {
    var h = '<div class="passage"><h2>' + esc(t.title) + '</h2><p class="tip">' + L('提示：用鼠标选中文章里的词语，可以加入“我的词汇表”，拼音、英文和例句会自动加上。', '提示：用滑鼠選中文章裡的詞語，可以加入「我的詞彙表」，拼音、英文和例句會自動加上。') + enT('Tip: select a word in the passage to add it to My Vocabulary. Pinyin, English and an example sentence are added automatically.') + '</p>';
    if (t.numbered) {
      var ln = 0;
      h += '<div class="lines">';
      t.paras.forEach(function (p) {
        p.lines.forEach(function (line, i) {
          ln++;
          var mk = i === 0 && p.m ? '<span class="pm">' + CIRC[p.m] + '</span> ' : '';
          h += '<div class="ln">' + (ln % 5 === 0 ? ln : '') + '</div><div class="tx">' + mk + blanks(line) + '</div>';
        });
        h += '<div></div><div style="height:6px"></div>';
      });
      h += '</div>';
    } else {
      t.paras.forEach(function (p) {
        h += '<div class="para"><div class="mk">' + (CIRC[p.m] || '') + '</div><div>' + p.lines.map(blanks).join('<br>') + '</div></div>';
      });
    }
    if (t.note) h += '<div class="note">' + esc(t.note) + '</div>';
    h += '<div class="src">' + esc(t.source) + '</div></div>';
    return h;
  }
  function fbLine(ok, model, extra) {
    if (!DONE) return '';
    return '<div class="fb">' + (ok ? '<span class="r">✓ ' + L('正确', '正確') + '</span>' : '<span class="w">✗ ' + L('错误', '錯誤') + '</span>') +
      (extra || '') + (model ? '　<span class="model">' + L('参考答案：', '參考答案：') + esc(model) + '</span>' : '') + '</div>';
  }
  function cls(r) { if (!DONE) return 'q'; return 'q ' + (r.got === r.max ? 'ok' : r.got > 0 ? 'part' : 'bad'); }
  function markTag(m) { return '<span class="mark">[' + m + ' ' + L('分', '分') + ']</span>'; }
  function dis() { return DONE ? ' disabled' : ''; }
  function nums(q) { return Array.isArray(q.n) ? q.n[0] + '–' + q.n[q.n.length - 1] : q.n; }

  function question(q, qs, key) {
    var r = RESULT ? RESULT.q[key] : null, h = '';
    switch (q.type) {
      case 'head': return '<div class="head">' + esc(q.text) + '</div>';
      case 'write':
        return '<div class="q write"><div class="wtask">' + esc(q.text) + '</div><div class="muted">' + L('这是写作题，不自动评分，请写好后交给老师批改。', '這是寫作題，不自動評分，請寫好後交給老師批改。') + enT('This is a writing task. It is not marked automatically; give it to your teacher.') + '</div>' +
          '<textarea data-k="w' + q.n + '" rows="12">' + esc(ANS['w' + q.n] || '') + '</textarea><div class="muted wc">' + L('字数：', '字數：') + '<span>' + Array.from((ANS['w' + q.n] || '').replace(/\s/g, '')).length + '</span></div>' +
          (DONE && q.points ? '<div class="fb"><b>' + L('评分参考（内容要点）：', '評分參考（內容要點）：') + '</b><div class="wtask">' + esc(q.points) + '</div></div>' : '') + '</div>';
      case 'mc':
        h = '<div class="' + cls(r) + '"><span class="qn">' + q.n + '.</span>' + esc(q.text) + '<div class="opts">';
        q.opts.forEach(function (o, i) {
          var l = LET[i];
          h += '<label><input type="radio" name="q' + q.n + '" value="' + l + '"' + (ANS['q' + q.n] === l ? ' checked' : '') + dis() + ' data-k="q' + q.n + '"><span class="lt">' + l + '.</span><span>' + esc(o) + '</span></label>';
        });
        return h + '</div>' + (r ? fbLine(r.got === 1, r.got ? '' : qs.ans) : '') + '</div>';
      case 'multi':
        var sel = ANS['q' + q.n] || [];
        h = '<div class="' + cls(r) + '">' + markTag(q.pick) + '<span class="qn">' + q.n + '.</span>' +
          L('选出 ', '選出 ') + '<b>' + q.pick + '</b>' + L(' 个正确的叙述。', ' 個正確的敘述。') + enT('Choose ' + q.pick + ' true statements.') + (q.stem ? '<div>' + esc(q.stem) + '</div>' : '') + '<div class="opts" data-pick="' + q.pick + '" data-q="' + q.n + '">';
        q.opts.forEach(function (o, i) {
          var l = LET[i];
          if (q.example === l) { h += '<label class="ex"><input type="checkbox" checked disabled><span class="lt">' + l + '.</span><span>' + esc(o) + ' <i>（' + L('例', '例') + '）</i></span></label>'; return; }
          h += '<label><input type="checkbox" value="' + l + '"' + (sel.indexOf(l) >= 0 ? ' checked' : '') + dis() + ' data-multi="q' + q.n + '"><span class="lt">' + l + '.</span><span>' + esc(o) + '</span></label>';
        });
        h += '</div>';
        if (r) h += '<div class="fb">' + L('得分', '得分') + ' ' + r.got + '/' + r.max + '　' + L('正确答案：', '正確答案：') + qs.ans.join('、') + '</div>';
        return h + '</div>';
      case 'match':
        h = '<div class="' + cls(r) + '">' + markTag(q.n.length) + '<span class="qn">' + nums(q) + '.</span>' + '<div class="optlist">';
        q.opts.forEach(function (o, i) { h += '<div><span class="lt">' + LET[i] + '.</span><span>' + esc(o) + '</span></div>'; });
        h += '</div>';
        if (q.example) h += '<div class="mrow exline"><span class="it">' + L('例：', '例：') + esc(q.example[0]) + '</span><b>' + q.example[1] + '</b></div>';
        q.items.forEach(function (it, i) {
          var n = q.n[i], v = ANS['q' + n] || '';
          var ok = r && r.parts['q' + n];
          h += '<div class="mrow"><span class="it"><span class="qn">' + n + '.</span>' + esc(it) + '</span><select data-k="q' + n + '"' + dis() + '><option value="">—</option>';
          q.opts.forEach(function (_, j) { var l = LET[j]; if (q.example && q.example[1] === l) return; h += '<option' + (v === l ? ' selected' : '') + '>' + l + '</option>'; });
          h += '</select>' + (r ? (ok ? '<span class="fb r">✓</span>' : '<span class="fb w">✗ ' + qs.ans[i] + '</span>') : '') + '</div>';
        });
        return h + '</div>';
      case 'bank':
        h = '<div class="' + cls(r) + '">' + markTag(q.n.length) + '<span class="qn">' + nums(q) + '.</span>' +
          L('从下面的词汇中选出合适的词填空（点词语可直接填入）。', '從下面的詞彙中選出合適的詞填空（點詞語可直接填入）。') + enT('Choose the right word from the box for each blank (click a word to fill it in).') + '<div class="bank">';
        q.bank.forEach(function (w) { h += '<button type="button" class="chip' + (w === q.example ? ' ex' : '') + '" data-chip="' + esc(w) + '"' + (DONE || w === q.example ? ' disabled' : '') + '>' + esc(w) + '</button>'; });
        h += '</div>';
        if (q.text) h += '<div class="summ">' + esc(q.text).replace(/\[(例|\d+)\]/g, '<b>[ – $1 – ]</b>') + '</div>';
        if (q.example) h += '<div class="brow exline"><b>' + L('例', '例') + '：[ – 例 – ]</b><span>' + esc(q.example) + '</span></div>';
        q.n.forEach(function (n, i) {
          h += '<div class="brow"><b>' + n + '. [ – ' + n + ' – ]</b><input type="text" data-k="q' + n + '" data-bank="1" value="' + esc(ANS['q' + n] || '') + '"' + dis() + ' autocomplete="off">' +
            (r ? (r.parts['q' + n] ? '<span class="fb r">✓</span>' : '<span class="fb w">✗&nbsp;' + esc(q.show[i]) + '</span>') : '') + '</div>';
        });
        return h + '</div>';
      case 'short':
        h = '<div class="' + cls(r) + '"><span class="qn">' + q.n + '.</span>' + esc(q.text) +
          '<input type="text" data-k="q' + q.n + '" value="' + esc(ANS['q' + q.n] || '') + '"' + dis() + ' autocomplete="off">';
        return h + (r ? fbLine(r.got === 1, q.model) : '') + '</div>';
      case 'short2':
        h = '<div class="' + cls(r) + '">' + markTag(q.k || 2) + '<span class="qn">' + q.n + '.</span>' + esc(q.text);
        'abcd'.slice(0, q.k || 2).split('').forEach(function (p) {
          h += '<div class="brow"><b style="min-width:2em">(' + p + ')</b><input type="text" data-k="q' + q.n + p + '" value="' + esc(ANS['q' + q.n + p] || '') + '"' + dis() + ' autocomplete="off">' +
            (r ? (r.parts['q' + q.n + p] ? '<span class="fb r">✓</span>' : '<span class="fb w">✗</span>') : '') + '</div>';
        });
        if (r) h += '<div class="fb">' + L('得分', '得分') + ' ' + r.got + '/' + r.max + '　' + L('参考答案：', '參考答案：') + esc(q.model) + '</div>';
        return h + '</div>';
      case 'tf':
        var c = ANS['q' + q.n + 'tf'] || '';
        h = '<div class="' + cls(r) + '"><span class="qn">' + q.n + '.</span>' + esc(q.text) +
          '<div class="tfrow"><label><input type="radio" name="tf' + q.n + '" value="T" data-k="q' + q.n + 'tf"' + (c === 'T' ? ' checked' : '') + dis() + '> ' + L('对', '對') + '</label>' +
          '<label><input type="radio" name="tf' + q.n + '" value="F" data-k="q' + q.n + 'tf"' + (c === 'F' ? ' checked' : '') + dis() + '> ' + L('错', '錯') + '</label></div>' +
          L('理由：', '理由：') + '<input type="text" data-k="q' + q.n + 'r" value="' + esc(ANS['q' + q.n + 'r'] || '') + '"' + dis() + ' autocomplete="off">';
        if (r) {
          var extra = '　' + L('对错', '對錯') + (r.tf ? '✓' : '✗') + '　' + L('理由', '理由') + (r.reason ? '✓' : '✗') + '　' + L('正确答案：', '正確答案：') + (qs.ans ? L('对', '對') : L('错', '錯'));
          h += fbLine(r.got === 1, q.model, extra);
        }
        return h + '</div>';
    }
    return '';
  }

  var CUR = 0; // article whose vocab the vocab tab shows
  function vocabPanel() {
    var h = '';
    var cur = ONLY !== null ? ONLY : CUR;
    P.texts.forEach(function (t, i) {
      if (i !== cur) return;
      h += '<div class="vocab"><h3>' + L('文章', '文章') + NUM[i] + '：' + esc(t.title) + '</h3>';
      var ri = 0, allS = (PS.texts[i].vocab || []).concat(PS.texts[i].idioms || []);
      function tbl(rows) { return '<table>' + rows.map(function (r) {
        var k = ri++, has = inVocab(PID, allS[k][0]);
        return '<tr><td class="w">' + esc(r[0]) + '</td><td class="p">' + esc(r[1]) + '</td><td>' + (r[3] && r[3] !== r[2] ? esc(r[2]) + '<div class="en">' + esc(r[3]) + '</div>' : esc(r[2])) + (r[4] ? '<div class="ex">' + L('例：', '例：') + exHtml(r[4], r[0]) + '</div>' : '') + '</td>' +
          '<td class="x"><button class="addk' + (has ? ' on' : '') + '" data-addk="' + k + '" title="' + L('加入我的词汇表', '加入我的詞彙表') + ' / Add to My Vocabulary">' + (has ? '✓' : '＋') + '</button></td></tr>'; }).join('') + '</table>'; }
      if (allS.length) h += '<p class="tip">' + L('按 ＋ 把词语加入“我的词汇表”，或者一次全部加入。', '按 ＋ 把詞語加入「我的詞彙表」，或者一次全部加入。') + enT('Press ＋ to add a word to My Vocabulary, or add them all at once.') + ' <button class="btn ghost" id="addall" data-ti="' + i + '">' + L('全部加入词汇表', '全部加入詞彙表') + enB('Add all') + '</button></p>';
      if (t.vocab && t.vocab.length) h += '<h4>' + L('重点词语', '重點詞語') + ' <span class="enb">Key words</span></h4>' + tbl(t.vocab);
      if (t.idioms && t.idioms.length) h += '<h4>' + L('成语·俗语', '成語·俗語') + ' <span class="enb">Idioms &amp; sayings</span></h4>' + tbl(t.idioms);
      h += '</div>';
    });
    return h;
  }
  function scorePanel() {
    if (!RESULT) return '<div class="score">' + L('还没有提交。做完所有文章后，按“提交答案”。', '還沒有提交。做完所有文章後，按「提交答案」。') + enT('Not submitted yet. When you have finished, press “Submit”.') + '</div>';
    var name = store.get(KEY_N, '');
    var h = '<div class="score">' + (name ? '<div>' + esc(name) + '</div>' : '') + (SENT !== null || window.REPORT_URL ? sentNote() : '');
    if (ONLY !== null) {
      h += '<div class="muted">' + L('单篇练习：', '單篇練習：') + esc(P.texts[ONLY].title) + '</div>' +
        '<table class="sum"><tr><th>' + L('本篇得分', '本篇得分') + '</th><td><b>' + RESULT.got + ' / ' + RESULT.max + '</b>（' + L('本篇满分 ', '本篇滿分 ') + RESULT.max + L(' 分', ' 分') + '）</td></tr>' +
        '<tr><th>' + L('折合 40 分', '折合 40 分') + '</th><td><span class="big">' + RESULT.scaled + ' / 40</span></td></tr></table>';
      return h + analysis() + '</div>';
    }
    h += '<div class="big">' + RESULT.scaled + ' / 40</div>' +
      '<div class="muted">' + L('原始分', '原始分') + ' ' + RESULT.got + ' / ' + RESULT.max + (RESULT.max !== 40 ? L('（原卷满分 ' + RESULT.max + '，按比例换算为 40 分）', '（原卷滿分 ' + RESULT.max + '，按比例換算為 40 分）') : '') + '</div><table><tr><th>' + L('文章', '文章') + '</th><th>' + L('得分', '得分') + '</th><th>' + L('折合 40 分', '折合 40 分') + '</th></tr>';
    P.texts.forEach(function (t, i) { h += '<tr><td>' + NUM[i] + '　' + esc(t.title) + '</td><td>' + (RESULT.texts[i] && RESULT.texts[i].max ? RESULT.texts[i].got + ' / ' + RESULT.texts[i].max + '</td><td>' + s40(RESULT.texts[i].got, RESULT.texts[i].max) + ' / 40' : L('写作（老师批改）', '寫作（老師批改）') + '</td><td>—') + '</td></tr>'; });
    h += '</table><p class="muted" style="font-size:15px">' + L('简答题是按关键词自动判分的；如果你觉得自己的答案也对，请和老师确认。', '簡答題是按關鍵詞自動判分的；如果你覺得自己的答案也對，請和老師確認。') + enT('Short answers are marked automatically by key words. If you think your answer is also correct, check with your teacher.') + '</p>' + analysis() + '</div>';
    return h;
  }

  // ------------------------------------------------------------ 错题分析
  var CATS = {
    word:  ['词义理解', '詞義理解', '多读一遍整句，根据上下文推断词语意思，不要只看字面。', '多讀一遍整句，根據上下文推斷詞語意思，不要只看字面。'],
    find:  ['在原文中找词语', '在原文中找詞語', '答案必须是原文里的词语，抄得准确，不要多抄或少抄。注意题目给的行数。', '答案必須是原文裡的詞語，抄得準確，不要多抄或少抄。注意題目給的行數。'],
    main:  ['段落大意', '段落大意', '先读段落的第一句和最后一句，找出中心句，再看选项。', '先讀段落的第一句和最後一句，找出中心句，再看選項。'],
    detail:['细节理解', '細節理解', '先在原文中找到题目里的关键词，再逐个排除选项；小心“所有、只、一定、从不”这类绝对的说法。', '先在原文中找到題目裡的關鍵詞，再逐個排除選項；小心「所有、只、一定、從不」這類絕對的說法。'],
    match: ['句子配对', '句子配對', '前半句和后半句要在意思和语法上都连得上；做完再把整句读一遍检查。', '前半句和後半句要在意思和語法上都連得上；做完再把整句讀一遍檢查。'],
    bank:  ['选词填空', '選詞填空', '看空格前后的搭配和词性（连词、副词、动词、成语），把整句读通再选。', '看空格前後的搭配和詞性（連詞、副詞、動詞、成語），把整句讀通再選。'],
    short: ['简答题', '簡答題', '用原文里的关键句直接回答，答案要具体；不要用自己的话改写得太多。', '用原文裡的關鍵句直接回答，答案要具體；不要用自己的話改寫得太多。'],
    tf:    ['对错判断与理由', '對錯判斷與理由', '理由要抄原文中能证明对错的那一句，对错和理由都对才得分。', '理由要抄原文中能證明對錯的那一句，對錯和理由都對才得分。']
  };
  function catOf(q, head) {
    head = head || '';
    if (q.cat && CATS[q.cat]) return q.cat;
    switch (q.type) {
      case 'tf': return 'tf';
      case 'bank': return 'bank';
      case 'multi': return 'detail';
      case 'short2': return 'short';
      case 'short': return /找出|词语|行\)|行）/.test(head + q.text) && !/指的是/.test(q.text) ? 'find' : 'short';
      case 'match':
        var items = (q.items || []).map(function (x) { return String(x).replace(/（.*?）|\(.*?\)/g, '').trim(); });
        if (/标题|大意|主题/.test(head) || items.length && items.every(function (x) { return /^第.{1,3}段$/.test(x); })) return 'main';
        if (/填在|填入/.test(head) && items.every(function (x) { return /^\[/.test(x); })) return 'bank';
        if (/解释|意思|定义|同义|相似|相近|最接近|替换/.test(head) && !/结尾|句尾|句首|成句|句子|描述|采访|问题|开头/.test(head)) return 'word';
        return 'match';
      case 'mc': return /大意/.test(q.text) ? 'main' : /意思|是指|指的是|“|”/.test(q.text) ? 'word' : 'detail';
    }
    return 'detail';
  }
  // ------------------------------------------------------------ 逐题建议（具体到每道错题）
  function onlyHit(v, w) { var x = norm(v || ''); return !!x && (w || []).some(function (k) { return x === norm(k); }); }
  function blankAns(k) { var v = ANS[k]; return !v || (Array.isArray(v) && !v.length); }
  function unmark(s) { return String(s).replace(/\[(例|\d+)\]/g, '____'); }
  function cutS(txt) { return String(txt).match(/[^。！？!?；;\n]+[。！？!?；;」”』"）)]*/g) || []; }
  function textOf(T) { return T.paras.map(function (p) { return p.lines.join(''); }).join('\n'); }
  function bigr(s) { var x = norm(unmark(s).replace(/_/g, '')), o = {}; for (var i = 0; i < x.length - 1; i++) o[x.substr(i, 2)] = 1; return o; }
  // 在原文里找最能支持某个说法的句子
  function evidence(ti, main, extra) {
    var d = cutS(textOf(P.texts[ti])), s = cutS(textOf(PS.texts[ti]));
    var mb = bigr(main || ''), eb = bigr(extra || ''), best = 0, bi = -1, bm = 0;
    s.forEach(function (x, i) {
      var sb = bigr(x), sc = 0, mh = 0;
      Object.keys(mb).forEach(function (k) { if (sb[k]) { sc += 2; mh++; } });
      Object.keys(eb).forEach(function (k) { if (sb[k]) sc += 1; });
      if (sc > best) { best = sc; bi = i; bm = mh; }
    });
    var need = Math.min(3, Math.max(2, Math.floor(Object.keys(mb).length / 2)));
    if (bi < 0 || bm < need) return '';
    var full = unmark((d[bi] || s[bi]).trim()), src = unmark(s[bi].trim());
    if (full.length <= 70) return full;
    // 句子太长：只取匹配最集中的一段
    var all = {}; Object.keys(mb).forEach(function (k) { all[k] = 1; }); Object.keys(eb).forEach(function (k) { all[k] = 1; });
    var pos = [];
    for (var i = 0; i < src.length - 1; i++) if (all[norm(src.substr(i, 2))]) pos.push(i);
    if (!pos.length) return full.slice(0, 70) + '……';
    var a = Math.max(0, pos[0] - 12), b = Math.min(full.length, pos[pos.length - 1] + 16);
    if (b - a > 60) { var mid = pos[Math.floor(pos.length / 2)]; a = Math.max(0, mid - 28); b = Math.min(full.length, a + 60); }
    return (a > 0 ? '……' : '') + full.slice(a, b) + (b < full.length ? '……' : '');
  }
  function blankSentence(ti, n) {
    var d = cutS(textOf(P.texts[ti]));
    for (var i = 0; i < d.length; i++) if (d[i].indexOf('[' + n + ']') >= 0) return d[i].trim();
    return '';
  }
  function paraOf(ti, item) {
    var m = String(item).match(/第\s*([一二三四五六七八九十\d]+)\s*段/); if (!m) return '';
    var map = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 }, k = map[m[1]] || +m[1];
    var ps = P.texts[ti].paras.filter(function (p) { return p.m; }), p = ps[k - 1] || P.texts[ti].paras[k - 1];
    if (!p) return '';
    var s = unmark(p.lines.join('')).trim();
    return s.length > 90 ? s.slice(0, 90) + '……' : s;
  }
  function missingKeys(v, sets, setsD) {
    var x = norm(v || ''), bi = -1, bh = -1;
    (sets || []).forEach(function (set, i) {
      var h = set.filter(function (k) { return x.indexOf(norm(k)) >= 0; }).length;
      if (h > bh || (h === bh && bi >= 0 && set.length < sets[bi].length)) { bh = h; bi = i; }
    });
    if (bi < 0) return [];
    var D = (setsD && setsD[bi]) || sets[bi];
    return sets[bi].map(function (k, j) { return x.indexOf(norm(k)) >= 0 ? null : (D[j] || k); }).filter(function (k) { return k !== null; });
  }
  function q2(s) { s = String(s).trim().replace(/^[“「『"]+/, '').replace(/[”」』"]+$/, ''); return L('“', '「') + esc(s) + L('”', '」'); }
  function row(lb, html, cls) { return '<div class="r' + (cls ? ' ' + cls : '') + '"><span class="lb">' + lb + '</span><span>' + html + '</span></div>'; }
  function optList(opts, mine, right) {
    mine = [].concat(mine || []); right = [].concat(right || []);
    return '<ol class="ol">' + (opts || []).map(function (o, i) {
      var l = String.fromCharCode(65 + i), ok = right.indexOf(l) >= 0, me = mine.indexOf(l) >= 0;
      return '<li class="' + (ok ? 'ok' : me ? 'bad' : '') + '"><b>' + l + '.</b> ' + esc(o) + (ok ? ' ✓' : '') + (me && !ok ? ' ✗ ' + L('你选的', '你選的') : me && ok ? ' ' + L('（你选对了）', '（你選對了）') : '') + '</li>';
    }).join('') + '</ol>';
  }
  function cardH(n, cat, body) {
    return '<div class="why card"><div class="wh"><b>' + L('第 ', '第 ') + n + L(' 题', ' 題') + '</b><span class="tag">' + L(CATS[cat][0], CATS[cat][1]) + '</span></div>' + body + '</div>';
  }
  function analysis() {
    var stat = {}, cards = [], head = '', headD = '';
    PS.texts.forEach(function (t, ti) {
      if (ONLY !== null && ti !== ONLY) return;
      var tq = P.texts[ti].questions;
      t.questions.forEach(function (q, qi) {
        if (q.type === 'head') { head = q.text; headD = tq[qi].text; return; }
        if (q.type === 'write') return;
        var r = RESULT.q[ti + '.' + qi], c = catOf(q, head);
        stat[c] = stat[c] || { got: 0, max: 0, nums: [] };
        stat[c].got += r.got; stat[c].max += r.max;
        if (r.got < r.max) {
          stat[c].nums.push(Array.isArray(q.n) ? q.n.filter(function (n) { return !r.parts['q' + n]; }).join('、') : q.n);
          cards.push(reason(q, tq[qi], r, ti, headD, c));
        }
      });
    });
    var keys = Object.keys(stat).sort(function (a, b) { return stat[a].got / stat[a].max - stat[b].got / stat[b].max; });
    var h = '<div class="ana"><h3>' + L('错题分析', '錯題分析') + '</h3>';
    if (!cards.length) return h + '<p>' + L('全部答对，太棒了！', '全部答對，太棒了！') + '</p></div>';
    var weak = keys.filter(function (k) { return stat[k].got < stat[k].max; });
    h += '<p>' + L('最需要加强：', '最需要加強：') + '<b>' + weak.slice(0, 2).map(function (k) { return L(CATS[k][0], CATS[k][1]); }).join('、') + '</b></p>';
    h += '<table><tr><th>' + L('能力', '能力') + '</th><th>' + L('得分', '得分') + '</th><th>' + L('错题', '錯題') + '</th></tr>';
    keys.forEach(function (k) { var st = stat[k]; h += '<tr><td>' + L(CATS[k][0], CATS[k][1]) + '</td><td>' + st.got + '/' + st.max + '</td><td>' + (st.nums.join('，') || '✓') + '</td></tr>'; });
    h += '</table><h3>' + L('逐题建议', '逐題建議') + '</h3><p class="muted" style="font-size:15px">' + L('每道错题：题目、你的答案、正确答案，以及原文里的依据。', '每道錯題：題目、你的答案、正確答案，以及原文裡的依據。') + '</p>' + cards.join('') + '</div>';
    return h;
  }
  function reason(q, qd, r, ti, headD, cat) {
    headD = headD || ''; cat = cat || catOf(q, '');
    if (ti === undefined) ti = 0;
    var NA = '<i>' + L('没有作答', '沒有作答') + '</i>', T = L('题目', '題目'), Y = L('你的答案', '你的答案'), R = L('正确答案', '正確答案'), W = L('为什么', '為什麼');
    var b = '', ev, mine, n = q.n;
    switch (q.type) {
      case 'tf':
        var c = ANS['q' + n + 'tf'], rs = ANS['q' + n + 'r'] || '', yn = function (v) { return v ? L('对', '對') : L('错', '錯'); };
        b += row(T, esc(qd.text));
        b += row(Y, (c ? yn(c === 'T') : NA) + (rs ? L('，理由：', '，理由：') + q2(rs) : (c ? L('，没有写理由', '，沒有寫理由') : '')), 'you');
        b += row(R, '<b>' + yn(q.ans) + '</b>' + L('，理由：', '，理由：') + q2(qd.model), 'right');
        if (!c) ev = L('这题没有作答。', '這題沒有作答。');
        else if (!r.tf) ev = L('原文写的是 ', '原文寫的是 ') + q2(qd.model) + L('，', '，') + (q.ans ? L('和题目的说法一致，所以是“对”。', '和題目的說法一致，所以是「對」。') : L('和题目的说法不一样，所以是“错”。', '和題目的說法不一樣，所以是「錯」。'));
        else {
          ev = L('对错你判断对了，但理由不够。', '對錯你判斷對了，但理由不夠。');
          if (onlyHit(rs, q.only)) ev += L('只写 ', '只寫 ') + q2(rs) + L(' 太简单，评分标准规定不给分。', ' 太簡單，評分標準規定不給分。');
          else if (rs) { var mk = missingKeys(rs, q.accept, qd.accept); if (mk.length) ev += L('理由里缺少原文的关键词 ', '理由裡缺少原文的關鍵詞 ') + q2(mk.join('、')) + L('。', '。'); }
          else ev += L('没有写理由。', '沒有寫理由。');
          ev += L('要抄原文中能证明对错的这一句：', '要抄原文中能證明對錯的這一句：') + q2(qd.model) + L('。对错和理由都对才得分。', '。對錯和理由都對才得分。');
        }
        b += row(W, ev, 'ev');
        return cardH(n, cat, b);
      case 'short':
        mine = ANS['q' + n] || '';
        b += row(T, esc(qd.text) + (String(qd.text).length < 12 && headD ? '<div class="muted hd">' + esc(headD) + '</div>' : ''));
        b += row(Y, mine ? q2(mine) : NA, 'you');
        b += row(R, '<b>' + esc(qd.model) + '</b>', 'right');
        if (!mine) ev = L('这题没有作答。', '這題沒有作答。');
        else if (onlyHit(mine, q.only)) ev = L('评分标准规定：只写 ', '評分標準規定：只寫 ') + q2(mine) + L(' 不给分，答案要写完整。', ' 不給分，答案要寫完整。');
        else if (q.reject && hasAny(mine, q.reject)) ev = L('你的答案里有 ', '你的答案裡有 ') + q2(q.reject.filter(function (w) { return norm(mine).indexOf(norm(w)) >= 0; }).join('、')) + L('，评分标准规定这样写不给分。', '，評分標準規定這樣寫不給分。');
        else { var mk2 = missingKeys(mine, q.accept, qd.accept); ev = mk2.length ? L('你的答案缺少关键内容 ', '你的答案缺少關鍵內容 ') + q2(mk2.join('、')) + L('。', '。') : L('你的答案和参考答案的意思不一样。', '你的答案和參考答案的意思不一樣。'); }
        var e2 = mine ? evidence(ti, q.model, q.text) : evidence(ti, q.model, q.text);
        if (e2) ev += L('原文依据：', '原文依據：') + q2(e2);
        b += row(W, ev, 'ev');
        return cardH(n, cat, b);
      case 'short2':
        var parts = 'abcd'.slice(0, q.k || 2).split(''), got = parts.filter(function (p) { return r.parts['q' + n + p]; }).length;
        b += row(T, esc(qd.text));
        b += row(Y, parts.map(function (p, i) { var v = ANS['q' + n + p]; return '(' + String.fromCharCode(97 + i) + ') ' + (v ? q2(v) + (r.parts['q' + n + p] ? ' ✓' : ' ✗') : NA); }).join('　'), 'you');
        b += row(R, '<b>' + esc(qd.model) + '</b>', 'right');
        ev = L('要写出 ', '要寫出 ') + parts.length + L(' 点，你答对了 ', ' 點，你答對了 ') + got + L(' 点。', ' 點。');
        var e3 = evidence(ti, q.model, q.text); if (e3) ev += L('原文依据：', '原文依據：') + q2(e3);
        b += row(W, ev, 'ev');
        return cardH(n, cat, b);
      case 'mc':
        mine = ANS['q' + n] || '';
        var oi = q.ans.charCodeAt(0) - 65, opR = (qd.opts || [])[oi] || '', opRs = (q.opts || [])[oi] || '';
        b += row(T, esc(qd.text) + optList(qd.opts, mine, q.ans));
        b += row(Y, mine ? mine + '（' + esc((qd.opts || [])[mine.charCodeAt(0) - 65] || '') + '）' : NA, 'you');
        b += row(R, '<b>' + q.ans + '（' + esc(opR) + '）</b>', 'right');
        ev = evidence(ti, opRs, q.text);
        b += row(W, ev ? L('原文：', '原文：') + q2(ev) + L('，所以答案是 ', '，所以答案是 ') + q.ans + L('。', '。') : L('正确答案 ', '正確答案 ') + q.ans + L(' 和原文的意思一致，其他选项和原文不符；回到原文找到和题目有关的句子再比较。', ' 和原文的意思一致，其他選項和原文不符；回到原文找到和題目有關的句子再比較。'), 'ev');
        return cardH(n, cat, b);
      case 'multi':
        var sel = ANS['q' + n] || [];
        b += row(T, esc(qd.stem || qd.text || headD) + L('（选 ', '（選 ') + q.pick + L(' 个）', ' 個）') + optList(qd.opts, sel, q.ans));
        b += row(Y, sel.length ? sel.join('、') : NA, 'you');
        b += row(R, '<b>' + q.ans.join('、') + '</b>', 'right');
        var wrongP = sel.filter(function (l) { return q.ans.indexOf(l) < 0; }), miss = q.ans.filter(function (l) { return sel.indexOf(l) < 0; });
        ev = '';
        wrongP.forEach(function (l) { ev += '<div>✗ ' + l + '（' + esc(qd.opts[l.charCodeAt(0) - 65]) + '）' + L('：原文没有这样说，或和原文意思不符。', '：原文沒有這樣說，或和原文意思不符。') + '</div>'; });
        miss.forEach(function (l) { var oi2 = l.charCodeAt(0) - 65, e4 = evidence(ti, q.opts[oi2], ''); ev += '<div>✓ ' + l + '（' + esc(qd.opts[oi2]) + '）' + (e4 ? L('：原文 ', '：原文 ') + q2(e4) : L('：是正确的说法。', '：是正確的說法。')) + '</div>'; });
        b += row(W, ev, 'ev');
        return cardH(n, cat, b);
      case 'match': case 'bank':
        var bad = q.n.filter(function (x) { return !r.parts['q' + x]; });
        return bad.map(function (x) {
          var i = q.n.indexOf(x), my = ANS['q' + x] || '', right = q.ans[i], bb = '', e;
          if (q.type === 'bank') {
            var sen = blankSentence(ti, x);
            bb += row(T, sen ? esc(sen.replace('[' + x + ']', '____')).replace(/\[(例|\d+)\]/g, '____') : esc(headD));
            bb += row(Y, my ? q2(my) : NA, 'you');
            bb += row(R, '<b>' + esc(right) + '</b>', 'right');
            e = sen ? L('填进去是：', '填進去是：') + esc(unmark(sen.replace('[' + x + ']', '【' + right + '】'))) + L('（看空格前后的意思和搭配）', '（看空格前後的意思和搭配）') : '';
            bb += row(W, e || L('看空格前后的搭配和词性，把整句读通再选。', '看空格前後的搭配和詞性，把整句讀通再選。'), 'ev');
          } else {
            var item = qd.items ? qd.items[i] : '', optD = function (l) { return l ? l + '（' + esc((qd.opts || [])[l.charCodeAt(0) - 65] || '') + '）' : NA; };
            bb += row(T, esc(item) + (headD ? '<div class="muted hd">' + esc(headD) + '</div>' : ''));
            bb += row(Y, optD(my), 'you');
            bb += row(R, '<b>' + optD(right) + '</b>', 'right');
            var pp = paraOf(ti, (q.items || [])[i]);
            if (pp) e = L('这一段说的是：', '這一段說的是：') + q2(pp);
            else { var e5 = evidence(ti, (q.opts || [])[right.charCodeAt(0) - 65] || '', (q.items || [])[i] || ''); e = e5 ? L('原文：', '原文：') + q2(e5) : ''; }
            bb += row(W, e || L('把选项放回句子里读一遍，看意思和语法是否连得上。', '把選項放回句子裡讀一遍，看意思和語法是否連得上。'), 'ev');
          }
          return cardH(x, cat, bb);
        }).join('');
    }
    return '';
  }
  function countUnanswered() {
    var n = 0;
    PS.texts.forEach(function (t, ti) { if (ONLY !== null && ti !== ONLY) return; t.questions.forEach(function (q) {
      var ks = [];
      if (q.type === 'head' || q.type === 'write') return;
      if (q.type === 'match' || q.type === 'bank') ks = q.n.map(function (x) { return 'q' + x; });
      else if (q.type === 'short2') ks = 'abcd'.slice(0, q.k || 2).split('').map(function (p) { return 'q' + q.n + p; });
      else if (q.type === 'tf') ks = ['q' + q.n + 'tf', 'q' + q.n + 'r'];
      else ks = ['q' + q.n];
      ks.forEach(function (k) { var v = ANS[k]; if (!v || (Array.isArray(v) && !v.length)) n++; });
    }); });
    return n;
  }

  function render() {
    P = PAPERS[PID][SCRIPT];
    MYV = getVocab().filter(function (v) { return v.pid === PID; }).map(function (v) { return v.w; });
    document.documentElement.lang = SCRIPT === 't' ? 'zh-Hant' : 'zh-Hans';
    document.title = P.title;
    document.getElementById('top').innerHTML = navBtns(false) + '<h1><a href="index.html">' + ui('site') + '</a> · ' + esc(P.title) + (ONLY !== null ? ' · ' + L('文章', '文章') + NUM[ONLY] : '') + '</h1>' + fontCtl() + vocabLink() + scriptSwitch(render);
    var h = '<div class="tabs">';
    P.texts.forEach(function (t, i) {
      if (ONLY !== null && i !== ONLY) return;
      var s = RESULT && RESULT.texts[i] && RESULT.texts[i].max ? '<span class="sc">' + RESULT.texts[i].got + '/' + RESULT.texts[i].max + '</span>' : '';
      h += '<button data-tab="' + i + '" class="' + (TAB == i ? 'on' : '') + '">' + L('文章', '文章') + NUM[i] + s + '</button>';
    });
    h += '<button data-tab="v" class="' + (TAB === 'v' ? 'on' : '') + '">' + L('文章', '文章') + NUM[ONLY !== null ? ONLY : CUR] + L('重点词语', '重點詞語') + '</button>';
    h += '<button data-tab="s" class="' + (TAB === 's' ? 'on' : '') + '">' + L('成绩', '成績') + (RESULT ? '<span class="sc">' + RESULT.scaled + '/40' + '</span>' : '') + '</button><button class="btn ghost restart" data-reset="1">↺ ' + L('清空答案，重新做', '清空答案，重新做') + enB('Clear answers &amp; restart') + '</button></div>';
    if (TAB === 'v') h += vocabPanel();
    else if (TAB === 's') h += scorePanel();
    else {
      var ti = +TAB, t = P.texts[ti], ts = PS.texts[ti]; CUR = ti;
      h += '<div class="cols">' + passage(t) + '<div class="qs"><div class="muted">' +
        L('文章', '文章') + NUM[ti] + ' · ' + esc(themeName(ts.theme[0])) + ' · ' + esc(themeName(ts.theme[0], ts.theme[1])) + ' · ' + (ts.writing ? L('写作（老师批改）', '寫作（老師批改）') : ts.marks + L(' 分', ' 分')) + '</div>';
      t.questions.forEach(function (q, qi) { h += question(q, ts.questions[qi], ti + '.' + qi) + (q.flag ? '<div class="flag">⚠ ' + esc(q.flag) + '</div>' : ''); });
      var nav = '';
      if (ONLY === null && ti > 0) nav += '<button class="btn ghost" data-tab="' + (ti - 1) + '">← ' + L('上一篇', '上一篇') + '</button>';
      if (ONLY === null && ti < P.texts.length - 1) nav += '<button class="btn ghost" data-tab="' + (ti + 1) + '">' + L('下一篇', '下一篇') + ' →</button>';
      h += '<div class="bar">' + nav + '</div></div></div>';
    }
    // submit bar
    h += '<div class="bar">';
    if (!DONE) h += '<input type="text" class="name" id="name" placeholder="' + L('姓名', '姓名') + ' / Name" value="' + esc(store.get(KEY_N, '')) + '"><button class="btn" id="submit">' + L('提交答案', '提交答案') + enB('Submit') + '</button><span class="muted" id="left"></span>';
    else h += '<button class="btn ghost" id="print">' + L('打印成绩', '列印成績') + enB('Print') + '</button><button class="btn ghost" id="reset">' + L('清空，重新做', '清空，重新做') + enB('Reset') + '</button>';
    h += '</div>';
    var oq = document.querySelector('.cols .qs'), op = document.querySelector('.cols .passage');
    var keep = LASTTAB === TAB ? { q: oq ? oq.scrollTop : 0, p: op ? op.scrollTop : 0 } : null;
    LASTTAB = TAB;
    document.getElementById('main').innerHTML = h;
    bind();
    updateLeft();
    fitLines();
    sizeCols();
    if (keep) {
      var nq = document.querySelector('.cols .qs'), np = document.querySelector('.cols .passage');
      if (nq) nq.scrollTop = keep.q; if (np) np.scrollTop = keep.p;
    }
  }
  var LASTTAB = null;
  // Wide screens: passage and questions each scroll on their own (whichever the mouse is over).
  function sizeCols() {
    var c = document.querySelector('.cols');
    if (!c) return;
    if (window.innerWidth <= 860) { c.style.height = ''; c.classList.remove('split'); return; }
    var bar = document.querySelector('#main > .bar');
    var top = c.getBoundingClientRect().top + window.scrollY;
    var h = window.innerHeight - top - (bar ? bar.offsetHeight + 40 : 20);
    c.style.height = Math.max(320, h) + 'px'; c.classList.add('split');
  }
  // ---- send the result to the teacher's Google Sheet (Apps Script web app in REPORT_URL)
  var SENT = null; // null = not sent this time, 'ok', 'fail'
  function plain(html) { var d = document.createElement('div'); d.innerHTML = html; return d.textContent.replace(/\s+/g, ' ').trim(); }
  function sendReport(name) {
    if (!window.REPORT_URL || !RESULT) return;
    var wrong = [];
    PS.texts.forEach(function (t, ti) {
      if (ONLY !== null && ti !== ONLY) return;
      var head = '';
      t.questions.forEach(function (q, qi) {
        if (q.type === 'head') { head = q.text; return; }
        if (q.type === 'write') return;
        var r = RESULT.q[ti + '.' + qi];
        if (r.got >= r.max) return;
        var ns = Array.isArray(q.n) ? q.n : [q.n], mine = [];
        ns.forEach(function (n) {
          Object.keys(ANS).forEach(function (k) {
            if (new RegExp('^q' + n + '(\\D|$)').test(k) && ANS[k] && String(ANS[k]).length) mine.push((ns.length > 1 ? n + ':' : '') + (Array.isArray(ANS[k]) ? ANS[k].join('') : ANS[k]));
          });
        });
        wrong.push({ text: ti + 1, n: Array.isArray(q.n) ? q.n.filter(function (x) { return !r.parts['q' + x]; }).join('、') : String(q.n),
          skill: L(CATS[catOf(q, head)][0], CATS[catOf(q, head)][1]), got: r.got, max: r.max,
          answer: mine.join(' / '), note: plain(reason(q, P.texts[ti].questions[qi], r, ti, '', catOf(q, head))) });
      });
    });
    var per = [];
    P.texts.forEach(function (t, i) { var x = RESULT.texts[i]; if (x && x.max) per.push(NUM[i] + ' ' + t.title + '：' + x.got + '/' + x.max); });
    var payload = { name: name, paper: 'BSL ' + P.title, id: PID, level: 'SL', mode: 'BSL ' + (ONLY !== null ? L('单篇：文章', '單篇：文章') + NUM[ONLY] : L('整份试卷', '整份試卷')),
      got: RESULT.got, max: RESULT.max, score40: RESULT.scaled, texts: per.join('；'), wrong: wrong, version: window.MODE || '' };
    fetch(window.REPORT_URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload) })
      .then(function () { SENT = 'ok'; }, function () { SENT = 'fail'; })
      .then(function () { var el = document.getElementById('sent'); if (el) el.outerHTML = sentNote(); });
  }
  function sentNote() {
    if (!window.REPORT_URL || !SENT) return window.REPORT_URL && DONE ? '<div id="sent" class="muted">' + L('正在把成绩传给老师……', '正在把成績傳給老師……') + enT('Sending your score to your teacher…') + '</div>' : '<div id="sent"></div>';
    return SENT === 'ok' ? '<div id="sent" class="sent ok">✓ ' + L('成绩已传给老师。', '成績已傳給老師。') + enT('Your score has been sent to your teacher.') + '</div>'
      : '<div id="sent" class="sent bad">' + L('成绩没有传送成功，请检查网络后按“重新传送”，或截图给老师。', '成績沒有傳送成功，請檢查網路後按「重新傳送」，或截圖給老師。') + enT('Your score could not be sent. Check the connection and press “Resend”, or show your teacher a screenshot.') + ' <button class="btn ghost" id="resend">' + L('重新传送', '重新傳送') + enB('Resend') + '</button></div>';
  }
  // Keep each source line of a numbered passage on one line, like the printed paper:
  // shrink the passage font just enough for the longest line to fit.
  function fitLines() {
    document.querySelectorAll('.lines').forEach(function (box) {
      box.style.setProperty('--fit', 1);
      var need = 1;
      box.querySelectorAll('.tx').forEach(function (tx) {
        if (tx.scrollWidth > tx.clientWidth + 1) need = Math.min(need, tx.clientWidth / tx.scrollWidth);
      });
      if (need < 1) box.style.setProperty('--fit', Math.max(0.6, Math.floor(need * 100) / 100));
    });
  }
  window.fitLines = fitLines;
  var fitT; window.addEventListener('resize', function () { clearTimeout(fitT); fitT = setTimeout(function () { fitLines(); sizeCols(); }, 150); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { fitLines(); });

  // ------------------------------------------------------------ 划词加入词汇表
  var addBtn = document.createElement('button');
  addBtn.id = 'addv'; document.body.appendChild(addBtn);
  var pending = null;
  function onSel() {
    var sel = window.getSelection(), txt = sel ? sel.toString().replace(/\s+/g, '') : '';
    var pass = document.querySelector('.passage');
    if (!txt || !pass || !sel.rangeCount || !pass.contains(sel.anchorNode) || Array.from(txt).length > 16 || !/[一-鿿]/.test(txt)) { addBtn.style.display = 'none'; pending = null; return; }
    var rect = sel.getRangeAt(0).getBoundingClientRect();
    pending = { w: toSimp(txt), shown: txt, ti: +TAB };
    addBtn.textContent = '＋ ' + L('加入词汇表', '加入詞彙表') + ' · Add';
    addBtn.style.left = (window.scrollX + rect.left) + 'px';
    addBtn.style.top = (window.scrollY + rect.bottom + 6) + 'px';
    addBtn.style.display = 'block';
  }
  document.addEventListener('mouseup', function (e) { if (e.target !== addBtn) setTimeout(onSel, 10); });
  document.addEventListener('touchend', function (e) { if (e.target !== addBtn) setTimeout(onSel, 300); });
  addBtn.addEventListener('mousedown', function (e) { e.preventDefault(); });
  addBtn.onclick = function () {
    if (!pending) return;
    addVocab(PID, pending.ti, pending.w);
    addBtn.style.display = 'none'; pending = null;
    window.getSelection().removeAllRanges();
    render();
  };
  function go(tab) { TAB = String(tab); var u = new URL(location.href); u.searchParams.set('t', TAB); history.replaceState(null, '', u); render(); window.scrollTo(0, 0); }
  function updateLeft() {
    var el = document.getElementById('left');
    if (el) { var n = countUnanswered(); el.textContent = n ? L('还有 ', '還有 ') + n + L(' 个空没有作答', ' 個空沒有作答') : L('全部作答完毕', '全部作答完畢'); }
  }
  var lastBank = null;
  function bind() {
    var main = document.getElementById('main');
    main.querySelectorAll('[data-tab]').forEach(function (b) { b.onclick = function () { go(b.dataset.tab); }; });
    main.querySelectorAll('[data-addk]').forEach(function (b) {
      b.onclick = function () { var ti = ONLY !== null ? ONLY : CUR, rows = (PS.texts[ti].vocab || []).concat(PS.texts[ti].idioms || []); addVocab(PID, ti, rows[+b.dataset.addk][0]); render(); };
    });
    var aa = document.getElementById('addall');
    if (aa) aa.onclick = function () { var ti = +aa.dataset.ti; (PS.texts[ti].vocab || []).concat(PS.texts[ti].idioms || []).forEach(function (r) { addVocab(PID, ti, r[0]); }); render(); };
    main.querySelectorAll('input[type=text][data-k], select[data-k]').forEach(function (el) {
      el.addEventListener('input', function () { ANS[el.dataset.k] = el.value; save(); syncBlank(el.dataset.k); updateLeft(); });
      el.addEventListener('change', function () { ANS[el.dataset.k] = el.value; save(); syncBlank(el.dataset.k); updateLeft(); });
      if (el.dataset.bank) el.addEventListener('focus', function () { lastBank = el; });
    });
    main.querySelectorAll('textarea[data-k]').forEach(function (el) {
      el.addEventListener('input', function () { ANS[el.dataset.k] = el.value; save(); var c = el.parentNode.querySelector('.wc span'); if (c) c.textContent = Array.from(el.value.replace(/\s/g, '')).length; });
    });
    main.querySelectorAll('input[type=radio][data-k]').forEach(function (el) {
      el.onchange = function () { ANS[el.dataset.k] = el.value; save(); updateLeft(); };
    });
    main.querySelectorAll('.opts[data-pick]').forEach(function (box) {
      var pick = +box.dataset.pick, k = 'q' + box.dataset.q;
      function upd() {
        var sel = [].slice.call(box.querySelectorAll('input[data-multi]:checked')).map(function (x) { return x.value; });
        ANS[k] = sel; save(); updateLeft();
        if (!DONE) box.querySelectorAll('input[data-multi]').forEach(function (x) { x.disabled = !x.checked && sel.length >= pick; });
      }
      box.querySelectorAll('input[data-multi]').forEach(function (x) { x.onchange = upd; });
      if (!DONE) upd();
    });
    main.querySelectorAll('.chip[data-chip]').forEach(function (c) {
      c.onclick = function () {
        var box = c.closest('.q'), ins = [].slice.call(box.querySelectorAll('input[data-bank]'));
        var target = (lastBank && ins.indexOf(lastBank) >= 0 && !lastBank.value) ? lastBank : ins.filter(function (x) { return !x.value; })[0] || lastBank;
        if (!target) return;
        target.value = c.dataset.chip; ANS[target.dataset.k] = target.value; save(); syncBlank(target.dataset.k); updateLeft();
        var next = ins.filter(function (x) { return !x.value; })[0]; if (next) { lastBank = next; }
      };
    });
    var sb = document.getElementById('submit');
    if (sb) sb.onclick = function () {
      var nm = document.getElementById('name').value.trim(); store.set(KEY_N, nm);
      var n = countUnanswered();
      if (n && !window.confirm(L('还有 ' + n + ' 个空没有作答，确定要提交吗？', '還有 ' + n + ' 個空沒有作答，確定要提交嗎？'))) return;
      if (window.REPORT_URL && !nm) { window.alert(L('请先填写姓名，成绩会传给老师。', '請先填寫姓名，成績會傳給老師。') + '\nPlease type your name first; your score will be sent to your teacher.'); document.getElementById('name').focus(); return; }
      DONE = true; store.set(KEY_D, true); RESULT = grade(); SENT = null; go('s');
      sendReport(nm);
    };
    if (!window._resendBound) window._resendBound = true, document.addEventListener('click', function (e) { if (e.target && e.target.id === 'resend') { SENT = null; sendReport(store.get(KEY_N, '')); } });
    var nm = document.getElementById('name'); if (nm) nm.oninput = function () { store.set(KEY_N, nm.value.trim()); };
    document.querySelectorAll('#reset, [data-reset]').forEach(function (rs) { rs.onclick = function () {
      if (!window.confirm(L('确定要清空已经完成的答案，重新做吗？', '確定要清空已經完成的答案，重新做嗎？') + '\nClear all your answers and start again?')) return;
      ANS = {}; save(); DONE = false; store.set(KEY_D, false); RESULT = null; SENT = null; go(ONLY !== null ? ONLY : 0);
    }; });
    var pr = document.getElementById('print'); if (pr) pr.onclick = function () { window.print(); };
  }
  function syncBlank(k) {
    var n = k.slice(1);
    document.querySelectorAll('[data-blank="' + n + '"]').forEach(function (b) {
      var v = ANS[k]; b.textContent = '[ – ' + (v || n) + ' – ]'; b.classList.toggle('filled', !!v);
    });
  }
})();
