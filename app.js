/* مصروفي — personal budgeting, offline, localStorage */
'use strict';
const LS_KEY = 'masrufi.v1';
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

const CATS = [
  {id:'food',     n:'أكل وشرب',   ic:'🍔', kw:['اكل','أكل','طعام','قهوة','مطعم','فطور','غدا','عشا','غداء','عشاء']},
  {id:'transport',n:'مواصلات',    ic:'🚗', kw:['مواصلات','بنزين','وقود','تاكسي','سيارة','مشوار']},
  {id:'shopping', n:'تسوق',       ic:'🛍️', kw:['تسوق','شراء','ملابس','هدية']},
  {id:'home',     n:'البيت',      ic:'🏠', kw:['بيت','ايجار','إيجار','كهربا','كهرباء','ماء','انترنت','إنترنت']},
  {id:'health',   n:'صحة',        ic:'💊', kw:['صحة','دواء','دكتور','طبيب','عيادة','تحاليل']},
  {id:'fun',      n:'ترفيه',      ic:'🎮', kw:['ترفيه','سينما','لعب','رحلة','خروجة']},
  {id:'edu',      n:'تعليم',      ic:'📚', kw:['تعليم','كتاب','دورة','مدرسة','جامعة']},
  {id:'family',   n:'العائلة',    ic:'👨‍👩‍👧', kw:['عائلة','ولاد','أطفال','ام','أم','اب','أب']},
  {id:'salary',   n:'راتب',       ic:'💼', kw:['راتب','مرتب','شفت']},
  {id:'income',   n:'دخل آخر',    ic:'💰', kw:['دخل','بيع','ربح']},
  {id:'other',    n:'أخرى',       ic:'📌', kw:[]},
];
const catById = id => CATS.find(c=>c.id===id) || CATS[CATS.length-1];
const EXP_CATS = CATS.filter(c=>!['salary','income'].includes(c.id));
const INC_CATS = CATS.filter(c=>['salary','income','other'].includes(c.id));

const DEFAULTS = () => ({
  name:'أحمد',
  wallets:[{id:uid(), name:'كاش', type:'cash'}],
  tx:[],
  budgets:{},
  goals:[],
  debts:[],
  installments:[],
});
function uid(){ return Date.now().toString(36) + Math.random().toString(36).slice(2,7); }
let S;
try { S = JSON.parse(localStorage.getItem(LS_KEY)) || DEFAULTS(); } catch(e){ S = DEFAULTS(); }
if(!S.wallets || !S.wallets.length) S = DEFAULTS();
const save = () => localStorage.setItem(LS_KEY, JSON.stringify(S));

const fmt = n => (Math.round(n*1000)/1000).toLocaleString('en-US',{minimumFractionDigits:0, maximumFractionDigits:3});
const fmtD = n => fmt(n) + ' د.ل';
const todayISO = () => new Date().toISOString().slice(0,10);
function monthKey(d){ return d.slice(0,7); }
function relDate(iso){
  const d = new Date(iso+'T00:00:00'), t = new Date(); t.setHours(0,0,0,0);
  const diff = Math.round((t-d)/86400000);
  if(diff===0) return 'اليوم'; if(diff===1) return 'أمس'; if(diff===2) return 'من يومين'; if(diff<7) return 'من '+diff+' أيام';
  return d.toLocaleDateString('ar-LY',{day:'numeric',month:'short'});
}

function walletBalance(wid){
  let b = 0;
  for(const t of S.tx){
    if(t.type==='expense' && t.walletId===wid) b -= t.amount;
    else if(t.type==='income' && t.walletId===wid) b += t.amount;
    else if(t.type==='transfer'){
      if(t.walletId===wid) b -= t.amount;
      if(t.toWalletId===wid) b += t.amount;
    }
  }
  return b;
}
function totalBalance(){ return S.wallets.reduce((a,w)=>a+walletBalance(w.id),0); }
function monthExp(mk){ return S.tx.filter(t=>t.type==='expense' && monthKey(t.date)===mk).reduce((a,t)=>a+t.amount,0); }
function monthInc(mk){ return S.tx.filter(t=>t.type==='income' && monthKey(t.date)===mk).reduce((a,t)=>a+t.amount,0); }
function catMonthExp(cid,mk){ return S.tx.filter(t=>t.type==='expense' && t.categoryId===cid && monthKey(t.date)===mk).reduce((a,t)=>a+t.amount,0); }

