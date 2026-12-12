/* ============================================================
   تاب التقييم المحسوب — ملف مستقل بالكامل.
   لو اتمسح الملف + زر التاب، التطبيق يرجع زي ما هو (مفيش أي بيانات قديمة بتتغير).
   البيانات بتتخزن في مفتاح منفصل: twh_eval_v1
   ============================================================ */
(() => {
'use strict';
const LS2 = 'twh_eval_v1';
const CRIT = ['جودة الشغل','الإنتاجية','المعرفة الفنية','الالتزام والانضباط','السلامة والنظافة','الحفاظ على الخامات والمعدات','التعاون والسلوك','المبادرة والتطور'];
const ORDER = [3,0,2,4,5,6,7];              // ترتيب العرض (7 معايير — الإنتاجية اتشالت)
const NUM = ['1','2','3','4','5','6','7','8'];
const ROLES = ['رص','اسطوانات','كراتين','كروشيه'];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const MK = { ok:'✔', warn:'~', bad:'✖', none:'غير محسوب' };
const HINT = {
  3:'بيتحسب فيه: غياب · تأخير · خروج بدون إذن',
  0:'بيتحسب فيه: إعادة شغل · شكوى · إهمال في الشغل',
  2:'بيتحسب فيه: غلط في المقاسات · سؤال متكرر',
  4:'بيتحسب فيه: شغل بدون واقي · خطر · نظافة المكان',
  5:'بيتحسب فيه: إتلاف خامة أو أداة · عطل بسبب الإهمال',
  6:'بيتحسب فيه: عدم تنفيذ تعليمات · خلاف · تعطيل زميل',
  7:'بيتحسب فيه: موقف أو فكرة إيجابية (لصالح العامل)'
};
const DEFMAP = [
  { c:3, kw:['تأخير','خروج','بدون إذن','بدون استئذان'] },
  { c:0, kw:['إعادة شغل','صنفين','إهمال','جودة','شكوى'] },
  { c:2, kw:['مقاس','صنف','مش عارف'] },
  { c:4, kw:['سلامة','واقي','نضافة','خطر'] },
  { c:5, kw:['خام','أداة','عطل','تالف','ضايع'] },
  { c:6, kw:['تعليمات','خلاف','مشاجرة','سلوك','تعطيل'] }
];
const DEF = () => ({ on:true, roles:{}, incidents:[], map:DEFMAP.slice(), minDays:20, assign:{} });

function store() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(LS2)) || {}; } catch (e) { s = {}; }
  const d = DEF();
  for (const k in d) if (s[k] == null) s[k] = d[k];
  return s;
}
function put(s) { try { localStorage.setItem(LS2, JSON.stringify(s)); } catch (e) {} }

