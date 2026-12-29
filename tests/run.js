/* Проверка всех задач тренажёра: node tests/run.js [сколько задач на уровень] [какие задачи через запятую]
   1) каждое показанное равенство верно; 2) ответы сверяются независимым способом;
   3) подсветка ссылается на существующие клетки; 4) верный ответ принимается, испорченный — нет;
   5) у каждого числа есть происхождение: расчёт, шаг, где оно посчитано, расчёт до упражнения или условие;
   6) верны все равенства в текстах уроков, теории и шпаргалки. */
'use strict';
globalThis.window = globalThis;
const path = require('path');
for (const f of ['core', 'spec', 'tasks-base', 'tasks-matrix', 'tasks-lp', 'tasks-transport', 'boards', 'figures', 'lessons', 'theory', 'notes']) require(path.join(__dirname, '../js', f + '.js'));
const { F, eq, add, mul, sub, div, cmp, plain, txt } = T;
const N = +process.argv[2] || 300, only = (process.argv[3] || '').split(',').filter(Boolean);
let checks = 0;
const errors = [];
const fail = (where, msg) => { if (errors.length < 25) errors.push(`${where}: ${msg}`); else throw new Error('Слишком много ошибок:\n' + errors.join('\n')); };

/* Вычислить «8 − 3 · 4/5», «28/5 : 3/5», «6 − (−7 + 3)» точными дробями */
function evaluate(src) {
  const tok = src.replace(/−/g, '-').match(/\d+\/\d+|\d+|[-+·:()]/g) || [];
  if (tok.join('') !== src.replace(/−/g, '-').replace(/\s/g, '')) return null;
  let i = 0;
  const atom = () => {
    const t = tok[i++];
    if (t === '(') { const x = expr(); if (tok[i++] !== ')') throw 0; return x; }
    if (t === '-') return T.neg(atom());
    if (/^\d/.test(t || '')) { const [n, d] = t.split('/'); return F(+n, d ? +d : 1); }
    throw 0;
  };
  const term = () => { let x = atom(); while (tok[i] === '·' || tok[i] === ':') x = tok[i++] === '·' ? mul(x, atom()) : div(x, atom()); return x; };
  const expr = () => { let x = term(); while (tok[i] === '+' || tok[i] === '-') x = tok[i++] === '+' ? add(x, term()) : sub(x, term()); return x; };
  try { const x = expr(); return i === tok.length ? x : null; } catch (e) { return null; }
}
/* Найти в тексте равенства и проверить каждое */
function equalities(where, html) {
  if (where.startsWith('count/')) return; // там «0 = 5» показано нарочно: у системы нет решений
  const text = plain(html.replace(/<sub>.*?<\/sub>/g, '§')) // индексы у букв — не числа
    .replace(/(\d+),(\d+)/g, (_, a, b) => `(${+(a + b)}/${10 ** b.length})`);
  for (const run of text.match(/[−\d(][−\d\s+·:()/=]*=[−\d\s+·:()/=]*[\d)]/g) || []) {
    const sides = run.replace(/(\d): (?=[−\d(])/g, '$1 ; ').split(';').pop().split('=').map(evaluate);
    if (sides.length < 2 || sides.some(x => x === null)) continue;
    checks++;
    if (!sides.every(x => eq(x, sides[0]))) fail(where, `неверное равенство «${run}» в «${text}»`);
  }
}
/* Склейка коротких равенств не должна ломать вложенность тегов и менять сам текст */
function wrapped(where, h) {
  const t = T.tidy(h), open = [];
  for (const [, close, name] of t.matchAll(/<(\/?)([a-z]+)[^>]*>/g)) if (!close) open.push(name); else if (open.pop() !== name) return fail(where, `теги перепутаны: ${t}`);
  if (open.length || plain(t) !== plain(h)) fail(where, `склейка испортила текст: ${t}`);
}
const badText = /undefined|NaN|\[object|null|(^|[\s(])-\d/;
function text(where, ...list) {
  for (const h of list.flat()) {
    if (h === undefined || h === null || h === '') continue;
    if (typeof h !== 'string') { fail(where, 'не строка: ' + JSON.stringify(h)); continue; }
    if (badText.test(plain(h))) fail(where, `мусор в тексте: ${plain(h)}`);
    wrapped(where, h);
    equalities(where, h);
  }
}

/* «≤» и «≥» → «=»: в примере условие выполнено, а верный знак — тот, при котором новая переменная больше нуля */
function sign(w, s) {
  const { p, i, x } = s.figure, c = p.cons[i], left = c.a[0] * x[0] + c.a[1] * x[1], ok = s.go.options.map(o => o.ok);
  if (x.some(q => q < 0) || (c.op === 'le' ? left >= c.b : left <= c.b)) fail(w, `в примере (${x}) условие не выполнено с запасом: слева ${left}, справа ${c.b}`);
  if (ok[0] !== c.b - left > 0 || ok[1] !== left - c.b > 0) fail(w, `неверный знак: слева ${left}, справа ${c.b}`);
  const [why] = T.nots(s.go), minus = '−' + Math.abs(c.b - left);
  if (T.nots(s.go).length !== 1 || !plain(why[1]).includes(`= ${minus}, ведь`)) fail(w, `не объяснено, почему не подходит другой знак: ${plain(why ? why[1] : '')}`);
  checks++;
}

function checkBuild(id, lvl, seed, b) {
  const w0 = `${id}/${lvl}/${seed}`;
  text(w0, b.ask);
  if (!b.steps.length) fail(w0, 'нет шагов');
  T.trace(b, id);
  b.steps.forEach((s, i) => {
    const w = `${w0} шаг ${i + 1} «${plain(s.name)}»`, keys = new Set(s.boards.flatMap(T.keysOf)), asks = T.asks(s);
    text(w, s.name, s.say, s.demo, s.rule, s.after, s.go.q, s.go.tell, s.go.hint, (s.go.options || []).flatMap(o => [o.t, o.no]), T.nots(s.go).flat());
    if (['choice', 'pick'].includes(s.go.type) && !s.go.tell) fail(w, 'не сказано, почему этот ответ верный');
    if (s.tag === 'canon') sign(w, s);
    s.boards.forEach(bd => bd.kind === 'lines' && bd.rows.forEach(row => row.forEach(t => typeof t === 'string' && text(w, t))));
    if (s.go.type === 'fill' && !asks.length) fail(w, 'нечего заполнять');
    if (s.go.type !== 'fill' && asks.length) fail(w, 'клетки для ввода в шаге без ввода');
    if (s.go.type === 'choice' && s.go.options.filter(o => o.ok).length !== 1) fail(w, 'должен быть ровно один верный вариант');
    if (s.go.type === 'pick') {
      if (!s.go.targets.length) fail(w, 'нет цели');
      s.go.targets.forEach(t => { if (![...keys].some(k => k.startsWith([s.go.board, ...t].join(':')))) fail(w, 'цель не на доске: ' + t); });
      const bd = s.boards.find(q => q.id === s.go.board);
      if (bd.cells && s.go.bad) bd.cells.forEach((row, r) => row.forEach((_, c) => text(w, s.go.bad(r, c))));
      if (bd.kind === 'simplex') bd.rows.forEach(r => [...r.cells.keys(), 'b'].forEach(c => text(w, s.go.bad(r.key, c))));
    }
    const signs = new Set(s.boards.filter(q => q.signs).flatMap(T.cellsOf).map(([k]) => k)); // плюсы и минусы шахматной доски — не числа
    s.boards.flatMap(T.cellsOf).forEach(([k, c]) => {
      if (c.ask && !c.calc) fail(w, `${k}: нет объяснения`);
      if (c.past) {
        const from = b.steps[c.past.i].boards.flatMap(T.cellsOf).find(([key]) => key === c.past.k);
        if (c.past.i >= i || !from || !from[1].calc || !eq(from[1].v, c.v)) fail(w, `${k}: неверно указан шаг, где посчитано ${txt(c.v)}`);
      }
      if (c.before && (!c.before.c.calc || !eq(c.before.c.v, c.v))) fail(w, `${k}: неверный прежний расчёт числа ${txt(c.v)}`);
      if (c.before && !T.lessonById[c.before.lesson]) fail(w, `${k}: не указан урок, где учат считать ${txt(c.v)}`);
      text(w + ' ' + k, c.note);
      if (!c.calc && !c.past && !c.before && !c.note && !c.hide && !signs.has(k)) fail(w, `${k}: у числа ${txt(c.v)} нет происхождения`);
      if (!c.calc) return;
      const q = c.calc;
      if (!eq(q.v, c.v)) fail(w, `${k}: в клетке ${txt(c.v)}, а в объяснении ${txt(q.v)}`);
      text(w + ' ' + k, q.from, q.ask, q.more, q.traps.map(t => t[1]));
      if (!q.from) q.parts.forEach(p => {
        const x = evaluate(plain(p)); checks++;
        if (!x) fail(w, `${k}: не читается «${plain(p)}»`); else if (!eq(x, c.v)) fail(w, `${k}: «${plain(p)}» ≠ ${txt(c.v)}`);
      });
      (c.refs || []).forEach(([key]) => { if (!keys.has(key)) fail(w, `${k}: подсветка ведёт в пустоту: ${key}`); });
      if (c.cross && !keys.has(c.cross.join(':'))) fail(w, `${k}: вычёркивание ведёт в пустоту`);
    });
  });
  /* Верный ответ принимается, испорченный — нет */
  if (b.final) {
    const cells = new Map(b.final.boards.flatMap(T.cellsOf).filter(([, c]) => c.ask)), get = k => cells.get(k) && cells.get(k).v;
    if (b.final.wrong) {
      const e = b.final.wrong(get);
      if (e) fail(w0, 'верный ответ отвергнут: ' + plain(e));
      for (const k of cells.keys()) {
        const e2 = b.final.wrong(q => (q === k ? add(get(q), 1) : get(q)));
        if (!e2) fail(w0, `испорченный ответ принят (${k})`); else text(w0, e2);
      }
    }
  }
}

/* ---------- Независимые решения ---------- */
const answer = b => Object.fromEntries(b.final.boards.flatMap(T.cellsOf).filter(([, c]) => c.ask).map(([k, c]) => [k, c.v]));
/* ЛП: перебор всех углов многоугольника */
function lpVertices(p) {
  const L = [...p.cons.map(c => [c.a[0], c.a[1], c.b]), [1, 0, 0], [0, 1, 0]], ok = [];
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
    const D = L[i][0] * L[j][1] - L[i][1] * L[j][0]; if (!D) continue;
    const x = [F(L[i][2] * L[j][1] - L[i][1] * L[j][2], D), F(L[i][0] * L[j][2] - L[i][2] * L[j][0], D)];
    if (x.every(q => q.n >= 0) && p.cons.every(c => { const s = add(mul(c.a[0], x[0]), mul(c.a[1], x[1])); return c.op === 'le' ? cmp(s, c.b) <= 0 : cmp(s, c.b) >= 0; })) ok.push(x);
  }
  return ok;
}
/* Транспортная: поток минимальной стоимости (Беллман — Форд) */
function minCostFlow(p) {
  const m = p.s.length, n = p.d.length, S = m + n, E = S + 1, g = [];
  const edge = (a, b, cap, c) => { g.push([a, b, cap, c], [b, a, 0, -c]); };
  p.s.forEach((x, i) => edge(S, i, x, 0)); p.d.forEach((x, j) => edge(m + j, E, x, 0));
  p.cost.forEach((row, i) => row.forEach((c, j) => edge(i, m + j, 1e9, c)));
  let cost = 0;
  for (;;) {
    const dist = Array(E + 1).fill(Infinity), from = Array(E + 1).fill(-1); dist[S] = 0;
    for (let k = 0; k <= E; k++) g.forEach(([a, b, cap, c], i) => { if (cap > 0 && dist[a] + c < dist[b]) { dist[b] = dist[a] + c; from[b] = i; } });
    if (dist[E] === Infinity) return cost;
    let f = Infinity;
    for (let at = E; at !== S; at = g[from[at]][0]) f = Math.min(f, g[from[at]][2]);
    for (let at = E; at !== S; at = g[from[at]][0]) { g[from[at]][2] -= f; g[from[at] ^ 1][2] += f; }
    cost += f * dist[E];
  }
}
const independent = {
  gauss: (p, b) => { const x = T.solve3(p), a = answer(b); return x.every((q, i) => eq(q, a[`f:${i}:0`])); },
  det3: (p, b) => { const [[a, q, c], [d, e, f], [g, h, i]] = p.M; return eq(answer(b)['f:0:0'], a * e * i + q * f * g + c * d * h - c * e * g - q * d * i - a * f * h); },
  inv: (p, b) => { const a = answer(b), n = p.M.length; return p.M.every((row, i) => row.every((_, j) => eq(T.sum(row.map((x, k) => mul(x, a[`f:${k}:${j}`]))), i === j ? 1 : 0))) && n > 1; },
  lp1: (p, b) => { const a = answer(b); return lpVertices(p).some(x => eq(x[0], a['f:0:0']) && eq(x[1], a['f:1:0'])); },
  lp2: (p, b) => { const a = answer(b), best = lpVertices(p).map(x => add(mul(p.c[0], x[0]), mul(p.c[1], x[1]))).reduce((m, z) => (cmp(z, m) > 0 ? z : m)); return eq(best, a['f:2:0']); },
  tr2: (p, b) => minCostFlow(p) === answer(b)['q:0:0'].n,
};
Object.assign(independent, { jordan: independent.gauss, inv2: independent.inv, inv3: independent.inv, invgj: independent.inv });

for (const [id, t] of Object.entries(T.tasks)) {
  if (only.length && !only.includes(id)) continue;
  const L = t.levels ? t.levels.length : 1, count = {};
  for (let lvl = 0; lvl < L; lvl++) for (let i = 0; i < N; i++) {
    const seed = i * 7919 + lvl * 13 + 1, p = t.make(T.rng(seed), lvl), b = t.build(p);
    checkBuild(id, lvl, seed, b);
    count[b.steps.length] = (count[b.steps.length] || 0) + 1;
    if (independent[id] && !independent[id](p, b)) fail(`${id}/${lvl}/${seed}`, 'ответ не совпал с независимым решением: ' + JSON.stringify(p));
  }
  console.log(`${id.padEnd(9)} уровней ${L}, шагов ${Object.keys(count).join('/')}`);
}

/* Вариант 6 — те же ответы, что получены вручную */
const V = T.variant6 || { gauss: { A: [[1, -2, 3], [6, -9, 9], [2, -4, 3]], b: [-9, 2, 5] }, lp: { c: [1, 2], cons: [{ a: [2, 3], op: 'le', b: 8 }, { a: [3, 5], op: 'ge', b: 4 }] }, tr: { s: [3, 3, 4], d: [2, 2, 6], cost: [[7, 3, 9], [1, 6, 2], [7, 6, 8]] } };
const want = (id, p, list) => { const b = T.tasks[id].build(p); checkBuild(id, 'вариант 6', 0, b); const a = Object.values(answer(b)).map(txt).join(' '); if (a !== list) fail('вариант 6 ' + id, `получили ${a}, ждали ${list}`); };
want('gauss', V.gauss, '16/3 −13/3 −23/3');
want('jordan', V.gauss, '16/3 −13/3 −23/3');
want('lp1', V.lp, '0 4/5 28/5 0');
want('lp2', V.lp, '0 8/3 16/3');
want('tr1', V.tr, '0 2 1 2 0 1 0 0 4 51');
want('tr2', V.tr, '1 2 0 1 0 2 0 0 4 50');

/* Тексты уроков, теории и шпаргалки: равенства и вложенность тегов */
if (!only.length || only.includes('texts')) {
  const was = checks, blocks = html => (html.match(/<(p|li|dd)\b[^>]*>.*?<\/\1>/gs) || []).map(q => q.replace(/<sup[^>]*>.*?<\/sup>/g, '§')) // степени и «−1» у обратной — не числа
    .filter(q => !/Так не бывает/.test(q)); // «0 = 5» показано нарочно
  for (const l of T.lessons) text(`урок ${l.id}`, blocks(l.body()));
  text('шпаргалка', blocks(T.notes()));
  console.log(`тексты: уроков ${T.lessons.length}, равенств ${checks - was}`);
}

if (errors.length) { console.error('\nОШИБКИ:\n' + errors.join('\n')); process.exit(1); }
console.log(`\nВсё верно. Проверено равенств: ${checks}.`);
