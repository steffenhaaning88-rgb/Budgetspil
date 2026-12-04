/* Egne Penge – spilmotor og skærme. Kræver data.js og icons.js. */
'use strict';
{
const app = document.getElementById('app');
const KEY = 'egnepenge.v1';
const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const r0 = n => Math.round(n);
const PHASES = ['Lønseddel', 'Budget', 'Hverdagsvalg', 'Hændelse', 'Regnskab'];

/* ---------- Gem lokalt ---------- */
const store = {
  all() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } },
  put(s) { try { const a = store.all(); a[s.id] = s; localStorage.setItem(KEY, JSON.stringify(a)); return true; } catch (e) { return false; } },
  del(id) { try { const a = store.all(); delete a[id]; localStorage.setItem(KEY, JSON.stringify(a)); } catch (e) { /* ingen lager */ } }
};

/* ---------- Tilfældighed med frø: samme klassekode = samme kort samme måned ---------- */
function hash(str) { let h = 1779033703 ^ str.length; for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; } return h >>> 0; }
function rng(seed) { let a = hash(seed); return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function shuffle(list, rand) { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/* ---------- Spilmotor ---------- */
let S = null; // spillets tilstand (gemmes)
const roleOf = s => ROLES.find(r => r.id === s.role);

function newGame(name, klass, roleId) {
  const r = ROLES.find(x => x.id === roleId);
  return {
    id: `${klass.trim().toUpperCase()}|${name.trim()}|${roleId}|${Date.now()}`,
    v: 1, name: name.trim(), klass: klass.trim().toUpperCase() || 'KLASSE', role: roleId,
    month: 1, phase: 0, saldo: r.start, savings: 0, trivsel: 60, debts: [], subs: [], off: {},
    rentMult: 1, foodMult: 1, bnpl: 0, friendsOwe: 0,
    used: [], usedEv: [], totals: {}, inc: { gross: 0, am: 0, tax: 0, su: 0, net: 0, other: 0 },
    interestPaid: 0, interestEarned: 0, loot: { spent: 0, won: 0 }, history: [], log: [],
    cur: null, updated: Date.now()
  };
}

const g = {
  get s() { return S; },
  get role() { return roleOf(S); },
  spend(a, cat, label) { S.saldo -= a; S.cur.extras.push({ label, cat, a }); },
  income(a, label) { S.saldo += a; S.inc.other += a; S.cur.incomes.push({ label, a }); },
  mood(d) { S.trivsel = Math.max(0, Math.min(100, S.trivsel + d)); S.cur.mood += d; },
  note(t) { S.cur.notes.push(t); },
  hasSub(n) { return S.subs.some(x => x.n === n); },
  addSub(n, a) { S.subs.push({ n, a }); },
  insured() { return roleOf(S).fixed.some(f => f.ins && !S.off[f.n]); },
  pay(extraHours = 0) { return payslip(roleOf(S), extraHours); },
  extraPay(h) {
    const r = roleOf(S), base = payslip(r, 0), more = payslip(r, h);
    const net = r0(more.net - base.net);
    S.inc.gross += more.gross - base.gross; S.inc.am += more.am - base.am; S.inc.tax += more.tax - base.tax; S.inc.net += net;
    S.saldo += net; S.cur.incomes.push({ label: `Ekstra vagt, ${h} timer (efter skat)`, a: net });
    return net;
  },
  loot(n) {
    let hit = false;
    for (let i = 0; i < n; i++) if (Math.random() < 0.04) { hit = true; break; }
    g.spend(25 * n, 'gaming', `${n} loot box${n > 1 ? 'es' : ''}`); S.loot.spent += 25 * n;
    if (hit) { S.loot.won++; g.mood(8); g.note(`Heldigt! Du fik den sjældne skin efter ${n === 1 ? 'kun 1 kiste' : 'nogle kister'}. Chancen var 4 % pr. kiste.`); }
    else { g.mood(-2); g.note(`Ingen sjælden skin i ${n} kiste${n > 1 ? 'r' : ''}. Chancen for mindst én er ${Math.round((1 - Math.pow(0.96, n)) * 100)} %. Du brugte ${kr(25 * n)}.`); }
  }
};

function payslip(r, extraHours) {
  const gross = (r.hours + extraHours) * r.rate;
  const am = r.age < 18 ? 0 : gross * TAX.am;
  const base = gross - am + r.su;
  const taxable = Math.max(0, base - TAX.fradrag);
  const tax = taxable * TAX.rate;
  return { gross, am, su: r.su, base, taxable, tax, net: gross + r.su - am - tax };
}

function fixedList() {
  const r = roleOf(S);
  const list = r.fixed.map(f => ({ n: f.n, a: r0(f.rent ? f.a * S.rentMult : f.a), opt: !!f.opt, on: !S.off[f.n] }));
  S.subs.forEach(x => list.push({ n: x.n, a: x.a, opt: true, on: !S.off[x.n], sub: true }));
  return list;
}
const debtTotal = () => S.debts.reduce((t, d) => t + d.amt, 0);
const minRepay = () => { const d = debtTotal(); return d <= 0 ? 0 : Math.min(r0(d), Math.max(200, r0(d * 0.1))); };

function startMonth() {
  S.cur = { budget: null, extras: [], incomes: [], notes: [], mood: 0, choices: null, choiceDone: {}, event: null, eventText: '', reflection: '', fixes: [], resolved: false, paid: false };
}

/* Kort til måneden: frø = klassekode + måned, så klassen får de samme kort */
function drawChoices() {
  const rand = rng(`${S.klass}|${S.month}|valg`);
  const pool = CHOICES.filter(c => (!c.who || c.who.includes(S.role)) && (!c.cond || c.cond(g)));
  const fresh = pool.filter(c => !S.used.includes(c.id));
  const pick = shuffle(fresh.length >= 2 ? fresh : pool, rand).slice(0, 2);
  return pick.map(c => c.id);
}
function drawEvent() {
  if (COMMON[S.month]) return { common: true, id: COMMON[S.month].id };
  const rand = rng(`${S.klass}|${S.month}|hændelse`);
  const ok = e => (!e.who || e.who.includes(S.role)) && (!e.cond || e.cond(g)) && (S.month >= 4 || e.size === 'small');
  let pool = EVENTS.filter(e => ok(e) && !S.usedEv.includes(e.id));
  if (!pool.length) pool = EVENTS.filter(ok);
  // fra måned 4 vejer de store hændelser tungere
  const weighted = [];
  pool.forEach(e => { const w = S.month >= 4 && e.size === 'big' ? 3 : 1; for (let i = 0; i < w; i++) weighted.push(e); });
  return { common: false, id: shuffle(weighted, rand)[0].id };
}
const eventById = ev => ev.common ? Object.values(COMMON).find(c => c.id === ev.id) : EVENTS.find(e => e.id === ev.id);

function save() { S.updated = Date.now(); const ok = store.put(S); const el = document.getElementById('saved'); if (el) el.textContent = ok ? 'Gemt på denne computer' : 'Kunne ikke gemme (browserens lager er slået fra)'; }

/* ---------- Fælles visning ---------- */
function hud() {
  const r = roleOf(S), goalPct = Math.min(100, S.savings / r.goal.amount * 100), d = debtTotal();
  return `<header class="hud">
    <div class="who">${avatarSVG(r, 52)}<div><b>${esc(S.name)}</b> spiller ${r.name}, ${r.age} år<br><span>${MONTHS[Math.min(S.month, 12) - 1]} · måned ${Math.min(S.month, 12)} af 12 · klasse ${esc(S.klass)}</span></div></div>
    <div class="meters">
      <div class="m"><span>Saldo</span><b class="${S.saldo < 0 ? 'neg' : ''}">${kr(S.saldo)}</b></div>
      <div class="m"><span>Opsparing mod ${esc(r.goal.name.toLowerCase())}</span><b>${kr(S.savings)} <small>af ${kr(r.goal.amount)}</small></b><i class="bar"><i style="width:${goalPct}%"></i></i></div>
      <div class="m"><span>Trivsel</span><b>${S.trivsel} <small>/ 100</small></b><i class="bar mood"><i style="width:${S.trivsel}%"></i></i></div>
      ${d > 0 ? `<div class="m"><span>Gæld</span><b class="neg">${kr(d)}</b></div>` : ''}
    </div>
  </header>
  <ol class="steps">${PHASES.map((p, i) => `<li class="${i === S.phase ? 'on' : i < S.phase ? 'done' : ''}">${i + 1}. ${p}</li>`).join('')}</ol>`;
}
function frame(inner) {
  app.innerHTML = hud() + `<main class="stage">${inner}</main><footer class="foot"><span id="saved"></span><button class="link" data-act="menu">Gem og afslut</button></footer>`;
  window.scrollTo({ top: 0 });
}
const notesHTML = list => list.length ? `<ul class="notes">${list.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : '';

/* ---------- Skærm: start ---------- */
let pickRole = 'mathilde';
function lastKlass() { try { return localStorage.getItem('egnepenge.klasse') || ''; } catch (e) { return ''; } }
function screenStart() {
  const saved = Object.values(store.all()).sort((a, b) => b.updated - a.updated);
  app.innerHTML = `<section class="intro">
    <div class="intro-txt">
      <h1>Egne Penge</h1>
      <p class="lead">Styr økonomien for en ung person i 12 måneder. Læg budget, tag valg og klar de uventede regninger. Pengene skal slå til, og livet skal stadig være sjovt.</p>
      <form id="login" class="login" autocomplete="off">
        <label>Dit navn<input id="nm" required maxlength="40" placeholder="Fx Ali eller Ida"></label>
        <label>Klassekode<input id="kl" maxlength="12" placeholder="Fx 9B" value="${esc(lastKlass())}"></label>
        <p class="hint">Hele klassen bruger samme klassekode, så I får de samme kort hver måned og kan sammenligne.</p>
      </form>
    </div>
    <div class="intro-art" aria-hidden="true">${ROLES.map(r => `<div class="bubble">${avatarSVG(r, 120)}</div>`).join('')}</div>
  </section>
  <section class="band">
    <h2>Vælg din rolle</h2>
    <div class="roles">${ROLES.map(r => { const p = payslip(r, 0); return `
      <button class="role ${r.id === pickRole ? 'sel' : ''}" data-role="${r.id}" type="button">
        ${avatarSVG(r, 72)}
        <span class="lvl">Niveau ${r.level}: ${r.levelName}</span>
        <b>${r.name}, ${r.age} år</b>
        <span>${r.tagline}</span>
        <span class="num">Udbetalt ca. ${kr(p.net)} om måneden</span>
        <span class="num">Mål: ${r.goal.name} (${kr(r.goal.amount)})</span>
      </button>`; }).join('')}</div>
    <div class="row"><button class="btn big" data-act="new">Start spillet</button><span class="err" id="err"></span></div>
  </section>
  ${saved.length ? `<section class="band alt"><h2>Fortsæt et gemt spil</h2><div class="saved">${saved.map(s => { const r = roleOf(s); return `
    <div class="save">${avatarSVG(r, 44)}<div><b>${esc(s.name)}</b> · ${r.name} · klasse ${esc(s.klass)}<br><span>${s.month > 12 ? 'Færdig' : `Måned ${s.month} af 12`} · saldo ${kr(s.saldo)}</span></div>
    <button class="btn" data-act="load" data-id="${esc(s.id)}">Fortsæt</button><button class="link" data-act="del" data-id="${esc(s.id)}">Slet</button></div>`; }).join('')}</div></section>` : ''}
  <p class="fine">Tallene er 2026-niveau og afrundede. Skat er forenklet: 8 % AM-bidrag, personfradrag 4.508 kr om måneden og 37 % skat af resten. Spillet gemmes kun på denne computer.</p>`;
}

/* ---------- Skærm 1: lønseddel ---------- */
function screenPay() {
  const r = roleOf(S), p = payslip(r, 0);
  const interest = S.debts.map(d => ({ type: d.type, i: r0(d.amt * d.rate) })).filter(x => x.i > 0);
  frame(`<section class="card paper">
    <h2>Lønseddel for ${MONTHS[S.month - 1].toLowerCase()}</h2>
    <table class="slip">
      <tr><td>Løn: ${r.hours} timer × ${r.rate} kr</td><td>${kr(p.gross)}</td></tr>
      <tr><td>AM-bidrag 8 %${r.age < 18 ? ' (betales ikke under 18 år)' : ''}</td><td>−${kr(p.am)}</td></tr>
      ${r.su ? `<tr><td>SU</td><td>${kr(p.su)}</td></tr>` : ''}
      <tr class="sub"><td>Personfradrag (den del, du ikke betaler skat af)</td><td>${kr(TAX.fradrag)}</td></tr>
      <tr><td>A-skat 37 % af ${kr(p.taxable)}${p.taxable === 0 ? ' (du er under fradraget: frikort)' : ''}</td><td>−${kr(p.tax)}</td></tr>
      <tr class="tot"><td>Udbetalt til din konto</td><td>${kr(p.net)}</td></tr>
    </table>
    ${S.bnpl ? `<p class="warn">Regning fra »køb nu, betal senere«: ${kr(S.bnpl)} trækkes ved udbetaling.</p>` : ''}
    ${interest.length ? `<p class="warn">Renter på din gæld denne måned: ${interest.map(x => `${x.type} ${kr(x.i)}`).join(', ')}. Renterne lægges oven i gælden.</p>` : ''}
    ${S.savings > 0 ? `<p class="hint">Din opsparing gav ${kr(S.savings * 0.0025)} i rente (3 % om året).</p>` : ''}
    <button class="btn big" data-act="paid">Sæt lønnen ind på kontoen</button>
  </section>`);
}
function doPay() {
  const p = payslip(roleOf(S), 0);
  S.saldo += p.net; S.inc.gross += p.gross; S.inc.am += p.am; S.inc.su += p.su; S.inc.tax += p.tax; S.inc.net += p.net;
  if (S.bnpl) {
    const late = S.saldo < S.bnpl;
    S.saldo -= S.bnpl; S.cur.extras.push({ label: 'Regning: køb nu, betal senere', cat: 'toej', a: S.bnpl });
    if (late) { S.saldo -= 100; S.cur.extras.push({ label: 'Rykkergebyr', cat: 'renter', a: 100 }); S.interestPaid += 100; S.cur.notes.push('Der var ikke penge nok til regningen, så du fik et rykkergebyr på 100 kr.'); }
    S.bnpl = 0;
  }
  S.debts.forEach(d => { const i = r0(d.amt * d.rate); d.amt += i; S.interestPaid += i; addTotal('renter', i); });
  const ri = r0(S.savings * 0.0025); S.savings += ri; S.interestEarned += ri;
  S.phase = 1; save(); render();
}
function addTotal(cat, a) { S.totals[cat] = (S.totals[cat] || 0) + a; }

/* ---------- Skærm 2: budget ---------- */
function screenBudget() {
  const r = roleOf(S), fx = fixedList(), d = debtTotal();
  const b = S.cur.budget || { vars: Object.fromEntries(r.vars.map(v => [v.k, v.d])), save: r.save, repay: minRepay() };
  frame(`<section class="card">
    <h2>Læg budget for ${MONTHS[S.month - 1].toLowerCase()}</h2>
    <p>Du har <b>${kr(S.saldo)}</b> på kontoen. Faste udgifter trækkes automatisk. Fordel resten, og lad gerne noget stå som buffer.</p>
    <div class="cols">
      <div><h3>Faste udgifter</h3><ul class="fixed">${fx.map((f, i) => `<li class="${f.on ? '' : 'off'}"><span>${esc(f.n)}${f.opt ? `<label class="sw"><input type="checkbox" data-fx="${esc(f.n)}" ${f.on ? 'checked' : ''}> ${f.on ? 'aktiv' : 'opsagt'}</label>` : ''}</span><b>${kr(f.a)}</b></li>`).join('')}</ul>
      <p class="hint">Abonnementer og forsikringer kan opsiges. Tænk over, hvad det betyder, hvis noget går galt.</p></div>
      <div><h3>Variable udgifter og opsparing</h3>
        ${r.vars.map(v => `<label class="money"><span>${v.n}${v.min ? `<small>under ${kr(v.min)} bliver det svært</small>` : ''}</span><input type="number" inputmode="numeric" step="50" min="0" data-v="${v.k}" value="${b.vars[v.k]}"><em>kr</em></label>`).join('')}
        <label class="money"><span>Opsparing mod ${esc(r.goal.name.toLowerCase())}</span><input type="number" inputmode="numeric" step="50" min="0" data-v="save" value="${b.save}"><em>kr</em></label>
        ${d > 0 ? `<label class="money"><span>Afdrag på gæld<small>mindst ${kr(minRepay())}</small></span><input type="number" inputmode="numeric" step="50" min="${minRepay()}" max="${r0(d)}" data-v="repay" value="${Math.max(b.repay, minRepay())}"><em>kr</em></label>` : ''}
      </div>
    </div>
    <div class="sum" id="sum"></div>
    <div class="row"><button class="btn big" data-act="budget">Godkend budget</button><span class="err" id="err"></span></div>
  </section>`);
  updateSum();
}
function readBudget() {
  const r = roleOf(S), val = k => { const el = app.querySelector(`[data-v="${k}"]`); return el ? Math.max(0, r0(+el.value || 0)) : 0; };
  return { vars: Object.fromEntries(r.vars.map(v => [v.k, val(v.k)])), save: val('save'), repay: Math.min(val('repay'), r0(debtTotal())) };
}
function updateSum() {
  const b = readBudget(), fx = fixedList().filter(f => f.on).reduce((t, f) => t + f.a, 0);
  const vars = Object.values(b.vars).reduce((t, v) => t + v, 0);
  const left = S.saldo - fx - vars - b.save - b.repay;
  const el = document.getElementById('sum'); if (!el) return;
  const total = Math.max(1, fx + vars + b.save + b.repay + Math.max(0, left));
  const seg = (a, c, t) => a > 0 ? `<i class="${c}" style="width:${a / total * 100}%" title="${t}"></i>` : '';
  el.innerHTML = `<div class="stack">${seg(fx, 's1', 'Faste')}${seg(vars, 's2', 'Variable')}${seg(b.save + b.repay, 's3', 'Opsparing og afdrag')}${seg(Math.max(0, left), 's4', 'Buffer')}</div>
    <div class="legend"><span><i class="s1"></i>Faste ${kr(fx)}</span><span><i class="s2"></i>Variable ${kr(vars)}</span><span><i class="s3"></i>Opsparing${b.repay ? ' og afdrag' : ''} ${kr(b.save + b.repay)}</span><span><i class="s4"></i>Buffer på kontoen <b class="${left < 0 ? 'neg' : ''}">${kr(left)}</b></span></div>
    ${left < 0 ? '<p class="warn">Budgettet går ikke op. Skær ned et sted, eller du ender i minus.</p>' : left < 300 ? '<p class="hint">Der er næsten ingen buffer. Hvad sker der, hvis noget uventet sker?</p>' : ''}`;
}
let budgetWarned = false;
function doBudget() {
  const b = readBudget(), fx = fixedList();
  const fxSum = fx.filter(f => f.on).reduce((t, f) => t + f.a, 0);
  const vars = Object.values(b.vars).reduce((t, v) => t + v, 0);
  if (debtTotal() > 0 && b.repay < minRepay()) { document.getElementById('err').textContent = `Du skal afdrage mindst ${kr(minRepay())} på gælden.`; return; }
  const left = S.saldo - fxSum - vars - b.save - b.repay;
  if (left < 0 && !budgetWarned) { budgetWarned = true; document.getElementById('err').textContent = 'Budgettet går ikke op. Tryk igen, hvis du vil godkende alligevel.'; return; }
  budgetWarned = false;
  S.cur.budget = b; S.cur.fixed = fx.filter(f => f.on).map(f => ({ n: f.n, a: f.a }));
  S.saldo -= fxSum + vars + b.save + b.repay; S.savings += b.save;
  let rest = b.repay; S.debts.sort((x, y) => y.rate - x.rate).forEach(d => { const p = Math.min(rest, d.amt); d.amt -= p; rest -= p; });
  S.debts = S.debts.filter(d => d.amt > 0.5);
  addTotal('fast', fxSum); Object.entries(b.vars).forEach(([k, v]) => addTotal(k, v));
  S.cur.choices = drawChoices(); S.phase = 2; save(); render();
}

/* ---------- Skærm 3: hverdagsvalg ---------- */
function screenChoices() {
  const cards = S.cur.choices.map(id => CHOICES.find(c => c.id === id));
  const done = cards.every(c => S.cur.choiceDone[c.id] !== undefined);
  frame(`<h2 class="stage-title">Hverdagsvalg</h2><p class="stage-lead">Hvad gør du? Valgene koster eller giver penge og påvirker din trivsel. Du har ${kr(S.saldo)} tilbage på kontoen.</p>
  <div class="choices">${cards.map(c => { const pick = S.cur.choiceDone[c.id]; return `
    <article class="card choice ${pick !== undefined ? 'picked' : ''}">
      <div class="ico">${iconSVG(c.icon, 44)}</div><h3>${c.title}</h3><p>${c.text}</p>
      ${pick === undefined ? `<div class="opts">${c.opts.map((o, i) => `<button class="btn ghost" data-act="choose" data-c="${c.id}" data-o="${i}">${o.l}</button>`).join('')}</div>`
        : `<p class="chosen">Du valgte: <b>${c.opts[pick].l}</b></p>${notesHTML(S.cur.choiceNotes?.[c.id] || [])}`}
    </article>`; }).join('')}</div>
  <div class="row"><button class="btn big" data-act="tochance" ${done ? '' : 'disabled'}>Videre til månedens hændelse</button></div>`);
}
function doChoose(cid, oi) {
  if (S.cur.choiceDone[cid] !== undefined) return;
  const c = CHOICES.find(x => x.id === cid), before = S.cur.notes.length;
  c.opts[oi].run(g);
  S.cur.choiceNotes = S.cur.choiceNotes || {}; S.cur.choiceNotes[cid] = S.cur.notes.slice(before);
  S.cur.choiceDone[cid] = oi; if (!S.used.includes(cid)) S.used.push(cid);
  save(); render();
}

/* ---------- Skærm 4: hændelse ---------- */
function screenEvent() {
  const ev = S.cur.event ? eventById(S.cur.event) : null;
  frame(`<h2 class="stage-title">Månedens hændelse</h2><p class="stage-lead">Livet sker. Træk et kort.${COMMON[S.month] ? ' Denne måned får hele klassen det samme kort.' : ''}</p>
  <div class="deck">
    <div class="flip ${ev ? 'open' : ''}">
      <div class="face back"><span>Egne Penge</span>${iconSVG('coin', 64)}</div>
      <div class="face front ${ev ? (ev.good ? 'good' : 'bad') : ''}">${ev ? `<div class="ico">${iconSVG(ev.icon, 52)}</div><h3>${ev.title}</h3><p>${esc(S.cur.eventText)}</p>${notesHTML(S.cur.eventNotes || [])}` : ''}</div>
    </div>
  </div>
  <div class="row center">${ev ? '<button class="btn big" data-act="toledger">Se månedens regnskab</button>' : '<button class="btn big" data-act="draw">Træk kort</button>'}</div>`);
}
function doDraw() {
  if (S.cur.event) return;
  const ev = drawEvent(), card = eventById(ev), before = S.cur.notes.length;
  S.cur.event = ev; S.cur.eventText = card.run(g) || '';
  S.cur.eventNotes = S.cur.notes.slice(before);
  if (!ev.common && !S.usedEv.includes(ev.id)) S.usedEv.push(ev.id);
  save(); render();
}

/* ---------- Skærm 5: regnskab ---------- */
function settleMonth() {
  if (S.cur.settled) return;
  const r = roleOf(S), b = S.cur.budget;
  r.vars.forEach(v => {
    const planned = b.vars[v.k];
    if (v.k === 'mad' && S.foodMult > 1 && planned > 0) { const x = r0(planned * (S.foodMult - 1)); g.spend(x, 'mad', 'Højere madpriser (5 %)'); }
    if (v.min && planned < v.min) {
      if (v.k === 'mad') { const x = r0((v.min - planned) * 1.3); g.spend(x, 'mad', 'Dyr mad på farten'); g.mood(-4); g.note(`Madbudgettet var for lavt, så du endte med at købe dyr mad på farten for ${kr(x)}.`); }
      else { g.mood(-5); g.note('Du havde næsten ingen penge til fritid og venner. Det kan mærkes på trivslen.'); }
    } else if (v.k === 'fritid' && planned >= v.d) g.mood(2);
  });
  g.mood(-3); // hverdagen slider: trivsel kræver, at man gør noget for den
  S.cur.extras.forEach(e => addTotal(e.cat, e.a));
  S.cur.settled = true;
}
function screenLedger() {
  settleMonth();
  const r = roleOf(S), b = S.cur.budget;
  const rows = [{ n: 'Faste udgifter', p: S.cur.fixed.reduce((t, f) => t + f.a, 0), k: 'fast' }].concat(r.vars.map(v => ({ n: v.n, p: b.vars[v.k], k: v.k })));
  const extraBy = k => S.cur.extras.filter(e => e.cat === k).reduce((t, e) => t + e.a, 0);
  const otherCats = ['gaming', 'andet', 'renter'].filter(k => extraBy(k) > 0);
  const shown = Object.values(S.cur.choiceNotes || {}).flat().concat(S.cur.eventNotes || []);
  const other = S.cur.notes.filter(n => !shown.includes(n));
  frame(`<section class="card paper">
    <h2>Regnskab for ${MONTHS[S.month - 1].toLowerCase()}</h2>
    <div class="scroll"><table class="ledger">
      <thead><tr><th>Post</th><th>Budget</th><th>Faktisk</th><th>Forskel</th></tr></thead>
      <tbody>${rows.map(x => { const a = x.p + extraBy(x.k); return `<tr><td>${x.n}</td><td>${kr(x.p)}</td><td>${kr(a)}</td><td class="${a > x.p ? 'neg' : ''}">${a > x.p ? '+' + kr(a - x.p) : '0 kr'}</td></tr>`; }).join('')}
      ${otherCats.map(k => `<tr><td>${CATS[k]}</td><td>0 kr</td><td>${kr(extraBy(k))}</td><td class="neg">+${kr(extraBy(k))}</td></tr>`).join('')}
      <tr><td>Opsparing</td><td>${kr(b.save)}</td><td>${kr(b.save)}</td><td>0 kr</td></tr>
      ${b.repay ? `<tr><td>Afdrag på gæld</td><td>${kr(b.repay)}</td><td>${kr(b.repay)}</td><td>0 kr</td></tr>` : ''}
      </tbody></table></div>
    ${S.cur.extras.length ? `<h3>Ekstra udgifter denne måned</h3><ul class="notes">${S.cur.extras.map(e => `<li>${esc(e.label)}: ${kr(e.a)}</li>`).join('')}</ul>` : ''}
    ${S.cur.incomes.length ? `<h3>Ekstra indtægter</h3><ul class="notes good">${S.cur.incomes.map(e => `<li>${esc(e.label)}: ${kr(e.a)}</li>`).join('')}</ul>` : ''}
    ${other.length ? `<h3>Det skete også</h3>${notesHTML(other)}` : ''}
    <p class="big-num">Saldo på kontoen: <b class="${S.saldo < 0 ? 'neg' : ''}">${kr(S.saldo)}</b> · trivsel ${S.cur.mood >= 0 ? '+' : ''}${S.cur.mood} denne måned</p>
  </section>
  ${S.saldo < 0 ? debtPanel() : ''}
  <section class="card">
    <h3>Hvad tager du med fra denne måned?</h3>
    <label class="reflect">Skriv én sætning om dine valg, og hvad du vil gøre anderledes næste måned.<textarea id="refl" rows="3" maxlength="400">${esc(S.cur.reflection)}</textarea></label>
    <div class="row"><button class="btn big" data-act="next" ${S.saldo < 0 ? 'disabled' : ''}>${S.month === 12 ? 'Se årsregnskabet' : 'Næste måned'}</button><span class="err" id="err"></span></div>
  </section>`);
}
function debtPanel() {
  const r = roleOf(S), need = r0(-S.saldo), adult = r.age >= 18;
  const opts = [];
  if (S.savings > 0) opts.push(['savings', `Brug af opsparingen`, `Flyt ${kr(Math.min(need, S.savings))} fra opsparingen. Ingen renter, men du kommer længere fra dit mål.`]);
  if (adult) {
    opts.push(['kassekredit', 'Kassekredit i banken', `Lån ${kr(need)}. Rente ca. 1,25 % om måneden (ÅOP ca. 16 %).`]);
    opts.push(['kviklaan', 'Kviklån på nettet', `Lån ${kr(need)} på 5 minutter. Rente ca. 2,5 % om måneden (ÅOP 35 %, det højeste der er lovligt).`]);
  }
  if (!adult || r.home) opts.push(['foraeldre', 'Lån af dine forældre', `Lån ${kr(need)} uden renter. Det er lidt pinligt at spørge (trivsel −6).`]);
  return `<section class="card alert"><h3>Du er gået ${kr(need)} i minus</h3><p>Banken tillader ikke overtræk. Hvordan dækker du hullet?</p>
    <div class="opts col">${opts.map(([k, t, d]) => `<button class="btn ghost wide" data-act="cover" data-k="${k}"><b>${t}</b><span>${d}</span></button>`).join('')}</div></section>`;
}
function doCover(k) {
  const need = -S.saldo; if (need <= 0) return;
  if (k === 'savings') { const a = Math.min(need, S.savings); S.savings -= a; S.saldo += a; S.cur.notes.push(`Du brugte ${kr(a)} af opsparingen til at dække minus.`); }
  else {
    const types = { kassekredit: ['Kassekredit', 0.0125], kviklaan: ['Kviklån', 0.025], foraeldre: ['Lån fra forældre', 0] };
    const [type, rate] = types[k]; const d = S.debts.find(x => x.type === type);
    if (d) d.amt += need; else S.debts.push({ type, amt: need, rate });
    S.saldo = 0; if (k === 'foraeldre') g.mood(-6);
    S.cur.notes.push(`Du lånte ${kr(need)} (${type}). Fra næste måned skal du afdrage${rate ? ', og der kommer renter på' : ''}.`);
  }
  save(); render();
}
function doNext() {
  const t = (document.getElementById('refl')?.value || '').trim();
  if (t.length < 10) { document.getElementById('err').textContent = 'Skriv mindst én hel sætning, før du går videre.'; return; }
  S.cur.reflection = t;
  const fx = S.cur.fixed.reduce((a, f) => a + f.a, 0);
  S.log.push({ m: S.month, reflection: t, saldo: r0(S.saldo), savings: r0(S.savings), trivsel: S.trivsel, extras: S.cur.extras.reduce((a, e) => a + e.a, 0), fixed: fx });
  S.month++; S.phase = 0; startMonth(); save(); render();
}

/* ---------- Årsregnskab ---------- */
function profile() {
  const r = roleOf(S), goal = S.savings >= r.goal.amount, happy = S.trivsel >= 55, d = debtTotal() > 0;
  if (goal && happy && !d) return ['Balancen', 'Du nåede dit mål og havde det godt imens. Du brugte pengene bevidst.'];
  if (goal && !happy) return ['Spareren', 'Du nåede dit mål, men sparede meget af livet væk. Hvad var det værd?'];
  if (happy && !goal) return ['Nyderen', 'Du havde et godt år, men nåede ikke dit mål. Små ændringer i budgettet kunne have gjort forskellen.'];
  if (d) return ['Gældsbæreren', 'Du sluttede året med gæld. Renterne gør det dyrere, jo længere det står på.'];
  return ['På vej', 'Det var et hårdt år. Kig på, hvor pengene forsvandt hen, og prøv igen med en anden plan.'];
}
function donut(entries) {
  const total = entries.reduce((t, e) => t + e[1], 0) || 1, R = 70, C = 2 * Math.PI * R; let off = 0;
  const cols = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)', 'var(--c5)', 'var(--c6)', 'var(--c7)'];
  const arcs = entries.map((e, i) => { const len = e[1] / total * C; const s = `<circle r="${R}" cx="90" cy="90" fill="none" stroke="${cols[i % cols.length]}" stroke-width="30" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-off}" transform="rotate(-90 90 90)"/>`; off += len; return s; }).join('');
  return `<div class="donut"><svg viewBox="0 0 180 180" width="200" height="200" role="img" aria-label="Forbrug fordelt på kategorier">${arcs}<text x="90" y="86" text-anchor="middle" class="dt">Forbrug</text><text x="90" y="106" text-anchor="middle" class="dv">${kr(total)}</text></svg>
    <ul class="legend col">${entries.map((e, i) => `<li><i style="background:${cols[i % cols.length]}"></i>${CATS[e[0]]}<b>${kr(e[1])}</b><span>${Math.round(e[1] / total * 100)} %</span></li>`).join('')}</ul></div>`;
}
function screenEnd() {
  const r = roleOf(S), [pn, pt] = profile(), entries = Object.entries(S.totals).filter(e => e[1] > 0).sort((a, b) => b[1] - a[1]);
  const maxS = Math.max(1, ...S.log.map(l => l.savings), r.goal.amount) * 1.12;
  app.innerHTML = `<header class="hud"><div class="who">${avatarSVG(r, 52)}<div><b>${esc(S.name)}</b> spillede ${r.name}, ${r.age} år<br><span>Årsregnskab · klasse ${esc(S.klass)}</span></div></div></header>
  <main class="stage">
    <section class="card hero"><span class="lvl">Din profil</span><h2>${pn}</h2><p>${pt}</p>
      <div class="kpis">
        <div><span>Opsparing</span><b>${kr(S.savings)}</b><small>${S.savings >= r.goal.amount ? 'Mål nået' : `Mangler ${kr(r.goal.amount - S.savings)}`} (${esc(r.goal.name.toLowerCase())})</small></div>
        <div><span>Saldo på kontoen</span><b>${kr(S.saldo)}</b></div>
        <div><span>Trivsel</span><b>${S.trivsel} / 100</b></div>
        <div><span>Gæld</span><b class="${debtTotal() ? 'neg' : ''}">${kr(debtTotal())}</b><small>Renter og gebyrer betalt: ${kr(S.interestPaid)}</small></div>
      </div></section>
    <section class="card"><h3>Hvor blev pengene af?</h3>${donut(entries)}</section>
    <section class="card"><h3>Opsparing måned for måned</h3>
      <div class="bars">${S.log.map(l => `<div class="b"><i style="height:${l.savings / maxS * 100}%"></i><span>${MONTHS[l.m - 1].slice(0, 3)}</span></div>`).join('')}<div class="goal" style="bottom:${r.goal.amount / maxS * 100}%"><span>Mål ${kr(r.goal.amount)}</span></div></div></section>
    <section class="card paper"><h3>Årets indtægter</h3><table class="slip">
      <tr><td>Bruttoløn</td><td>${kr(S.inc.gross)}</td></tr><tr><td>SU</td><td>${kr(S.inc.su)}</td></tr>
      <tr><td>AM-bidrag</td><td>−${kr(S.inc.am)}</td></tr><tr><td>A-skat</td><td>−${kr(S.inc.tax)}</td></tr>
      <tr><td>Andre indtægter (gaver, salg, penge tilbage)</td><td>${kr(S.inc.other)}</td></tr>
      <tr><td>Renter på opsparing</td><td>${kr(S.interestEarned)}</td></tr>
      <tr class="tot"><td>Udbetalt løn og SU i alt</td><td>${kr(S.inc.net)}</td></tr></table>
      <p class="hint">Skatten, du har betalt, er med til at betale skoler, sygehuse, veje og SU.${S.loot.spent ? ` Du brugte ${kr(S.loot.spent)} på loot boxes og fik den sjældne skin ${S.loot.won} gang${S.loot.won === 1 ? '' : 'e'}.` : ''}</p></section>
    <section class="card"><h3>Din logbog</h3><ol class="logbook">${S.log.map(l => `<li><b>${MONTHS[l.m - 1]}</b> · saldo ${kr(l.saldo)} · opsparing ${kr(l.savings)} · trivsel ${l.trivsel}<p>${esc(l.reflection)}</p></li>`).join('')}</ol></section>
    <section class="card"><h3>Til eftertanke</h3><ol class="q"><li>Hvorfor er udbetalt løn mindre end bruttoløn?</li><li>Nævn en fast og en variabel udgift fra dit spil.</li><li>Hvad skete der, da du fik en uforudset udgift, og hvad ville du gøre anderledes?</li><li>Hvad har du lært, som du vil bruge, når du selv får løn?</li></ol>
      <div class="row"><button class="btn" data-act="copy">Kopiér resultat til læreren</button><button class="btn ghost" data-act="print">Print</button><button class="btn ghost" data-act="menu">Til forsiden</button><span id="err" class="err"></span></div></section>
  </main>`;
  window.scrollTo({ top: 0 });
}
function summaryText() {
  const r = roleOf(S), [pn] = profile();
  return [`Egne Penge – ${S.name}, klasse ${S.klass}`, `Rolle: ${r.name}, ${r.age} år (niveau ${r.level})`, `Profil: ${pn}`,
    `Opsparing: ${kr(S.savings)} af ${kr(r.goal.amount)} (${r.goal.name})`, `Saldo: ${kr(S.saldo)} · Gæld: ${kr(debtTotal())} · Renter og gebyrer: ${kr(S.interestPaid)}`, `Trivsel: ${S.trivsel}/100`,
    'Forbrug: ' + Object.entries(S.totals).filter(e => e[1] > 0).map(e => `${CATS[e[0]]} ${kr(e[1])}`).join(', '),
    '', 'Logbog:', ...S.log.map(l => `${MONTHS[l.m - 1]}: ${l.reflection}`)].join('\n');
}