const D = () => (window.__TWH && window.__TWH.D) || null;
const serial = (y, m, d) => Math.round(Date.UTC(y, m - 1, d) / 86400000) + 25569;
const fmtD = s => { const t = new Date(Math.round((s - 25569) * 86400000)); return t.getUTCDate() + ' ' + ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'][t.getUTCMonth()]; };
const hit = (txt, kws) => kws.some(k => String(txt || '').includes(k));
const MN = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
function monthRange() {
  const d = D(); if (!d) return null;
  const m = String(d.month || '').match(/(\S+)\s+(\d{4})/); if (!m) return null;
  const i = MN.indexOf(m[1]); if (i < 0) return null;
  const y = +m[2];
  return { from: serial(y, i + 1, 1), to: serial(y, i + 2, 1), label: d.month };
}
function inMonth(s) { const r = monthRange(); return !r || (s >= r.from && s < r.to); }

/* ---------- محرك الحساب ---------- */
function marks(w) {
  const st = store(), role = st.roles[w.name] || '';
  const abs = (w.abs || []).filter(a => inMonth(a.s)), vio = (w.vio || []).filter(v => inMonth(v.s));
  const inc = st.incidents.filter(x => x.name === w.name && inMonth(x.s));
  const out = {};

  // 1) الالتزام والانضباط
  {
    const g = new Set(abs.filter(a => a.t === 'غياب').map(a => a.s)).size;
    const perm = abs.filter(a => a.t === 'إذن').length;
    const v3 = vio.filter(v => st.assign[vkey(w.name, v)] === 3);
    const late = v3.filter(v => /تأخير|خروج/.test(v.type || '')).length;
    const vAbs = v3.filter(v => /بدون إذن|بدون استئذان/.test(v.type || '')).length;
    let m = 'ok', why = 'مفيش غياب ولا تأخير';
    if (g >= 2 || late >= 4 || vAbs) { m = 'bad'; why = vAbs ? 'غياب بدون إذن' : (g >= 2 ? 'غياب ' + g + ' أيام' : 'تأخير ' + late + ' مرات'); }
    else if (g === 1 || late >= 1 || perm >= 2) { m = 'warn'; why = g === 1 ? 'غياب يوم' : (late ? 'تأخير ' + late : 'أذونات ' + perm); }
    out[3] = { m, why, data: presentDays(w) + ' حضور من ' + elapsedDays() + ' · ' + perm + ' أذونات · ' + late + ' تأخير' };
  }
  // 3..7 من المخالفات + الوقائع
  const rule = (ci, badAt) => {
    const list = [];
    vio.forEach(v => { const r = critOf(w.name, v); if (r && r.manual && r.c === ci) list.push({ s: v.s, t: v.type || 'مخالفة' }); });
    inc.filter(x => x.c === ci).forEach(x => list.push({ s: x.s, t: x.text, manual: true }));
    if (!list.length) {
      out[ci] = deptHas(ci) ? { m:'ok', why:'مفيش حالات', data:'0 مخالفة · 0 واقعة', ev:[] }
                            : { m:'none', why:'مفيش تسجيلات الشهر ده', data:'مفيش أي تسجيل في القسم كله', ev:[] };
      return;
    }
    const m = list.length >= badAt ? 'bad' : 'warn';
    out[ci] = { m, why: list.length === 1 ? 'حالة واحدة' : list.length + ' حالات', data: list.length + ' تسجيل', ev: list };
  };
  // حماية: لو مفيش أي تسجيل للقسم كله في المعيار ده الشهر ده، يبقى «غير محسوب» مش ✔
  const deptHas = ci => {
    const d = D();
    if (!d) return true;
    // دليل المعيار: تسجيل في الشهر المختار ومعيار متحدد يدويًا بس
    if (d.workers.some(x => (x.vio || []).some(v => inMonth(v.s) && st.assign[vkey(x.name, v)] === ci))) return true;
    if (st.incidents.some(i => i.c === ci && inMonth(i.s))) return true;
    // الالتزام ليه تسجيل مباشر: أي غياب/إذن/إجازة في الشهر المختار
    if (ci === 3) return elapsedDays() > 0;   // الحضور بيتحسب من تقويم الشهر نفسه
    return false;
  };
  rule(0, 3);
  rule(2, 3);
  rule(4, 3);
  rule(5, 2);
  rule(6, 2);
  // 8) المبادرة
  {
    const pos = inc.filter(x => x.c === 7 && x.pos), neg = inc.filter(x => x.c === 7 && !x.pos);
    if (!pos.length && !neg.length) out[7] = { m:'none', why:'مفيش دليل', data:'مفيش وقائع مسجلة' };
    else if (neg.length) out[7] = { m:'bad', why:'واقعة سلبية', data:neg.length + ' واقعة سلبية' };
    else out[7] = { m: pos.length >= 2 ? 'ok' : 'warn', why: pos.length >= 2 ? 'مبادرات متكررة' : 'موقف واحد', data: pos.length + ' واقعة' };
  }
  return out;
}
const vkey = (name, v) => name + '|' + v.s + '|' + (v.type || '');
function sugOf(v) {
  const t = (v.type || '') + ' ' + (v.detail || '');
  const m = DEFMAP.find(x => x.kw.some(k => t.includes(k)));
  return m ? m.c : null;
}
function critOf(name, v) {
  const st = store();
  const a = st.assign[vkey(name, v)];
  return a != null ? { c: a, manual: true } : (sugOf(v) != null ? { c: sugOf(v), manual: false } : null);
}

/* ---------- صورة العامل: نفس الحقل الموجود في بيانات التطبيق ---------- */
function avHTML(w) {
  return w.photo ? `<div class="av ph"><img src="${esc(w.photo)}" alt=""></div>`
                 : `<div class="av">${esc((w.name || '؟').slice(0, 2))}</div>`;
}

function monthDays() { const r = monthRange(); return r ? (r.to - r.from) : 30; }
/* الأيام اللي عدت فعلًا في الشهر المختار: الشهر الحالي بيقف عند النهارده */
function elapsedDays() {
  const r = monthRange(); if (!r) return monthDays();
  const n = new Date();
  const today = serial(n.getFullYear(), n.getMonth() + 1, n.getDate());
  if (today < r.from) return 0;
  if (today >= r.to) return monthDays();
  return today - r.from + 1;
}
function presentDays(w) {
  const abs = (w.abs || []).filter(a => inMonth(a.s));
  const g = new Set(abs.filter(a => a.t === 'غياب').map(a => a.s)).size;
  const lv = new Set(abs.filter(a => a.t === 'إجازة').map(a => a.s)).size;
  return Math.max(0, elapsedDays() - g - lv);
}
function eligible(w) {
  const st = store(), present = presentDays(w);
  return { ok: present >= (st.minDays || 20), present, wd: elapsedDays() };
}
function summary(w) {
  const st = store(), mk = marks(w);
  let ok = 0, warn = 0, bad = 0, none = 0;
  ORDER.forEach(i => { const m = mk[i].m; if (m === 'ok') ok++; else if (m === 'warn') warn++; else if (m === 'bad') bad++; else none++; });
  const un = (w.vio || []).filter(v => inMonth(v.s) && st.assign[vkey(w.name, v)] == null).length;
  return { mk, ok, warn, bad, none, counted: ORDER.length - none, el: eligible(w), un };
}
window.__EVAL = { marks, summary, store, put, ROLES, ORDER, CRIT, go:(mode,id)=>{ view={mode,id}; render(); } };

/* ---------- الواجهة ---------- */
let view = { mode:'list', id:null };
const css = `<style>
.mkrow{display:flex;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid var(--line)}
.mkrow:last-child{border-bottom:0}
.mkrow .nm{flex:1;font-size:14px;font-weight:700}
.mkrow .nm small{display:block;font-weight:500;color:var(--muted);font-size:11.5px;margin-top:2px}
button.mkrow{width:100%;background:none;border:0;border-bottom:1px solid var(--line);font-family:inherit;color:inherit;text-align:right;cursor:pointer}
button.mkrow:last-child{border-bottom:0}
.mkrow .nm .hint{color:var(--gold);font-size:10.5px;margin-top:3px}
.mkrow .plus{flex:none;width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:15px;background:var(--field);color:var(--muted)}
.mkb{flex:none;min-width:52px;text-align:center;padding:6px 9px;border-radius:99px;font-weight:800;font-size:14px;background:var(--tb);color:var(--t)}
.mkb.none{background:transparent;border:1px dashed var(--line);color:var(--muted);font-size:10.5px;min-width:66px}
.strip{display:flex;gap:3px;margin-top:5px}
.strip i{width:14px;height:6px;border-radius:3px;background:var(--field)}
.strip i.ok{background:var(--ok)}.strip i.warn{background:var(--warn)}.strip i.bad{background:var(--bad)}
.muted{color:var(--muted);font-size:12.5px}
.evline{font-size:11.5px;color:var(--muted);margin-top:3px}
#v-eval{padding-bottom:130px}
#evalPrint{font-family:Tajawal,system-ui,sans-serif;color:#111}
#evalPrint .ph{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #111;padding-bottom:10px}
#evalPrint .ph img{width:74px;height:74px;object-fit:contain}
#evalPrint h1{font-size:19px;margin:0}
#evalPrint .sub{font-size:11.5px;color:#555;margin-top:3px}
#evalPrint .inf{display:grid;grid-template-columns:1fr 1fr;gap:6px 14px;margin:12px 0;font-size:12.5px}
#evalPrint .inf b{font-weight:800}
#evalPrint .score{display:flex;gap:10px;align-items:center;border:1.5px solid #111;border-radius:10px;padding:8px 12px;margin:10px 0}
#evalPrint .score .big{font-size:22px;font-weight:800;direction:ltr}
#evalPrint table{width:100%;border-collapse:collapse;font-size:11.5px;table-layout:fixed}
#evalPrint td,#evalPrint th{word-wrap:break-word;overflow-wrap:anywhere}
#evalPrint th,#evalPrint td{border:1px solid #999;padding:6px 7px;text-align:right;vertical-align:top}
#evalPrint th{background:#eee;font-size:11px}
#evalPrint td.c1{width:26%;font-weight:700}
#evalPrint td.c2{width:13%;text-align:center;font-weight:800;font-size:14px}
#evalPrint td.c4{width:31%;font-size:10.5px;color:#333}
#evalPrint .mk-ok{color:#0F3D3E}#evalPrint .mk-warn{color:#A9521A}#evalPrint .mk-bad{color:#8A3B10}
#evalPrint .vs{font-size:11px;margin-top:16px}
#evalPrint .vs th{background:#f4f4f4}
#evalPrint .nt{font-size:11.5px;margin-top:18px}
#evalPrint .nt .ln{border-bottom:1px solid #bbb;height:22px}
#evalPrint .foot{display:flex;justify-content:space-between;margin-top:26px;font-size:11.5px}
#evalPrint .foot div{width:45%;border-top:1px solid #111;padding-top:6px}
#evalPrint .note{font-size:10.5px;color:#555;margin-top:14px;line-height:1.7}
#evalPrint .pbtns{display:flex;gap:8px;margin-bottom:14px}
#evalPrint .sheetPage{break-after:page;page-break-after:always}
#evalPrint .sheetPage:last-child{break-after:auto;page-break-after:auto}
@media print{
  html,body{background:#fff!important;background-image:none!important;overflow:visible!important;height:auto!important;color:#111!important}
  body::before,body::after{display:none!important}
  body>*:not(#evalPrint){display:none!important}
  #evalPrint{position:static!important;padding:0 5mm!important;overflow:visible!important;max-width:none!important}
  #evalPrint .pbtns{display:none!important}
  @page{size:A4;margin:10mm}
  *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
}
</style>`;

function toast2(msg) {
  const t = document.createElement('div');
  t.textContent = msg;
  t.style.cssText = 'position:fixed;bottom:96px;right:50%;transform:translateX(50%);background:var(--btn);color:var(--btn-ink);padding:10px 18px;border-radius:99px;font-weight:800;font-size:13px;z-index:99';
  document.body.appendChild(t); setTimeout(() => t.remove(), 1400);
}
function markBadge(m) { return `<span class="mkb ${m==='none'?'none':''}">${MK[m]}</span>`; }

function render() {
  const d = D();
  const el = document.getElementById('v-eval');
  if (!el) return;
  if (!d) { el.innerHTML = css + '<div class="empty"><h2>مفيش بيانات</h2><p>حمّل ملف العمال الأول.</p></div>'; return; }
  if (view.mode === 'sheet') return renderSheet(el, d);
  if (view.mode === 'rank') return renderRank(el, d);
  if (view.mode === 'settings') return renderSettings(el, d);
  if (view.mode === 'review') return renderReview(el, d);
  renderList(el, d);
}

function renderList(el, d) {
  const st = store();
  const needs = d.workers.filter(w => { const x = summary(w); return x.warn || x.bad; }).length;
  el.innerHTML = css + `
  <div class="card info" style="margin-bottom:12px">
    <div style="display:flex;justify-content:space-between;align-items:center">
      <b style="font-size:17px">${d.workers.length} عامل</b>
      <span class="tag">${needs} محتاجين مراجعة</span>
    </div>
    <p style="margin:6px 0 0">العلامة بتتحسب لوحدها من الحضور والمخالفات والوقائع. مفيش أزرار اختيار.</p>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px">
      <button class="btn" data-eval="rank">الترتيب</button>
      <button class="btn ghost2" data-eval="settings">الإعدادات</button>
      <button class="btn ghost2" data-eval="printall" style="grid-column:1/-1">طباعة كل الأوراق</button>
    </div>
  </div>
  <div class="list">
  ${d.workers.map(w => { const s = summary(w);
    const strip = ORDER.map(i => `<i class="${s.mk[i].m==='none'?'':s.mk[i].m}"></i>`).join('');
    return `<button class="wrow" data-eval="open" data-id="${w.id}">
      ${avHTML(w)}
      <div class="wmain"><b>${esc(w.name)}</b><small>${esc(w.section)}${st.roles[w.name] ? ' · ' + esc(st.roles[w.name]) : ''}</small>
        <div class="strip">${strip}</div></div>
      <div class="wscore ${s.ok===0?'na':''}">${s.ok} ✔</div>
    </button>`; }).join('')}
  </div>`;
}

function renderSheet(el, d) {
  const w = d.workers[view.id]; if (!w) { view = { mode:'list' }; return render(); }
  const st = store(), s = summary(w), role = st.roles[w.name] || '';
  el.innerHTML = css + `
  <button class="btn ghost2" data-eval="back" style="margin-bottom:10px">→ رجوع للقايمة</button>
  <div class="card info" style="margin-bottom:10px">
    <div style="display:flex;align-items:center;gap:10px">
      ${avHTML(w)}
      <div style="flex:1"><b style="font-size:16px">${esc(w.name)}</b>
        <div class="muted">${s.ok} ✔ · ${s.warn} ~ · ${s.bad} ✖ · ${s.none} غير محسوب</div></div>
      <div style="text-align:center"><b style="font-size:19px" dir="ltr">${s.ok} / ${s.counted}</b><div class="muted">محسوب</div></div>
    </div>
    <div class="muted" style="margin-top:8px">حضور ${s.el.present} يوم من ${s.el.wd}${s.el.ok ? '' : ' · أقل من 20 يوم، تقييمه ظاهر بس مبيترتبش الشهر ده'}
    </div>
    <div style="display:flex;gap:8px;align-items:center;margin-top:10px">
      <label class="muted">الدور:</label>
      <select data-eval="role" data-name="${esc(w.name)}" style="background:var(--field);border:1px solid var(--line);border-radius:10px;padding:6px 10px;color:var(--ink);font-family:inherit">
        <option value="">بدون</option>${ROLES.map(r => `<option ${r===role?'selected':''}>${r}</option>`).join('')}
      </select>
      <button class="btn ghost2" data-eval="print" style="margin-inline-start:auto;font-size:12.5px;padding:8px 12px">طباعة الورقة</button>
    </div>
  </div>
  ${(() => { const nv = (w.vio || []).filter(v => inMonth(v.s)).length; return nv ? `<button class="btn" data-eval="review" style="width:100%;margin-bottom:8px">${s.un ? s.un + ' مخالفة محتاجة تحديد المعيار' : nv + ' مخالفة · عدّل المعيار'}</button>` : ''; })()}
  <div class="card info" style="margin-bottom:10px;padding:6px 18px">
    ${ORDER.map(i => { const x = s.mk[i];
      return `<button class="mkrow" data-eval="incat" data-c="${i}"><div class="nm">${esc(CRIT[i])}
        <small class="hint">${esc(HINT[i] || '')}</small>
        <small>${esc(x.why)} · ${esc(x.data||'')}</small>
        ${(x.ev||[]).slice(0,3).map(e => `<div class="evline">• ${esc(e.t)} · ${fmtD(e.s)}</div>`).join('')}</div>
        ${markBadge(x.m)}<span class="plus">+</span></button>`; }).join('')}
  </div>
  <button class="btn ghost2" data-eval="inc" style="width:100%">+ سجل واقعة (جودة · سلامة · مبادرة)</button>`;
}

function renderRank(el, d) {
  const st = store();
  const all0 = d.workers.map(w => ({ w, s: summary(w) }));
  const rows = all0.filter(x => x.s.counted > 0 && x.s.el.ok);
  const out = all0.filter(x => !x.s.el.ok);
  const byRole = {};
  rows.forEach(x => { const r = st.roles[x.w.name] || 'بدون دور'; (byRole[r] = byRole[r] || []).push(x); });
  const cmp = (a, b) => (b.s.ok - a.s.ok) || (a.s.bad - b.s.bad) || (presentDays(b.w) - presentDays(a.w));
  Object.keys(byRole).forEach(r => byRole[r].sort(cmp));
  const all = rows.slice().sort(cmp);
  const best = all[0] || null, worst = all.length > 1 ? all[all.length - 1] : null;
  if (!all.length) {
    el.innerHTML = css + `
    <button class="btn ghost2" data-eval="back" style="margin-bottom:10px">→ رجوع للقايمة</button>
    <div class="card info" style="margin-bottom:10px">
      <b style="font-size:16px">مفيش حد في الترتيب لسه</b>
      <p style="margin:6px 0 0">الترتيب بيدخل فيه اللي وصل ${st.minDays || 20} يوم حضور في الشهر ده. النهارده اليوم ${elapsedDays()} من ${monthDays()}، فمحدش وصل لسه.</p>
    </div>
    ${out.length ? `<div class="card info"><div class="muted" style="font-weight:800;margin-bottom:6px">عمال لسه مبيترتبوش</div>
      ${out.map(x => `<div class="muted" style="margin:3px 0">${esc(x.w.name)} · حضور ${x.s.el.present} من ${x.s.el.wd}</div>`).join('')}</div>` : ''}`;
    return;
  }
  el.innerHTML = css + `
  <button class="btn ghost2" data-eval="back" style="margin-bottom:10px">→ رجوع للقايمة</button>
  <div class="card info" style="margin-bottom:10px">
    <div class="muted">نجم الشهر</div>
    <div style="font-size:20px;font-weight:800">${esc(best.w.name)}</div>
    <div class="muted">${best.s.ok} ✔ من ${best.s.counted}</div>
  </div>
  <div class="muted" style="margin:0 4px 8px;font-size:11.5px;line-height:1.7">الترتيب بعدد ✔ من المعايير المحسوبة. اللي اتحسبله معايير أقل مش على نفس الأرضية — الرقم اللي على الشمال بيقول كام معيار محسوب من كام.</div>
  ${Object.keys(byRole).map(r => `<div class="muted" style="margin:12px 4px 6px;font-weight:800">${esc(r)} · ${byRole[r].length} عمال</div>
    ${byRole[r].map((x, n) => `<div class="wrow"><div class="wscore ${n?'':'hot'}" style="min-width:34px">${n+1}</div>
      <div class="wmain"><b>${esc(x.w.name)}</b><small>${x.s.ok} ✔ · ${x.s.warn} ~ · ${x.s.bad} ✖ · ${x.s.none} غير محسوب</small></div>
      <div class="wscore">${x.s.ok}/${x.s.counted}</div></div>`).join('')}`).join('')}
  ${out.length ? `<div class="muted" style="margin:12px 4px 0">مبيترتبوش (بيانات قليلة): ${out.map(x => esc(x.w.name)).join(' · ')}</div>` : ''}
  ${worst ? `<div class="card info" style="margin-top:12px;background:var(--bad-bg)">
    <div class="muted">أضعف عامل · للاستخدام الداخلي</div>
    <b style="font-size:16px">${esc(worst.w.name)} · ${worst.s.ok} من ${worst.s.counted}</b>
    <p style="margin:4px 0 0">خطة تحسين 30 يوم. المعيار اللي معندوش دليل بيتكتب «غير محسوب» ومش بيتحسب ضده.</p>
  </div>` : ''}`;
}

function renderReview(el, d) {
  const st = store();
  const rows = [];
  d.workers.forEach(w => (w.vio || []).forEach(v => { if (inMonth(v.s)) rows.push({ w, v }); }));
  rows.sort((x, y) => (st.assign[vkey(x.w.name, x.v)] != null) - (st.assign[vkey(y.w.name, y.v)] != null));
  el.innerHTML = css + `
  <button class="btn ghost2" data-eval="back" style="margin-bottom:10px">→ رجوع للقايمة</button>
  <div class="card info" style="margin-bottom:10px">
    <h3>المخالفة دي تابعة لإيه؟</h3>
    <p>اختار المعيار بنفسك. الزر الملوّن ده اقتراح من الكلمات، مش حكم.</p>
  </div>
  ${rows.length ? rows.map(({ w, v }, n) => {
    const sug = sugOf(v), cur = st.assign[vkey(w.name, v)];
    return `<div class="card info" style="margin-bottom:10px">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b style="font-size:14px">${esc(w.name)}</b><span class="tag" style="font-size:10px${cur != null ? ';background:var(--ok-bg);color:var(--ok)' : ''}">${cur != null ? 'محدد' : 'من غير معيار'}</span></div>
      <div class="muted" style="margin:4px 0 10px">${esc(v.type || 'مخالفة')}${v.detail ? ' · ' + esc(v.detail) : ''} · ${fmtD(v.s)}</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:7px">
        ${[3,0,2,4,5,6].map(c => `<button class="btn ${c === (cur != null ? cur : sug) ? '' : 'ghost2'}" data-eval="assign" data-assign="${n}" data-c="${c}" style="font-size:12.5px;padding:11px 6px">${esc(CRIT[c])}</button>`).join('')}
      </div></div>`; }).join('')
  : '<div class="card info"><p>كل المخالفات ليها معيار.</p></div>'}`;
  el.dataset.pending = JSON.stringify(rows.map(r => ({ name: r.w.name, s: r.v.s, type: r.v.type })));
}

function renderSettings(el, d) {
  const st = store();
  const r = monthRange();
  el.innerHTML = css + `
  <button class="btn ghost2" data-eval="back" style="margin-bottom:10px">→ رجوع للقايمة</button>
  <div class="card info" style="margin-bottom:10px">
    <h3>كلمات الربط</h3>
    <p>أي مخالفة فيها واحدة من الكلمات دي بتروح للمعيار اللي قصادها. افصل بينهم بفاصلة.</p>
    ${ORDER.map(i => `<div style="margin-top:12px"><b style="font-size:13.5px">${esc(CRIT[i])}</b>
      <input data-kw="${i}" value="${esc((st.map.find(m => m.c === i) || {kw:[]}).kw.join('، '))}"
        style="width:100%;margin-top:6px;background:var(--field);border:1px solid var(--line);border-radius:12px;padding:10px;color:var(--ink);font-family:inherit;font-size:13px">
      </div>`).join('')}
  </div>
  <div class="card info" style="margin-bottom:10px">
    <h3>نسخة احتياطية</h3>
    <p>الأدوار والوقائع وتقييمات المخالفات وإعدادات المعايير. النسخة دي بقت جوه نسخة العمال كمان، والزرارين دول للنسخ والاسترجاع لوحدهم.</p>
    <div style="display:flex;gap:8px;margin-top:10px">
      <button class="btn" data-eval="export" style="flex:1;font-size:13px">تصدير</button>
      <button class="btn ghost2" data-eval="import" style="flex:1;font-size:13px">استرجاع</button>
    </div>
    <input type="file" id="evalFile" accept=".json" hidden>
  </div>
  <div class="card info">
    <h3>الشهر</h3>
    <p>${r ? 'التقييم بيحسب تسجيلات ' + esc(r.label) + ' بس.' : 'مفيش شهر محدد، كل التسجيلات بتتحسب.'}</p>
    <p>أقل عدد أيام حضور عشان العامل يدخل الترتيب: <b>${st.minDays || 20} يوم</b>. أقل من كده تقييمه بيظهر عادي بس مبيترتبش.</p>
  </div>`;
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-eval]');
  if (!b) return;
  const a = b.dataset.eval;
  if (a === 'open') { view = { mode:'sheet', id:+b.dataset.id }; render(); window.scrollTo(0,0); }
  else if (a === 'rank') { view = { mode:'rank' }; render(); window.scrollTo(0,0); }
  else if (a === 'back') { view = { mode:'list' }; render(); window.scrollTo(0,0); }
  else if (a === 'settings') { view = { mode:'settings' }; render(); window.scrollTo(0,0); }
  else if (a === 'review') { view = { mode:'review' }; render(); window.scrollTo(0,0); }
  else if (a === 'export') {
    const blob = new Blob([JSON.stringify(store(), null, 1)], { type: 'application/json' });
    const url = URL.createObjectURL(blob), link = document.createElement('a');
    link.href = url; link.download = 'نسخة-التقييم-' + (new Date().toISOString().slice(0, 10)) + '.json';
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000); toast2('اتصدّرت النسخة');
  }
  else if (a === 'import') {
    const inp = document.getElementById('evalFile'); if (inp) inp.click();
  }
  else if (a === 'assign') {
    const rows = JSON.parse(document.getElementById('v-eval').dataset.pending || '[]');
    const row = rows[+b.dataset.assign]; if (!row) return;
    const st = store(); st.assign[vkey(row.name, row)] = +b.dataset.c; put(st);
    render(); toast2('اتحدد: ' + CRIT[+b.dataset.c]);
  }
  else if (a === 'print') { printSheet(D().workers[view.id]); }
  else if (a === 'printall') { printAll(); }
  else if (a === 'closeprint') { const o = document.getElementById('evalPrint'); if (o) o.remove(); }
  else if (a === 'inc') { incModal(D().workers[view.id], null); }
  else if (a === 'incat') { incModal(D().workers[view.id], +b.dataset.c); }
});
document.addEventListener('change', e => {
  if (e.target.id === 'evalFile' && e.target.files && e.target.files[0]) {
    const f = e.target.files[0];
    f.text().then(t => { const o = JSON.parse(t); if (o && typeof o === 'object') { put(o); render(); toast2('اترجعت النسخة'); } })
      .catch(() => toast2('الملف مش سليم'));
    return;
  }
  const k = e.target.closest('[data-kw]');
  if (k) {
    const st = store(), ci = +k.dataset.kw;
    const kws = k.value.split(/[،,\n]/).map(x => x.trim()).filter(Boolean);
    const row = st.map.find(m => m.c === ci);
    if (row) row.kw = kws; else st.map.push({ c: ci, kw: kws });
    put(st); toast2('اتحفظت الكلمات'); return;
  }
  const s = e.target.closest('[data-eval="role"]');
  if (!s) return;
  const st = store(); st.roles[s.dataset.name] = s.value; put(st); render();
});