function toast(msg){
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(t._h); t._h = setTimeout(()=>t.hidden=true, 2200);
}

/* ---------- rendering ---------- */
function renderAll(){ renderHeader(); renderHome(); renderWallets(); renderPlan(); renderMore(); }

function renderHeader(){
  const h = new Date().getHours();
  $('#greeting').textContent = h<12 ? 'صباح الخير' : h<18 ? 'مساء الخير' : 'ليلة سعيدة';
  $('#user-name').textContent = S.name || 'أحمد';
  $('.avatar').textContent = (S.name||'أ').trim()[0];
}

function renderHome(){
  $('#total-balance').textContent = fmt(totalBalance());
  const weekAgo = Date.now() - 7*86400000;
  const wk = S.tx.filter(t=>new Date(t.date).getTime()>=weekAgo)
    .reduce((a,t)=>a + (t.type==='income'?t.amount : t.type==='expense'?-t.amount:0), 0);
  const d = $('#week-delta');
  d.textContent = 'هذا الأسبوع: ' + (wk>=0?'+':'−') + fmt(Math.abs(wk)) + ' د.ل';
  d.classList.toggle('neg', wk<0);

  // last 7 days bars
  const bars = $('#month-bars'); bars.innerHTML='';
  const days=[]; let max=1;
  for(let i=6;i>=0;i--){
    const dt = new Date(Date.now()-i*86400000); const iso = dt.toISOString().slice(0,10);
    const v = S.tx.filter(t=>t.type==='expense'&&t.date===iso).reduce((a,t)=>a+t.amount,0);
    days.push({v, iso, i}); max = Math.max(max,v);
  }
  bars.innerHTML = days.map(x=>`<i class="${x.i===0?'hot':''}" style="height:${Math.max(6, x.v/max*100)}%" title="${fmtD(x.v)}"></i>`).join('')
    + '';
  let labels = $('#view-home .bars-labels');
  if(!labels){ labels = document.createElement('div'); labels.className='bars-labels'; bars.after(labels); }
  labels.innerHTML = days.map(x=>`<span>${['أحد','إثن','ثلا','أرب','خمي','جمع','سبت'][new Date(x.iso+'T00:00:00').getDay()]}</span>`).join('');

  const recent = [...S.tx].sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id)).slice(0,8);
  $('#recent-tx').innerHTML = recent.length ? recent.map(txHTML).join('') : '<div class="empty">ما عندك عمليات بعد — اضغط + وبّش سجل أول مصروف</div>';
}

function txHTML(t){
  if(t.type==='transfer'){
    const from = S.wallets.find(w=>w.id===t.walletId), to = S.wallets.find(w=>w.id===t.toWalletId);
    return `<div class="tx" data-id="${t.id}"><div class="ic">⇄</div><div class="tt"><b>تحويل: ${from?from.name:'؟'} ← ${to?to.name:'؟'}</b><span>${relDate(t.date)}</span></div><div class="amt tr mono">${fmt(t.amount)}</div></div>`;
  }
  const c = catById(t.categoryId);
  const w = S.wallets.find(w=>w.id===t.walletId);
  const sign = t.type==='expense'?'−':'+';
  return `<div class="tx" data-id="${t.id}"><div class="ic">${c.ic}</div><div class="tt"><b>${t.note||c.n}</b><span>${c.n} · ${w?w.name:''} · ${relDate(t.date)}</span></div><div class="amt ${t.type==='expense'?'out':'in'} mono">${sign}${fmt(t.amount)}</div></div>`;
}

function renderWallets(){
  $('#wallet-list').innerHTML = S.wallets.map(w=>`
    <div class="item-card"><div class="top">
      <div><div class="t">${w.type==='bank'?'🏦':w.type==='card'?'💳':'💵'} ${w.name}</div>
      <div class="sub">${w.type==='bank'?'حساب بنكي':w.type==='card'?'بطاقة':'نقدي'}</div></div>
      <div class="val mono">${fmtD(walletBalance(w.id))}</div>
    </div><div class="item-actions">
      <button class="mini-btn red" data-del-wallet="${w.id}">حذف</button>
    </div></div>`).join('') || '<div class="empty">لا محافظ</div>';
}

