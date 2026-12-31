/* Проверка всех задач тренажёра: node tests/run.js math|micro [сколько задач на уровень] [часть]
   Часть — «2/6» (вторая шестая доля задач) или названия задач через запятую; texts — только тексты.
   1) каждое показанное равенство верно; 2) ответы сверяются независимым способом (math.js, micro.js);
   3) подсветка ссылается на существующие клетки; 4) верный ответ принимается, испорченный — нет;
   5) у каждого числа есть происхождение: расчёт, шаг, где оно посчитано, расчёт до упражнения или условие;
   6) верны все равенства в текстах уроков, теории и шпаргалки; 7) ссылки ведут на настоящие уроки,
   баллы сходятся, пробный экзамен собирается с любыми числами; 8) страницы тренажёров не разошлись. */
'use strict';
globalThis.window = globalThis;
const fs = require('fs'), path = require('path'), course = process.argv[2], file = { math: 'index.html', micro: 'micro.html' }[course];
if (!file) { console.error('Какой тренажёр: math или micro?'); process.exit(2); }
/* Берём те же файлы и в том же порядке, что и страница; те, кому нужен браузер, пропускаем */
const page = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
for (const [, f] of page.matchAll(/<script src="([^"]+)"/g)) if (!/\/(logo|player|exam|progress|app)\.js$/.test(f)) require(path.join(__dirname, '..', f));
const { F, eq, add, mul, sub, div, cmp, plain, txt } = T;
const N = +process.argv[3] || 300, part = process.argv[4] || '', share = /^(\d+)\/(\d+)$/.exec(part), only = share ? [] : part.split(',').filter(Boolean);
/* Какие задачи проверяет этот запуск; тексты достаются первой доле */
const mine = Object.keys(T.tasks).filter((id, i) => (share ? i % share[2] === share[1] - 1 : !only.length || only.includes(id))), texts = share ? share[1] === '1' : !only.length || only.includes('texts');
let checks = 0;
const errors = [];
const fail = (where, msg) => { if (errors.length < 25) errors.push(`${where}: ${msg}`); else throw new Error('Слишком много ошибок:\n' + errors.join('\n')); };