function sheetHTML(w) {
  const st = store(), s = summary(w), role = st.roles[w.name] || '—', r = monthRange();
  const cls = { ok:'mk-ok', warn:'mk-warn', bad:'mk-bad' };
  const rows = ORDER.map(i => { const x = s.mk[i];
    const ev = (x.ev || []).map(e => esc(e.t) + ' · ' + fmtD(e.s)).join(' — ') || '—';
    const mk = x.m === 'none' ? '<span style="font-size:10.5px;color:#777">غير محسوب</span>'
      : `<span class="${cls[x.m]}">${MK[x.m]}</span>`;
    return `<tr><td class="c1">${esc(CRIT[i])}</td><td class="c2">${mk}</td>
      <td class="c3">${esc(x.why)}${x.data ? '<br><span style="color:#555;font-size:10.5px">' + esc(x.data) + '</span>' : ''}</td>
      <td class="c4">${ev}</td></tr>`; }).join('');
  const vs = (w.vio || []).filter(v => inMonth(v.s));
  const vsBlock = vs.length ? `<div class="vs"><b>المخالفات المسجلة الشهر ده (${vs.length}):</b>
      <table style="margin-top:6px"><thead><tr><th style="width:13%">التاريخ</th><th style="width:30%">المخالفة</th><th style="width:22%">المعيار</th><th>الإجراء</th></tr></thead><tbody>
      ${vs.map(v => { const a = st.assign[vkey(w.name, v)];
        return `<tr><td>${fmtD(v.s)}</td><td>${esc(v.type || '')}${v.detail ? ' · ' + esc(v.detail) : ''}</td>
        <td>${a != null ? esc(CRIT[a]) : '<span style="color:#a86400">محتاجة تحديد</span>'}</td><td>${esc(v.action || '—')}</td></tr>`; }).join('')}
      </tbody></table></div>` : '';
  return `<div class="ph">
    <div><h1>تقييم عامل · قسم التجهيز</h1>
      <div class="sub">شركة التوحيد إيجيبت · ${esc(r ? r.label : 'كل التسجيلات')}</div></div>
    <img src="logo-emblem.png" alt="">
  </div>
  <div class="inf">
    <div><b>الاسم:</b> ${esc(w.name)}</div>
    <div><b>الدور:</b> ${esc(role)}</div>
    <div><b>الحضور:</b> ${s.el.present} يوم من ${s.el.wd}</div>
    <div><b>المخالفات المسجلة:</b> ${vs.length}</div>
  </div>
  <div class="score"><span class="big">${s.ok} / ${s.counted}</span>
    <div style="font-size:11.5px;color:#333">معايير محسوبة · ${s.warn} ~ · ${s.bad} ✖ · ${s.none} غير محسوب</div></div>
  <table><thead><tr><th>المعيار</th><th>العلامة</th><th>السبب</th><th>الدليل</th></tr></thead>
    <tbody>${rows}</tbody></table>
  ${vsBlock}
  <div class="nt"><b>ملاحظات المدير وخطة التحسين:</b>
    <div class="ln"></div><div class="ln"></div><div class="ln"></div></div>
  <div class="foot"><div>توقيع مدير القسم</div><div>توقيع العامل</div></div>
  <div class="note">✔ المعيار سليم · ~ فيه ملاحظة واحدة · ✖ فيه تكرار أو مخالفة جسيمة · «غير محسوب» يعني مفيش أي تسجيل في القسم طول الشهر، ومش بيتحسب ضد العامل.
  ${s.el.ok ? '' : '<br>أقل من ' + (st.minDays || 20) + ' يوم حضور، فالتقييم ظاهر بس مش داخل الترتيب.'}</div>`;
}