function renderPlan(){
  const mk = monthKey(todayISO());
  const bl = Object.entries(S.budgets);
  $('#budget-list').innerHTML = bl.length ? bl.map(([cid,limit])=>{
    const c = catById(cid), spent = catMonthExp(cid,mk), pct = Math.min(100, spent/limit*100);
    return `<div class="item-card"><div class="top"><div class="t">${c.ic} ${c.n}</div>
      <div class="val mono">${fmt(spent)} / ${fmt(limit)}</div></div>
      <div class="prog"><i class="${spent>limit?'over':pct>80?'':'ok'}" style="width:${pct}%"></i></div>
      <div class="item-actions"><button class="mini-btn red" data-del-budget="${cid}">حذف</button></div></div>`;
  }).join('') : '<div class="empty">حدد ميزانية شهرية لكل فئة وبّش نحاسبك عليها</div>';

  $('#goal-list').innerHTML = S.goals.length ? S.goals.map(g=>{
    const pct = Math.min(100, g.saved/g.target*100);
    return `<div class="item-card"><div class="top"><div class="t">🎯 ${g.name}</div>
      <div class="val mono">${fmt(g.saved)} / ${fmt(g.target)}</div></div>
      <div class="prog"><i class="ok" style="width:${pct}%"></i></div>
      <div class="item-actions">
        <button class="mini-btn" data-goal-add="${g.id}">+ أضف مبلغ</button>
        <button class="mini-btn red" data-del-goal="${g.id}">حذف</button>
      </div></div>`;
  }).join('') : '<div class="empty">قول وش تحب توفر عليه — سيارة، عمرة، جهاز…</div>';
}

function renderMore(){
  const assets = S.debts.filter(d=>d.kind==='asset').reduce((a,d)=>a+d.remaining,0);
  const owedToMe = S.debts.filter(d=>d.kind==='owed').reduce((a,d)=>a+d.remaining,0);
  const iOwe = S.debts.filter(d=>d.kind==='owe').reduce((a,d)=>a+d.remaining,0);
  const cash = totalBalance();
  $('#networth-card').innerHTML = `
    <div class="row"><span>المحافظ</span><span class="mono">${fmtD(cash)}</span></div>
    <div class="row"><span>أصول أخرى</span><span class="mono">${fmtD(assets)}</span></div>
    <div class="row"><span>ديون لي (عند الناس)</span><span class="mono" style="color:var(--in)">${fmtD(owedToMe)}</span></div>
    <div class="row"><span>ديون عليّ</span><span class="mono" style="color:var(--out)">${fmtD(iOwe)}</span></div>
    <div class="row big"><span>صافي الثروة</span><span class="mono">${fmtD(cash+assets+owedToMe-iOwe)}</span></div>`;

  $('#debt-list').innerHTML = S.debts.length ? S.debts.map(d=>`
    <div class="item-card"><div class="top">
      <div><div class="t">${d.kind==='owe'?'🔴 عليّ لـ':d.kind==='owed'?'🟢 لي عند':'📦'} ${d.name}</div>
      <div class="sub">متبقي ${fmtD(d.remaining)} من ${fmtD(d.amount)}</div></div>
    </div><div class="item-actions">
      <button class="mini-btn" data-debt-pay="${d.id}">تسديد</button>
      <button class="mini-btn red" data-del-debt="${d.id}">حذف</button>
    </div></div>`).join('') : '<div class="empty">سجل هنا أي دين عليك أو لك</div>';

  $('#inst-list').innerHTML = S.installments.length ? S.installments.map(i=>{
    const left = i.count - i.paidCount;
    return `<div class="item-card"><div class="top">
      <div><div class="t">📅 ${i.name}</div>
      <div class="sub">${fmtD(i.monthly)} × ${i.count} · باقي ${left} قسط</div></div>
      <div class="val mono">${fmtD(i.monthly*left)}</div>
    </div><div class="prog"><i style="width:${i.paidCount/i.count*100}%"></i></div>
    <div class="item-actions">
      ${left>0?`<button class="mini-btn" data-inst-pay="${i.id}">دفع قسط</button>`:'<span class="mini-btn ok">مكتمل ✅</span>'}
      <button class="mini-btn red" data-del-inst="${i.id}">حذف</button>
    </div></div>`;
  }).join('') : '<div class="empty">أي قسط أو اشتراك شهري سجله هنا</div>';
}