/* 0,5 → (5/10) */
const whole = s => s.replace(/(\d+),(\d+)/g, (_, a, b) => `(${+(a + b)}/${10 ** b.length})`);
/* Вычислить «8 − 3 · 4/5», «28/5 : 3/5», «6 − (−7 + 3)», «−2 · 0,5» точными дробями */
function evaluate(src) {
  src = whole(src);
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
  if (own.skip && own.skip(where)) return;
  const text = whole(plain(html.replace(/<sub>.*?<\/sub>/g, '§'))); // индексы у букв — не числа
  for (const m of text.matchAll(/[−\d(][−\d\s+·:()/=]*=[−\d\s+·:()/=]*[\d)]/g)) {
    const run = m[0];
    if (/^[A-Za-z]/.test(text.slice(m.index + run.length)) || (run[0] === '−' && /[A-Za-z§)]\s*$/.test(text.slice(0, m.index)))) continue; // «245 = 7P» — уравнение, а не равенство чисел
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

function checkBuild(id, lvl, seed, b) {
  const w0 = `${id}/${lvl}/${seed}`;
  text(w0, b.ask);
  if (!b.steps.length) fail(w0, 'нет шагов');
  T.trace(b, id);
  b.steps.forEach((s, i) => {
    const w = `${w0} шаг ${i + 1} «${plain(s.name)}»`, keys = new Set(s.boards.flatMap(T.keysOf)), asks = T.asks(s);
    text(w, s.name, s.say, s.demo, s.rule, s.after, s.go.q, s.go.tell, s.go.hint, (s.go.options || []).flatMap(o => [o.t, o.no]), T.nots(s.go).flat());
    if (['choice', 'pick'].includes(s.go.type) && !s.go.tell) fail(w, 'не сказано, почему этот ответ верный');
    if (own.step) own.step(w, s);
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
const own = require(`./${course}.js`)({ answer, fail, checkBuild, count: () => { checks++; } }), independent = own.independent;
for (const id of mine) {
  const t = T.tasks[id];
  const L = t.levels ? t.levels.length : 1, count = {};
  for (let lvl = 0; lvl < L; lvl++) for (let i = 0; i < N; i++) {
    const seed = i * 7919 + lvl * 13 + 1, p = t.make(T.rng(seed), lvl), b = t.build(p);
    checkBuild(id, lvl, seed, b);
    count[b.steps.length] = (count[b.steps.length] || 0) + 1;
    if (independent[id] && !independent[id](p, b)) fail(`${id}/${lvl}/${seed}`, 'ответ не совпал с независимым решением: ' + JSON.stringify(p));
  }
  console.log(`${id.padEnd(9)} уровней ${L}, шагов ${Object.keys(count).join('/')}`);
}

/* Тексты уроков, теории и шпаргалки: равенства и вложенность тегов */
if (own.last) own.last(mine);
if (texts) {
  const was = checks, blocks = html => (html.match(/<(p|li|dd)\b[^>]*>.*?<\/\1>/gs) || []).map(q => q.replace(/<sup[^>]*>.*?<\/sup>/g, '§')) // степени и «−1» у обратной — не числа
    .filter(q => !own.odd || !own.odd(q));
  for (const l of T.lessons) text(`урок ${l.id}`, blocks(l.body()));
  text('шпаргалка', blocks(T.notes()));

  const C = T.course, X = C.exam, sum = (list, f) => list.reduce((s, q) => s + f(q), 0), real = id => T.lessonById[id], said = (where, ...list) => text(where, list.flat().filter(Boolean).map(s => T.tx(s)));
  /* Числа, с которых начинаются разборы: каждая такая задача решается и сходится с независимым решением */
  for (const l of T.lessons) for (const x of l.tasks) if (x.fixed) {
    const b = T.tasks[x.task].build(x.fixed);
    checkBuild(x.task, `урок ${l.id}`, 0, b);
    if (independent[x.task] && !independent[x.task](x.fixed, b)) fail(`урок ${l.id}`, 'ответ не совпал с независимым решением');
  }
  /* Теория: у вопроса с выбором один верный ответ, у остальных сказано, почему они не подходят */
  for (const q of T.theory.quiz.list) {
    said('вопрос по теории', q.q, q.tell, (q.options || []).flatMap(o => (o.ok ? [o.t] : [o.no])), q.lines, (q.items || []).flatMap(o => (o[1] ? [o[0], o[2]] : [o[2]]))); // в неверных вариантах равенства и должны быть неверными
    if (q.type === 'one' && (q.options.filter(o => o.ok).length !== 1 || q.options.some(o => !o.ok && !o.no))) fail('вопрос по теории', plain(q.q));
  }
  /* Билет и экзамен: баллы в сумме дают полный балл, уроки существуют */
  if (sum(C.jobs, q => q[1]) !== C.full) fail('билет', 'баллы не сходятся');
  for (const [n, pts, a, b] of C.jobs) if (!real(a) || !real(b) || real(a).i > real(b).i || real(b).exam !== pts) fail('билет', `номер ${n}: не тот урок или баллы`);
  if (sum(X.parts, q => q.pts) + C.theory !== C.full) fail('экзамен', 'баллы не сходятся');
  for (const q of X.parts) if (!real(q.lesson) || !T.tasks[q.task] || real(q.lesson).exam !== q.pts) fail('экзамен', `номер ${q.n}: не тот урок, задача или баллы`);
  for (let seed = 1; seed <= 200; seed++) {
    const P = X.make(T.rng(seed));
    for (const q of X.parts) {
      const b = T.tasks[q.task].build(P[q.id]);
      checkBuild(q.task, 'экзамен', seed, b); text('экзамен', typeof q.text === 'function' ? q.text(P[q.id]) : q.text);
      if (independent[q.task] && !independent[q.task](P[q.id], b)) fail(`экзамен ${seed}/${q.id}`, 'ответ не совпал с независимым решением');
    }
    text('лист экзамена', blocks(X.sheet({ P, part: () => '', theory: '', show: () => '' })));
  }
  if (X.test) {
    const list = X.test.bank(), yes = list.filter(q => q[1]).length, least = X.test.size - 3;
    list.forEach(q => said('утверждение', q[1] ? q[0] : '', q[2]));
    if (yes < least || list.length - yes < least || new Set(list.map(q => q[0])).size !== list.length || list.some(q => !q[2])) fail('утверждения', 'не хватает верных или неверных, есть повтор или нет пояснения');
  }
  /* Ссылки внутри текстов */
  const pages = new Set(['start', 'progress', 'exam', 'notes', ...T.topics.map(t => t.id), ...T.lessons.flatMap(l => [l.id, `${l.id}-see`, `${l.id}-do`])]);
  let links = 0;
  for (const h of [...T.lessons.map(l => l.body()), T.notes(), JSON.stringify(T.theory), JSON.stringify(C)]) for (const [, to] of h.matchAll(/href=\\?"#([\w-]+)/g)) { links++; if (!pages.has(to)) fail('ссылка', `#${to} никуда не ведёт`); }
  /* Страницы отличаются только названием, описанием, местом хранения и файлами предмета */
  const bare = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/<title>.*?<\/title>|<meta name="claude:search"[^>]*>|<h1>.*?<\/h1>|getItem\('[\w-]+'\)|<script src="(math|micro)\/[^"]+"><\/script>\s*/g, '');
  if (bare('index.html') !== bare('micro.html')) fail('страницы', 'общая часть index.html и micro.html разошлась');
  if (!page.includes(`getItem('${C.key}')`)) fail('страница', 'место хранения не то, что в настройках тренажёра');
  console.log(`экзамен: ${200 * X.parts.length} решений, ссылок ${links}`);
  console.log(`тексты: уроков ${T.lessons.length}, равенств ${checks - was}`);
}

if (errors.length) { console.error('\nОШИБКИ:\n' + errors.join('\n')); process.exit(1); }
console.log(`\nВсё верно. Проверено равенств: ${checks}.`);