function printSheet(w) {
  if (!w) return;
  const old = document.getElementById('evalPrint'); if (old) old.remove();
  const box = document.createElement('div');
  box.id = 'evalPrint';
  box.style.cssText = 'position:fixed;inset:0;z-index:200;background:#fff;color:#111;overflow:auto;padding:16px';
  box.innerHTML = `<div class="pbtns"><button class="btn" data-eval="print">طباعة</button>
    <button class="btn ghost2" data-eval="closeprint">إغلاق</button></div>
    <div class="sheetPage">${sheetHTML(w)}</div>`;
  document.body.appendChild(box);
}

function printAll() {
  const d = D(); if (!d) return;
  const old = document.getElementById('evalPrint'); if (old) old.remove();
  const box = document.createElement('div');
  box.id = 'evalPrint';
  box.style.cssText = 'position:fixed;inset:0;z-index:200;background:#fff;color:#111;overflow:auto;padding:16px';
  box.innerHTML = `<div class="pbtns"><button class="btn" data-eval="print">طباعة الكل</button>
    <button class="btn ghost2" data-eval="closeprint">إغلاق</button></div>` +
    d.workers.map((w, i) => `<div class="sheetPage"${i < d.workers.length - 1 ? ' style="break-after:page"' : ''}>${sheetHTML(w)}</div>`).join('');
  document.body.appendChild(box);
}
window.__EVAL_PRINT = printSheet;
window.__EVAL_PRINT_ALL = printAll;
function incModal(w, ci) {
  if (!w) return;
  const today = new Date(), dstr = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
  const old = document.getElementById('evalInc'); if (old) old.remove();
  const box = document.createElement('div');
  box.id = 'evalInc';
  box.style.cssText = 'position:fixed;inset:0;background:rgba(4,8,14,.72);z-index:130;display:flex;align-items:flex-end;padding:14px';
  box.innerHTML = `<div class="card" style="width:100%;padding:16px">
    <b style="font-size:15px">تسجيل واقعة</b>
    <div class="muted" style="margin:3px 0 10px">${esc(w.name)}</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px" id="incCrit">
      ${ORDER.map(i => `<button class="btn ${i === ci ? '' : 'ghost2'}" data-ic="${i}" style="font-size:12px;padding:9px 4px">${esc(CRIT[i])}</button>`).join('')}
    </div>
    <input id="incTxt" placeholder="الواقعة (مثال: إعادة شغل 40 كرتونة)" style="width:100%;margin-top:10px;background:var(--field);border:1px solid var(--line);border-radius:12px;padding:11px;color:var(--ink);font-family:inherit;font-size:13px">
    <div style="display:flex;gap:8px;align-items:center;margin-top:8px">
      <label class="muted" style="font-size:12px">التاريخ</label>
      <input id="incDate" type="date" value="${dstr}" style="background:var(--field);border:1px solid var(--line);border-radius:10px;padding:7px 10px;color:var(--ink);font-family:inherit;font-size:12.5px">
    </div>
    <div style="display:flex;gap:8px;margin-top:12px">
      <button class="btn" data-ic="save" style="flex:1">حفظ</button>
      <button class="btn ghost2" data-ic="close" style="flex:1">إلغاء</button>
    </div>
  </div>`;
  document.body.appendChild(box);
  let cur = ci;
  box.addEventListener('click', ev => {
    const t = ev.target.closest('[data-ic]'); if (!t) return;
    const v = t.dataset.ic;
    if (v === 'close') { box.remove(); return; }
    if (v === 'save') {
      const txt = (document.getElementById('incTxt').value || '').trim();
      const dv = document.getElementById('incDate').value;
      if (!txt) { toast2('اكتب الواقعة الأول'); return; }
      if (cur == null) { toast2('اختار المعيار'); return; }
      const p = (dv || '').split('-');
      const st = store();
      st.incidents.push({ name: w.name, c: cur, s: serial(+p[0], +p[1], +p[2]), text: txt, pos: cur === 7 });
      put(st); box.remove(); render(); toast2('اتسجلت الواقعة');
      return;
    }
    cur = +v;
    box.querySelectorAll('#incCrit .btn').forEach(b2 => b2.classList.toggle('ghost2', +b2.dataset.ic !== cur));
  });
  const inp = document.getElementById('incTxt'); if (inp) setTimeout(() => inp.focus(), 120);
}
window.__EVAL_INC = incModal;
window.__EVAL_RENDER = render;
/* يتنادى من شاشة المخالفات في التطبيق بعد تسجيل مخالفة */
window.__EVAL_ASK = (name, v) => {
  if (!v) return;
  const sug = sugOf(v);
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;inset:0;background:rgba(4,8,14,.72);z-index:120;display:flex;align-items:flex-end;padding:16px';
  box.innerHTML = `<div class="card" style="width:100%;padding:18px">
    <b style="font-size:15px">المخالفة دي تابعة لإيه؟</b>
    <div class="muted" style="margin:4px 0 12px">${esc(v.type || 'مخالفة')} · ${esc(name)}</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:7px">
      ${[3,0,2,4,5,6].map(c => `<button class="btn ${c === sug ? '' : 'ghost2'}" data-pick="${c}" style="font-size:12.5px;padding:11px 6px">${esc(CRIT[c])}</button>`).join('')}
    </div>
    <button class="btn ghost2" data-pick="-1" style="width:100%;margin-top:8px;font-size:12.5px">سيبها من غير معيار</button>
  </div>`;
  document.body.appendChild(box);
  box.addEventListener('click', ev => {
    const t = ev.target.closest('[data-pick]'); if (!t) return;
    const c = +t.dataset.pick;
    if (c >= 0) { const st = store(); st.assign[vkey(name, v)] = c; put(st); }
    box.remove();
    if (window.__EVAL_RENDER) window.__EVAL_RENDER();
  });
};
})();