/* ---------- local Q&A ---------- */
function answer(q){
  q = q.trim(); if(!q) return '';
  const mk = monthKey(todayISO());
  const has = (...ws) => ws.some(w=>q.includes(w));
  if(has('رصيد','فلوسي','باقي معايا','معاي')) return `رصيدك الكلي الحين ${fmtD(totalBalance())} موزع على ${S.wallets.length} محفظة.`;
  if(has('دخل','كسبت') && has('شهر')) return `دخلك هذا الشهر ${fmtD(monthInc(mk))}.`;
  if(has('صرف','مصروف','فلوس') && has('شهر')){
    let cat = null;
    for(const c of CATS) if(c.kw.some(k=>q.includes(k))) { cat = c; break; }
    if(cat) return `صرفت على ${cat.n} هذا الشهر ${fmtD(catMonthExp(cat.id,mk))}.`;
    return `صرفت هذا الشهر ${fmtD(monthExp(mk))} ودخلك ${fmtD(monthInc(mk))}.`;
  }
  if(has('أكثر','اكبر','أكبر') && has('فئة','حاجة','حاجه')){
    const sums = EXP_CATS.map(c=>[c,catMonthExp(c.id,mk)]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);
    if(!sums.length) return 'ما عندك مصاريف مسجلة هذا الشهر.';
    return `أكثر فئة صرفت عليها هذا الشهر: ${sums[0][0].n} (${fmtD(sums[0][1])}).`;
  }
  if(has('هدف','أهداف','اهداف')){
    if(!S.goals.length) return 'ما عندك أهداف بعد.';
    return S.goals.map(g=>`${g.name}: وفرت ${fmtD(g.saved)} من ${fmtD(g.target)}`).join(' · ');
  }
  if(has('دين','ديون','علي','لي')){
    const iOwe = S.debts.filter(d=>d.kind==='owe').reduce((a,d)=>a+d.remaining,0);
    const owed = S.debts.filter(d=>d.kind==='owed').reduce((a,d)=>a+d.remaining,0);
    return `عليك ${fmtD(iOwe)} ولك عند الناس ${fmtD(owed)}.`;
  }
  return 'اسألني مثلاً: شحال صرفت هذا الشهر؟ · شحال رصيدي؟ · أكثر فئة صرفت عليها؟';
}

/* ---------- bottom sheet ---------- */
function openSheet(html){ $('#sheet-content').innerHTML = html; $('#sheet').hidden = false; $('#sheet-backdrop').hidden = false; }
function closeSheet(){ $('#sheet').hidden = true; $('#sheet-backdrop').hidden = true; }
$('#sheet-backdrop').addEventListener('click', closeSheet);

function walletOptions(sel){
  return S.wallets.map(w=>`<option value="${w.id}" ${w.id===sel?'selected':''}>${w.name}</option>`).join('');
}