/* ---------- Styring ---------- */
function render() {
  if (!S) return screenStart();
  if (S.month > 12) return screenEnd();
  if (!S.cur) startMonth();
  [screenPay, screenBudget, screenChoices, screenEvent, screenLedger][S.phase]();
}

app.addEventListener('click', e => {
  const roleBtn = e.target.closest('[data-role]');
  if (roleBtn) { pickRole = roleBtn.dataset.role; app.querySelectorAll('.role').forEach(b => b.classList.toggle('sel', b === roleBtn)); return; }
  const t = e.target.closest('[data-act]'); if (!t) return;
  const a = t.dataset.act;
  if (a === 'new') {
    const nm = document.getElementById('nm').value.trim(), kl = document.getElementById('kl').value.trim();
    if (!nm) { document.getElementById('err').textContent = 'Skriv dit navn øverst først.'; document.getElementById('nm').focus(); return; }
    try { localStorage.setItem('egnepenge.klasse', kl); } catch (x) { /* ingen lager */ }
    S = newGame(nm, kl, pickRole); startMonth(); save(); render();
  }
  else if (a === 'load') { S = store.all()[t.dataset.id]; render(); }
  else if (a === 'del') { const row = t.closest('.save'); if (t.dataset.sure) { store.del(t.dataset.id); screenStart(); } else { t.dataset.sure = '1'; t.textContent = 'Tryk igen for at slette'; row.classList.add('danger'); } }
  else if (a === 'menu') { if (S) save(); S = null; screenStart(); window.scrollTo({ top: 0 }); }
  else if (a === 'paid') doPay();
  else if (a === 'budget') doBudget();
  else if (a === 'choose') doChoose(t.dataset.c, +t.dataset.o);
  else if (a === 'tochance') { S.phase = 3; save(); render(); }
  else if (a === 'draw') doDraw();
  else if (a === 'toledger') { S.phase = 4; save(); render(); }
  else if (a === 'cover') doCover(t.dataset.k);
  else if (a === 'next') doNext();
  else if (a === 'copy') { const el = document.getElementById('err'); navigator.clipboard?.writeText(summaryText()).then(() => { el.textContent = 'Kopieret. Indsæt det i en besked til din lærer.'; }, () => { el.textContent = 'Kunne ikke kopiere i denne browser.'; }); }
  else if (a === 'print') { try { window.print(); } catch (x) { document.getElementById('err').textContent = 'Print virker ikke her. Åbn spillet direkte i browseren.'; } }
});
app.addEventListener('input', e => {
  if (e.target.matches('[data-v]')) updateSum();
  if (e.target.id === 'refl' && S && S.cur) S.cur.reflection = e.target.value;
});
app.addEventListener('change', e => {
  if (e.target.matches('[data-fx]')) {
    const n = e.target.dataset.fx;
    S.cur.budget = readBudget();
    if (e.target.checked) delete S.off[n]; else S.off[n] = true;
    save(); screenBudget();
  }
});

render();
}