/* التوجيه من الهاش (للمعاينة والتصوير): #eval · #eval/sheet/4 · #eval/rank */
(() => {
  setTimeout(() => {
    const h = (location.hash || '').replace('#', '');
    if (!h.startsWith('eval')) return;
    const clickEval = () => { const b = document.querySelector('.nav button[data-tab="eval"]'); if (b) b.click(); };
    clickEval();
    [800, 1600, 2600].forEach(t => setTimeout(() => { const ti = document.getElementById('title'); if (ti && ti.textContent !== 'التقييم') clickEval(); }, t));
    const p = h.split('/');
    setTimeout(() => {
      if (p[1] === 'rank' && window.__EVAL) { window.__EVAL.go('rank'); }
      if (p[1] === 'settings' && window.__EVAL) { window.__EVAL.go('settings'); }
      if (p[1] === 'review' && window.__EVAL) { window.__EVAL.go('review'); }
      if (p[1] === 'ask' && window.__EVAL_ASK) { window.__EVAL_ASK('أبو مكة', { s: Math.round(Date.UTC(2026, 11, 8) / 86400000) + 25569, type: 'صنفين على بعض', detail: '40 كرتونة' }); }
      if (p[1] === 'sheet' && window.__EVAL) { window.__EVAL.go('sheet', +p[2]); }
      if (p[1] === 'print' && window.__EVAL_PRINT && window.__TWH) { window.__EVAL_PRINT(window.__TWH.D.workers[+p[2]]); }
      if (p[1] === 'printall' && window.__EVAL_PRINT_ALL) { window.__EVAL_PRINT_ALL(); }
      if (p[1] === 'inc' && window.__EVAL_INC && window.__TWH) { window.__EVAL_INC(window.__TWH.D.workers[+p[2]], +p[3]); }
      const sp = document.getElementById('splash'); if (sp) sp.remove();
      const v = document.getElementById('v-eval'); if (v) { v.classList.remove('vin'); v.style.opacity = 1; }
      window.scrollTo(0, 0);
    }, 120);
  }, 600);
})();