/* ---------- add transaction ---------- */
let txType = 'expense', txCat = 'food';
function openAddTx(prefill){
  txType = 'expense'; txCat = 'food';
  openSheet(`
    <h3>عملية جديدة</h3>
    <div class="seg" id="tx-seg">
      <button data-t="expense" class="on out">مصروف</button>
      <button data-t="income" class="in">دخل</button>
      <button data-t="transfer" class="tr">تحويل</button>
    </div>
    <div class="field"><input class="amount-input mono" id="tx-amount" inputmode="decimal" placeholder="0.000"></div>
    <div id="tx-cats-wrap"><div class="cat-grid" id="tx-cats"></div></div>
    <div class="field" id="tx-wallet-wrap"><label>المحفظة</label><select id="tx-wallet">${walletOptions()}</select></div>
    <div class="field" id="tx-towallet-wrap" hidden><label>إلى محفظة</label><select id="tx-towallet">${walletOptions()}</select></div>
    <div class="field" id="tx-note-wrap"><label>ملاحظة</label><input id="tx-note" placeholder="مثال: غدا مع الشباب"></div>
    <div class="field"><label>التاريخ</label><input type="date" id="tx-date" value="${todayISO()}"></div>
    <button class="mic-btn" id="tx-mic">🎤 قولها بالصوت: "صرفت 50 دينار أكل"</button>
    <button class="btn btn-primary" id="tx-save">حفظ</button>`);
  drawTxCats();
  if(prefill){ if(prefill.amount) $('#tx-amount').value = prefill.amount; if(prefill.cat){ txCat = prefill.cat; drawTxCats(); } if(prefill.note) $('#tx-note').value = prefill.note; }
  $('#tx-seg').addEventListener('click', e=>{
    const b = e.target.closest('button'); if(!b) return;
    txType = b.dataset.t;
    $$('#tx-seg button').forEach(x=>x.classList.remove('on'));
    b.classList.add('on');
    $('#tx-cats-wrap').style.display = txType==='transfer' ? 'none' : '';
    $('#tx-towallet-wrap').hidden = txType!=='transfer';
    $('#tx-note-wrap').style.display = txType==='transfer' ? 'none' : '';
    if(txType==='income' && !INC_CATS.some(c=>c.id===txCat)){ txCat='salary'; }
    if(txType==='expense' && !EXP_CATS.some(c=>c.id===txCat)){ txCat='food'; }
    drawTxCats();
  });
  $('#tx-mic').addEventListener('click', startVoice);
  $('#tx-save').addEventListener('click', ()=>{
    const amount = parseFloat(($('#tx-amount').value||'').replace(',','.'));
    if(!amount || amount<=0){ toast('دخل المبلغ'); return; }
    const t = {
      id: uid(), type: txType, amount,
      walletId: $('#tx-wallet').value,
      toWalletId: txType==='transfer' ? $('#tx-towallet').value : null,
      categoryId: txType==='transfer' ? null : txCat,
      note: txType==='transfer' ? '' : $('#tx-note').value.trim(),
      date: $('#tx-date').value || todayISO(),
    };
    if(txType==='transfer' && t.walletId===t.toWalletId){ toast('اختر محفظة مختلفة'); return; }
    S.tx.push(t); save(); closeSheet(); renderAll(); toast('تم الحفظ ✅');
  });
  setTimeout(()=>$('#tx-amount').focus(), 250);
}
function drawTxCats(){
  const list = txType==='income' ? INC_CATS : EXP_CATS;
  $('#tx-cats').innerHTML = list.map(c=>`<button data-c="${c.id}" class="${c.id===txCat?'on':''}"><span>${c.ic}</span>${c.n}</button>`).join('');
  $$('#tx-cats button').forEach(b=>b.addEventListener('click', ()=>{ txCat=b.dataset.c; drawTxCats(); }));
}

/* ---------- voice entry ---------- */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
function startVoice(){
  const btn = $('#tx-mic');
  if(!SR){ toast('التعرف الصوتي غير مدعوم في هذا المتصفح — استخدم لوحة المفاتيح'); return; }
  const r = new SR();
  r.lang = 'ar-LY'; r.interimResults = false; r.maxAlternatives = 1;
  btn.classList.add('listening'); btn.textContent = '🎤 نسمعك… احكي الحين';
  r.onresult = e => {
    const text = e.results[0][0].transcript;
    const m = text.match(/(\d+(?:[.,]\d+)?)/);
    const prefill = {};
    if(m) prefill.amount = m[1].replace(',', '.');
    for(const c of CATS) if(c.kw.some(k=>text.includes(k))) { prefill.cat = c.id; break; }
    prefill.note = text;
    if(/(راتب|مرتب|دخل|قبضت)/.test(text)){
      $$('#tx-seg button').forEach(x=>x.classList.remove('on'));
      const b = $('#tx-seg button[data-t="income"]'); b.classList.add('on'); txType='income';
      if(!INC_CATS.some(c=>c.id===(prefill.cat||''))) prefill.cat='salary';
      drawTxCats();
    }
    if(prefill.amount) $('#tx-amount').value = prefill.amount;
    if(prefill.cat){ txCat = prefill.cat; drawTxCats(); }
    $('#tx-note').value = text;
    toast('سمعتك ✅ راجع واحفظ');
  };
  const stop = ()=>{ btn.classList.remove('listening'); btn.textContent='🎤 قولها بالصوت: "صرفت 50 دينار أكل"'; };
  r.onend = stop; r.onerror = ()=>{ stop(); toast('ما سمعتكش مليح — جرب مرة أخرى'); };
  r.start();
}

/* ---------- generic prompt-sheet forms ---------- */
function formSheet(title, fields, onSave){
  openSheet(`<h3>${title}</h3>` + fields.map(f=>{
    if(f.type==='select') return `<div class="field"><label>${f.label}</label><select id="f-${f.id}">${f.options}</select></div>`;
    return `<div class="field"><label>${f.label}</label><input id="f-${f.id}" type="${f.type||'text'}" ${f.attrs||''} value="${f.value||''}" placeholder="${f.ph||''}"></div>`;
  }).join('') + `<button class="btn btn-primary" id="form-save">حفظ</button>`);
  $('#form-save').addEventListener('click', ()=>{
    const vals = {};
    for(const f of fields) vals[f.id] = $('#f-'+f.id).value;
    onSave(vals); save(); closeSheet(); renderAll(); toast('تم الحفظ ✅');
  });
}

