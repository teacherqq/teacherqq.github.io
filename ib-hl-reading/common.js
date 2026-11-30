// ---- class password (online student copy only): hide the page until the
// right password is typed once in this browser. Not real security: it keeps
// casual visitors out.
(function () {
  if (!window.GATE || location.protocol !== 'https:' || !window.crypto || !crypto.subtle) return;
  try { localStorage.removeItem('ibhl.gate'); if (sessionStorage.getItem('ibhl.gate') === window.GATE) return; } catch (e) {}
  var st = document.createElement('style');
  st.id = 'gate-hide'; st.textContent = 'body>*:not(#gate){display:none!important}';
  document.head.appendChild(st);
  function show() {
    var g = document.createElement('div'); g.id = 'gate';
    g.innerHTML = '<form><h2>IB 中文 B HL 閱讀練習</h2><p>請輸入老師給的班級密碼<br><span style="font-size:14px;color:#777">Please enter the class password from your teacher.</span></p>' +
      '<input type="password" id="gpw" autocomplete="current-password" autofocus> <button type="submit">進入 Enter</button><p id="gmsg" style="color:#b03a2e;min-height:1.4em"></p>' +
      '<p style="font-size:12px;color:#888;line-height:1.6">試題及文章版權歸國際文憑組織（IBO）所有，僅供本校學生內部學習使用，不作傳播或商業用途。<br>All examination materials © International Baccalaureate Organization. For internal study use by our students only.</p></form>';
    document.body.appendChild(g);
    g.querySelector('form').onsubmit = function (e) {
      e.preventDefault();
      var v = document.getElementById('gpw').value.trim().toLowerCase();
      crypto.subtle.digest('SHA-256', new TextEncoder().encode('ibhl-gate:' + v)).then(function (buf) {
        var hex = Array.from(new Uint8Array(buf)).map(function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
        if (hex === window.GATE) { try { sessionStorage.setItem('ibhl.gate', hex); } catch (e) {} g.remove(); st.remove(); }
        else document.getElementById('gmsg').textContent = '密碼不對，請再試一次。Wrong password, please try again.';
      });
    };
  }
  if (document.body) show(); else document.addEventListener('DOMContentLoaded', show);
})();
// Shared helpers: script (简/繁) preference, theme list, normalisation.
var store = {
  get: function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
var SCRIPT = store.get('ibhl.script', 's');
function setScript(s) { SCRIPT = s; store.set('ibhl.script', s); }

// IB DP Language B: five themes and recommended topics
// Teacher's theme table: [simp, trad, examples simp, examples trad, extra?]  extra = 其他话题
var THEMES = [
  { s: '身份认同', t: '身份認同', en: 'Identities', subs: [
    ['健康与幸福', '健康與幸福', '健康', '健康'], ['语言和身份认同', '語言和身份認同', '学汉语', '學漢語'], ['信念和价值观', '信念和價值觀', '价值观', '價值觀'],
    ['生活方式', '生活方式', '', '', 1]] },
  { s: '体验', t: '體驗', en: 'Experiences', subs: [
    ['假日与旅行', '假日與旅行', '中式体验（外国人）、去中国旅行', '中式體驗（外國人）、去中國旅行'], ['休闲活动', '休閒活動', '中式休闲活动体验（外国人）', '中式休閒活動體驗（外國人）'], ['习俗与传统', '習俗與傳統', '传统节日', '傳統節日'],
    ['生活故事', '生活故事', '', '', 1], ['移民', '移民', '', '', 1]] },
  { s: '人类发明创造', t: '人類發明創造', en: 'Human ingenuity', subs: [
    ['科学与技术', '科學與技術', '网购、移动支付、电子产品、机器人', '網購、移動支付、電子產品、機器人'], ['交流与媒体', '交流與媒體', '社交媒体', '社交媒體'],
    ['艺术与娱乐', '藝術與娛樂', '', '', 1]] },
  { s: '社会组织', t: '社會組織', en: 'Social organization', subs: [
    ['教育', '教育', '考试、中西教育', '考試、中西教育'], ['社会参与', '社會參與', '做义工', '做義工'], ['社会关系', '社會關係', '家庭亲子关系、朋友同学关系', '家庭親子關係、朋友同學關係'],
    ['职场', '職場', '', '', 1], ['社区与法律', '社區與法律', '', '', 1]] },
  { s: '共享地球', t: '共享地球', en: 'Sharing the planet', subs: [
    ['环境', '環境', '', ''], ['全球化', '全球化', '', ''],
    ['城乡环境', '城鄉環境', '', '', 1], ['平等与人权', '平等與人權', '', '', 1]] }
];
function themeName(main, sub) {
  for (var i = 0; i < THEMES.length; i++) {
    var th = THEMES[i];
    if (th.s !== main) continue;
    if (!sub) return SCRIPT === 't' ? th.t : th.s;
    for (var j = 0; j < th.subs.length; j++) if (th.subs[j][0] === sub) return SCRIPT === 't' ? th.subs[j][1] : sub;
  }
  return sub || main;
}
var UI = {
  s: { site: 'IB 中文 B HL 阅读练习', byYear: '按年份', byTheme: '按主题', may: '5月', nov: '11月' },
  t: { site: 'IB 中文 B HL 閱讀練習', byYear: '按年份', byTheme: '按主題', may: '5月', nov: '11月' }
};
var TEACHER = window.MODE !== 'student';
function ui(k) {
  if (k === 'site') return UI[SCRIPT].site + (TEACHER ? (SCRIPT === 't' ? '（教師版）' : '（教师版）') : '');
  if (k === 'byYear' && !TEACHER) return SCRIPT === 't' ? '按練習' : '按练习';
  return UI[SCRIPT][k];
}
function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

var _t2s = null;
function toSimp(str) {
  if (!_t2s) { _t2s = {}; if (window.T2S) { var ks = Array.from(T2S), vs = Array.from(T2S_V); for (var i = 0; i < ks.length; i++) _t2s[ks[i]] = vs[i]; } }
  var out = '';
  for (var ch of str) out += _t2s[ch] || ch;
  return out;
}
function norm(str) {
  str = toSimp(String(str || ''));
  str = str.replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); });
  return str.replace(/[\s　，。、；：？！“”‘’「」『』（）()《》〈〉…—\-–,.;:?!"'／/·]/g, '').toLowerCase();
}
function scriptSwitch(onChange) {
  setTimeout(drawCopy);
  var html = '<div class="seg" role="group" aria-label="简繁">' +
    '<button data-s="s" class="' + (SCRIPT === 's' ? 'on' : '') + '">简体</button>' +
    '<button data-s="t" class="' + (SCRIPT === 't' ? 'on' : '') + '">繁體</button></div>';
  setTimeout(function () {
    document.querySelectorAll('.seg button[data-s]').forEach(function (b) {
      b.onclick = function () { setScript(b.dataset.s); onChange(); };
    });
  });
  return html;
}

// ---- font size (passage / questions), stored per viewer
var FS = store.get('ibhl.fs', { p: 1, q: 1 });
function applyFont() {
  document.documentElement.style.setProperty('--fs-p', FS.p);
  document.documentElement.style.setProperty('--fs-q', FS.q);
  if (window.fitLines) setTimeout(window.fitLines, 0);
}
function fontCtl() {
  var T = SCRIPT === 't';
  var html = '<div class="fsz"><span>' + (T ? '文章字號' : '文章字号') + '</span><button data-fs="p-">A−</button><button data-fs="p+">A+</button>' +
    '<span>' + (T ? '題目字號' : '题目字号') + '</span><button data-fs="q-">A−</button><button data-fs="q+">A+</button></div>';
  setTimeout(function () {
    document.querySelectorAll('[data-fs]').forEach(function (b) {
      b.onclick = function () {
        var k = b.dataset.fs[0], d = b.dataset.fs[1] === '+' ? 0.1 : -0.1;
        FS[k] = Math.max(0.7, Math.min(1.8, Math.round((FS[k] + d) * 10) / 10));
        store.set('ibhl.fs', FS); applyFont();
      };
    });
  });
  return html;
}
applyFont();

// ---- student's own vocabulary list (this browser only)
function getVocab() { return store.get('ibhl.myvocab', []); }
function setVocab(v) { store.set('ibhl.myvocab', v); }
function vocabLink() { return '<a class="vlink" href="vocab.html">' + (SCRIPT === 't' ? '我的詞彙表' : '我的词汇表') + enB('My Vocabulary') + '</a>'; }
// Back / home buttons for the header (vocab page and paper page).
function navBtns(withBack) {
  var t = SCRIPT === 't';
  return '<div class="nav">' +
    (withBack ? '<a class="btn ghost navbtn" href="index.html" onclick="if(history.length>1){history.back();return false;}">← ' + (t ? '返回' : '返回') + enB('Back') + '</a>' : '') +
    '<a class="btn ghost navbtn" href="index.html">' + (t ? '首頁' : '首页') + enB('Home') + '</a></div>';
}

// ---- English line under an explanation / short English on a button
function enT(s) { return '<span class="ent">' + s + '</span>'; }
function enB(s) { return '<span class="enb">' + s + '</span>'; }

// ---- vocabulary helpers shared by paper.html and vocab.html
function loadScript(src) {
  return new Promise(function (res) { var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = res; document.head.appendChild(s); });
}
function textOf(t) { return t.paras.map(function (p) { return p.lines.join(''); }).join(''); }
function stripW(w) { return String(w).replace(/（.*?）|\(.*?\)/g, ''); }
function sentsOf(t) {
  var out = [];
  t.paras.forEach(function (p) {
    var s = p.lines.join('').replace(/\[(例|\d+)\]/g, '____');
    (s.match(/[^。！？；!?]*[。！？；!?」”"』’]*/g) || []).forEach(function (x) { if (x.trim()) out.push(x.trim()); });
  });
  return out;
}
// key-vocab row of this article that is the same word, as [rowS, rowT]
function keyRow(pid, ti, w) {
  var s = PAPERS[pid].s.texts[ti], t = PAPERS[pid].t.texts[ti];
  var rs = (s.vocab || []).concat(s.idioms || []), rt = (t.vocab || []).concat(t.idioms || []);
  var k = norm(stripW(w));
  for (var i = 0; i < rs.length; i++) if (norm(stripW(rs[i][0])) === k) return [rs[i], rt[i]];
  return null;
}
function exampleOf(pid, ti, w) {
  var parts = stripW(w).split(/……|…|，|、/).filter(Boolean).map(toSimp);
  if (!parts.length) return '';
  var ss = sentsOf(PAPERS[pid].s.texts[ti]), st = sentsOf(PAPERS[pid].t.texts[ti]);
  for (var i = 0; i < ss.length; i++) {
    var s = ss[i];
    if (!parts.every(function (x) { return s.indexOf(x) >= 0; })) continue;
    var out = SCRIPT === 't' && st.length === ss.length ? st[i] : s, ch = Array.from(out);
    if (ch.length > 60) {
      var at = Array.from(s.slice(0, s.indexOf(parts[0]))).length, a = Math.max(0, at - 25), b = Math.min(ch.length, at + Array.from(parts[0]).length + 30);
      out = (a > 0 ? '……' : '') + ch.slice(a, b).join('') + (b < ch.length ? '……' : '');
    }
    return out;
  }
  return '';
}
// pinyin + English for any word in the article, from the per-article lexicon
function lexOf(pid, ti, w) {
  var lx = window.LEX && LEX[pid] && LEX[pid][ti], r = { py: '', en: '' };
  if (!lx) return r;
  var ws = toSimp(stripW(w)).replace(/[……，、\s]/g, ''), txt = Array.from(toSimp(textOf(PAPERS[pid].s.texts[ti]))), wa = Array.from(ws);
  var py = lx.py.split('|');
  for (var i = 0; i + wa.length <= txt.length; i++) {
    if (txt.slice(i, i + wa.length).join('') === ws) { r.py = py.slice(i, i + wa.length).filter(Boolean).join(''); break; }
  }
  if (lx.d[ws]) { r.en = lx.d[ws]; return r; }
  // not one dictionary word: split into the longest dictionary words
  var bits = [], j = 0;
  while (j < wa.length) {
    var L = Math.min(8, wa.length - j);
    while (L > 1 && !lx.d[wa.slice(j, j + L).join('')]) L--;
    var piece = wa.slice(j, j + L).join('');
    if (lx.d[piece] && /[一-鿿]/.test(piece) && !/^[的了着过地得之也]$/.test(piece)) bits.push(piece + ' ' + lx.d[piece].split(';')[0]);
    j += L;
  }
  r.en = bits.join(' + ');
  return r;
}
// everything shown for one entry of "my vocab": {w, py, zh, en, ex}
function vocabInfo(x) {
  var T = SCRIPT === 't', w = T ? (x.wt || x.w) : (x.ws || x.w);
  if (!window.PAPERS || !PAPERS[x.pid]) return { w: w, py: x.py || '', zh: x.mean || '', en: '', ex: '' };
  var k = keyRow(x.pid, x.ti, x.w), lx = lexOf(x.pid, x.ti, x.w);
  if (k) {
    var r = T ? k[1] : k[0];
    return { w: w, py: k[0][1] || lx.py, zh: r[3] && r[3] === r[2] ? '' : r[2], en: r[3] || lx.en, ex: r[4] || exampleOf(x.pid, x.ti, x.w), key: 1 };
  }
  return { w: w, py: lx.py, zh: '', en: lx.en, ex: exampleOf(x.pid, x.ti, x.w) };
}
function exHtml(ex, w) {
  if (!ex) return '';
  var e = esc(ex);
  stripW(w).split(/……|…|，|、/).filter(Boolean).forEach(function (x) { x = esc(x); e = e.split(x).join('<b>' + x + '</b>'); });
  return e;
}
// add one word of article ti to my vocab (w = simplified); returns true if added
function addVocab(pid, ti, w) {
  w = String(w).replace(/^[\s，。、；：？！“”‘’「」『』《》,.;:?!"'…—]+|[\s，。、；：？！“”‘’「」『』《》,.;:?!"'…—]+$/g, ''); if (!w) return false;
  var v = getVocab();
  if (v.some(function (x) { return x.pid === pid && norm(stripW(x.w)) === norm(stripW(w)); })) return false;
  var k = keyRow(pid, ti, w), wt = k ? k[1][0] : w, ws = k ? k[0][0] : w;
  if (!k) {   // take the exact characters from each script's text
    var sl = Array.from(toSimp(textOf(PAPERS[pid].s.texts[ti]))), tl = Array.from(textOf(PAPERS[pid].t.texts[ti])), so = Array.from(textOf(PAPERS[pid].s.texts[ti])), wa = Array.from(w);
    for (var i = 0; i + wa.length <= sl.length; i++) if (sl.slice(i, i + wa.length).join('') === w) { wt = tl.slice(i, i + wa.length).join(''); ws = so.slice(i, i + wa.length).join(''); break; }
  }
  v.push({ w: w, ws: ws, wt: wt, pid: pid, ti: ti, paper: PAPERS[pid].s.title, paperT: PAPERS[pid].t.title, title: PAPERS[pid].s.texts[ti].title, titleT: PAPERS[pid].t.texts[ti].title, at: Date.now() });
  setVocab(v);
  return true;
}
function inVocab(pid, w) { var k = norm(stripW(w)); return getVocab().some(function (x) { return x.pid === pid && norm(stripW(x.w)) === k; }); }

// ---- copyright notice at the bottom of every page
function copyNote() {
  var T = SCRIPT === 't';
  return (T ? '試題及文章版權歸國際文憑組織（International Baccalaureate Organization，IBO）所有。本網站由任課老師整理，僅供本校學生內部學習使用，不公開傳播，不作任何商業用途。請勿轉載、複製或分享網址給校外人士。如版權方認為有不妥，請聯絡任課老師，我們會立即刪除相關內容。'
            : '试题及文章版权归国际文凭组织（International Baccalaureate Organization，IBO）所有。本网站由任课老师整理，仅供本校学生内部学习使用，不公开传播，不作任何商业用途。请勿转载、复制或分享网址给校外人士。如版权方认为有不妥，请联系任课老师，我们会立即删除相关内容。') +
    enT('All examination questions and texts are © International Baccalaureate Organization (IBO). This site was compiled by the class teacher for the internal study use of our own students only. It is not publicly distributed and is not used for any commercial purpose. Please do not copy, republish or share the link outside the school. If you are the rights holder and have any concern, please contact the teacher and the material will be removed promptly.');
}
function drawCopy() {
  var f = document.getElementById('copy');
  if (!f) { f = document.createElement('footer'); f.id = 'copy'; f.className = 'copy'; document.body.appendChild(f); }
  f.innerHTML = copyNote();
}
// link back to the teacher's resource home page when the site is online
function hubLink() {
  if (!/github\.io$/.test(location.hostname)) return '';
  return '<a class="btn ghost navbtn" href="/">' + (SCRIPT === 't' ? '資源首頁' : '资源首页') + enB('Resources home') + '</a>';
}

// cache-busting suffix for files loaded by script (set per deploy in the html)
function V() { return window.VER ? '?v=' + window.VER : ''; }