/* ---------- export / import / reset ---------- */
function exportJSON(){
  const blob = new Blob([JSON.stringify(S,null,2)], {type:'application/json'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'masrufi-backup-' + todayISO() + '.json';
  a.click(); URL.revokeObjectURL(a.href);
}
function importJSON(file){
  const r = new FileReader();
  r.onload = ()=>{ try { const d = JSON.parse(r.result); if(d && d.wallets && d.tx){ S = d; save(); renderAll(); toast('تم الاستيراد ✅'); } else toast('ملف غير صالح'); } catch(e){ toast('ملف غير صالح'); } };
  r.readAsText(file);
}

/* ---------- events ---------- */
$$('.tab').forEach(b=>b.addEventListener('click', ()=>{
  $$('.tab').forEach(x=>x.classList.remove('active')); b.classList.add('active');
  $$('.view').forEach(v=>v.classList.remove('active'));
  $('#view-'+b.dataset.view).classList.add('active');
}));
$('#fab-add').addEventListener('click', ()=>openAddTx());
$('#btn-all-tx').addEventListener('click', ()=>{
  const all = [...S.tx].sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id));
  openSheet(`<h3>كل العمليات (${all.length})</h3><div class="tx-list">${all.map(txHTML).join('')||'<div class="empty">فارغ</div>'}</div>`);
  $$('#sheet .tx').forEach(el=>el.addEventListener('click', ()=>{
    if(confirm('تحذف هذه العملية؟')){ S.tx = S.tx.filter(t=>t.id!==el.dataset.id); save(); closeSheet(); renderAll(); toast('تم الحذف'); }
  }));
});
$('#recent-tx').addEventListener('click', e=>{
  const el = e.target.closest('.tx'); if(!el) return;
  if(confirm('تحذف هذه العملية؟')){ S.tx = S.tx.filter(t=>t.id!==el.dataset.id); save(); renderAll(); toast('تم الحذف'); }
});

$('#btn-add-wallet').addEventListener('click', ()=>formSheet('محفظة جديدة',[
  {id:'name', label:'الاسم', ph:'مثال: كاش، الوحدة، بطاقة'},
  {id:'type', label:'النوع', type:'select', options:'<option value="cash">نقدي</option><option value="bank">حساب بنكي</option><option value="card">بطاقة</option>'},
  {id:'bal', label:'الرصيد الافتتاحي (د.ل)', type:'number', attrs:'inputmode="decimal"', value:'0'},
], v=>{
  const w = {id:uid(), name:v.name||'محفظة', type:v.type};
  S.wallets.push(w);
  const bal = parseFloat(v.bal)||0;
  if(bal>0) S.tx.push({id:uid(), type:'income', amount:bal, walletId:w.id, categoryId:'income', note:'رصيد افتتاحي', date:todayISO()});
}));
$('#wallet-list').addEventListener('click', e=>{
  const id = e.target.dataset.delWallet;
  if(id && confirm('حذف المحفظة وكل عملياتها؟')){ S.wallets = S.wallets.filter(w=>w.id!==id); S.tx = S.tx.filter(t=>t.walletId!==id && t.toWalletId!==id); save(); renderAll(); }
});

$('#btn-add-budget').addEventListener('click', ()=>formSheet('ميزانية شهرية',[
  {id:'cat', label:'الفئة', type:'select', options:EXP_CATS.map(c=>`<option value="${c.id}">${c.ic} ${c.n}</option>`).join('')},
  {id:'limit', label:'الحد الشهري (د.ل)', type:'number', attrs:'inputmode="decimal"'},
], v=>{ const l = parseFloat(v.limit); if(l>0) S.budgets[v.cat] = l; }));
$('#budget-list').addEventListener('click', e=>{
  const cid = e.target.dataset.delBudget;
  if(cid){ delete S.budgets[cid]; save(); renderAll(); }
});

$('#btn-add-goal').addEventListener('click', ()=>formSheet('هدف جديد',[
  {id:'name', label:'الهدف', ph:'مثال: سيارة، عمرة، آيفون'},
  {id:'target', label:'المبلغ المطلوب (د.ل)', type:'number', attrs:'inputmode="decimal"'},
], v=>{ const t = parseFloat(v.target); if(t>0) S.goals.push({id:uid(), name:v.name||'هدف', target:t, saved:0}); }));
$('#goal-list').addEventListener('click', e=>{
  const add = e.target.dataset.goalAdd, del = e.target.dataset.delGoal;
  if(add){ const g = S.goals.find(x=>x.id===add); const v = prompt('شحال تحب تضيف؟'); const n = parseFloat(v); if(n>0){ g.saved = Math.min(g.target, g.saved+n); save(); renderAll(); toast('برافو! 💪'); } }
  if(del && confirm('تحذف الهدف؟')){ S.goals = S.goals.filter(g=>g.id!==del); save(); renderAll(); }
});

$('#btn-add-debt').addEventListener('click', ()=>formSheet('دين / أصل',[
  {id:'name', label:'الاسم', ph:'مثال: محمد، قرض السيارة'},
  {id:'kind', label:'النوع', type:'select', options:'<option value="owe">عليّ (أنا مدين)</option><option value="owed">لي (لي عند حد)</option><option value="asset">أصل (حاجة تملكها)</option>'},
  {id:'amount', label:'المبلغ (د.ل)', type:'number', attrs:'inputmode="decimal"'},
], v=>{ const a = parseFloat(v.amount); if(a>0) S.debts.push({id:uid(), name:v.name||'—', kind:v.kind, amount:a, remaining:a}); }));
$('#debt-list').addEventListener('click', e=>{
  const pay = e.target.dataset.debtPay, del = e.target.dataset.delDebt;
  if(pay){ const d = S.debts.find(x=>x.id===pay); const v = prompt('مبلغ التسديد؟ (متبقي '+fmt(d.remaining)+')'); const n = parseFloat(v); if(n>0){ d.remaining = Math.max(0, d.remaining-n); save(); renderAll(); } }
  if(del && confirm('تحذف؟')){ S.debts = S.debts.filter(d=>d.id!==del); save(); renderAll(); }
});

$('#btn-add-inst').addEventListener('click', ()=>formSheet('قسط / اشتراك',[
  {id:'name', label:'الاسم', ph:'مثال: قسط التليفون، نتفليكس'},
  {id:'monthly', label:'القسط الشهري (د.ل)', type:'number', attrs:'inputmode="decimal"'},
  {id:'count', label:'عدد الأقساط', type:'number', attrs:'inputmode="numeric"'},
], v=>{ const m = parseFloat(v.monthly), c = parseInt(v.count); if(m>0 && c>0) S.installments.push({id:uid(), name:v.name||'قسط', monthly:m, count:c, paidCount:0}); }));
$('#inst-list').addEventListener('click', e=>{
  const pay = e.target.dataset.instPay, del = e.target.dataset.delInst;
  if(pay){ const i = S.installments.find(x=>x.id===pay); i.paidCount = Math.min(i.count, i.paidCount+1);
    if(S.wallets.length) S.tx.push({id:uid(), type:'expense', amount:i.monthly, walletId:S.wallets[0].id, categoryId:'other', note:'قسط: '+i.name, date:todayISO()});
    save(); renderAll(); toast('سجلنا القسط ✅'); }
  if(del && confirm('تحذف؟')){ S.installments = S.installments.filter(i=>i.id!==del); save(); renderAll(); }
});

$('#btn-export').addEventListener('click', exportJSON);
$('#btn-import').addEventListener('click', ()=>$('#import-file').click());
$('#import-file').addEventListener('change', e=>{ if(e.target.files[0]) importJSON(e.target.files[0]); });
$('#btn-reset').addEventListener('click', ()=>{ if(confirm('تمسح كل البيانات نهائياً؟')){ S = DEFAULTS(); save(); renderAll(); toast('تم المسح'); } });
$('#btn-settings').addEventListener('click', ()=>formSheet('الإعدادات',[
  {id:'name', label:'اسمك', value:S.name||''},
], v=>{ S.name = v.name||'أحمد'; }));

const askIn = $('#ask-input');
askIn.addEventListener('keydown', e=>{ if(e.key!=='Enter') return;
  const a = $('#ask-answer'); a.textContent = answer(askIn.value); a.classList.add('show'); askIn.value='';
});

/* ---------- init ---------- */
renderAll();
if('serviceWorker' in navigator){
  window.addEventListener('load', ()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
}
