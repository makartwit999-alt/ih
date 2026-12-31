/* Микроэкономика: независимые решения. Равновесие ищем подбором цены, излишки — суммой тонких полосок,
   направление сдвига — на многих случайных рынках, а не по правилу из учебника */
'use strict';
module.exports = ({ answer, fail, checkBuild, count }) => {
  const { eq, val, plain, txt } = T;
  const buy = (m, p) => Math.max(0, m.a - m.b * p), sell = (m, p) => Math.max(0, m.d * p - m.c);
  /* Цена, при которой покупают и продают поровну: делим отрезок пополам. gap — насколько продавец получает больше, чем заплатил покупатель */
  const meet = (m, gap = 0) => { let lo = 0, hi = 500; for (let i = 0; i < 200; i++) { const p = (lo + hi) / 2; if (buy(m, p) > sell(m, p + gap)) lo = p; else hi = p; } return (lo + hi) / 2; };
  const near = (x, y) => Math.abs(x - y) < 1e-6 * Math.max(1, Math.abs(y));
  /* Площадь под линией f от p1 до p2 */
  const area = (f, p1, p2, n = 20000) => { let s = 0; const h = (p2 - p1) / n; for (let i = 0; i < n; i++) s += f(p1 + (i + 0.5) * h) * h; return s; };
  const close = (x, y) => Math.abs(x - y) < 0.01 * Math.max(1, Math.abs(y));
  const same = (b, ...want) => { const a = Object.values(answer(b)).map(val); return a.length === want.length && want.every((x, i) => near(a[i], x)); };
  const right = s => plain(s.go.options.find(o => o.ok).t);
  const step = (b, tag) => b.steps.find(s => s.tag === tag);
  /* Все вписываемые числа шага по порядку */
  const nums = (b, tag) => T.asks(step(b, tag)).map(([, c]) => val(c.v));
  const list = (x, want) => x.length === want.length && want.every((q, i) => near(x[i], q));

  /* Эластичность по определению: на сколько процентов меняется количество, если цену изменить на тысячную долю процента */
  const elastic = (m, p) => { const h = p * 1e-5; return ((buy(m, p + h) - buy(m, p - h)) / buy(m, p)) / (2 * h / p); };
  const kind = e => { const x = Math.abs(e); return Math.abs(x - 1) < 1e-6 ? 'Единичной эластичности' : x > 1 ? 'Эластичный' : 'Неэластичный'; };

  /* Куда уходит равновесие, если линии сдвинулись: пробуем много рынков и размеров сдвига. 0 — бывает по-разному */
  const drift = (() => {
    const seen = {};
    return (dD, dS) => seen[`${dD},${dS}`] || (seen[`${dD},${dS}`] = (() => {
      const r = T.rng(5), sign = { p: new Set(), q: new Set() };
      for (let i = 0; i < 400; i++) {
        const m = { a: r.int(100, 300), b: r.int(1, 6), c: r.int(0, 60), d: r.int(1, 6) }, n = { ...m, a: m.a + dD * r.int(5, 60), c: m.c - dS * r.int(5, 60) }, p0 = meet(m), p1 = meet(n);
        sign.p.add(Math.sign(+(p1 - p0).toFixed(6))); sign.q.add(Math.sign(+(buy(n, p1) - buy(m, p0)).toFixed(6)));
      }
      const one = s => { s.delete(0); return s.size === 1 ? [...s][0] : 0; };
      return { p: one(sign.p), q: one(sign.q) };
    })());
  })();
  const WORD = { 1: 'Вырастет', '-1': 'Упадёт', 0: 'Нельзя сказать заранее' };

  const independent = {
    subst: (q, b) => near(nums(b, undefined)[1], q.side === 'D' ? q.n - q.k * q.p : q.k * q.p - q.n),
    solve: (m, b) => same(b, meet(m)),
    perc: (q, b) => near(q.a * (1 + nums(b, undefined)[1] / 100), q.b),
    demand: ({ m, ps }, b) => list(nums(b, 'table'), ps.map(p => m.a - m.b * p)) && ps.every(p => m.a - m.b * p >= 0),
    supply: ({ m, ps }, b) => list(nums(b, 'table'), ps.map(p => m.d * p - m.c)) && sell(m, ps[0]) === 0 && ps.slice(1).every(p => p >= nums(b, 'low')[0] - 1e-9) && near(sell(m, nums(b, 'low')[0]), 0) && sell(m, nums(b, 'low')[0] + 1) > 0,
    ends: ({ m }, b) => { const [q0, K] = nums(b, 'D'), [lo] = nums(b, 'S'); return near(q0, buy(m, 0)) && near(buy(m, K), 0) && buy(m, K - 0.5) > 0 && near(sell(m, lo), 0) && sell(m, lo + 0.5) > 0; },
    total: ({ a, b: k }, b) => { const [A, B] = Object.values(answer(b)).map(val); return [1, 2, 3].every(p => near(A - B * p, a[0] - k[0] * p + a[1] - k[1] * p)); },
    equil: ({ m }, b) => { const p = meet(m); return same(b, p, buy(m, p)); },
    gap: ({ m, p }, b) => { const D = buy(m, p), S = sell(m, p), e = meet(m); return right(step(b, 'name')) === (D > S ? 'Дефицит' : 'Избыток') && right(step(b, 'move')) === (e > p ? 'Вырастет' : 'Упадёт') && list(nums(b, 'sizes'), [Math.abs(D - S), Math.min(D, S)]); },
    /* Рынок сам идёт к равновесию, но не дальше разрешённой цены */
    limit: ({ m, kind: k, x }, b) => { const e = meet(m), p = k === 'top' ? Math.min(e, x) : Math.max(e, x), D = buy(m, p), S = sell(m, p); return same(b, D, S, Math.min(D, S)) && right(step(b, 'does')).startsWith(near(p, e) ? 'Да' : 'Нет'); },
    move: ({ m, side, by }, b) => { const n = side === 'D' ? { ...m, a: m.a + by } : { ...m, c: m.c - by }, p = meet(n); return same(b, p, buy(n, p)) && list(nums(b, 'delta'), [p - meet(m), buy(n, p) - buy(m, meet(m))]); },
    shift: (z, b) => {
      const ok = right(b.steps[0]);
      if (z.still !== undefined) return ok === 'Линии стоят на месте';
      const d = T.events.EVENTS[z.g][z.s][z.i][1];
      return ok === `${z.s === 'D' ? 'Спрос' : 'Предложение'} ${d > 0 ? 'вырос' : 'упал'}${z.s === 'D' ? '' : 'о'}`.replace('выросо', 'выросло').replace('упало', 'упало');
    },
    where: ({ g, list: ev }, b) => {
      const d = { D: 0, S: 0 }; ev.forEach(e => { d[e.s] = T.events.EVENTS[g][e.s][e.i][1]; });
      const w = drift(d.D, d.S);
      return right(step(b, 'P')) === WORD[w.p] && right(step(b, 'Q')) === WORD[w.q];
    },
    elper: (z, b) => { const x = z.p ? z.p[1] / z.p[0] - 1 : z.s * z.x / 100, y = z.q ? z.q[1] / z.q[0] - 1 : -z.s * z.y / 100; return near(nums(b, 'E')[0], y / x) && right(step(b, 'type')) === kind(y / x); },
    elpoint: ({ m, p }, b) => close(val(Object.values(answer(b))[0]), elastic(m, p)) && right(step(b, 'type')) === kind(+elastic(m, p).toFixed(6)),
    rev: ({ m, p }, b) => { const R = p.map(x => x * buy(m, x)); return near(nums(b, 'r0')[1], R[0]) && near(nums(b, 'r1')[1], R[1]) && right(step(b, 'cmp')) === ((R[1] > R[0]) === (p[1] > p[0]) ? 'Неэластичный' : 'Эластичный'); },
    /* Совет «поднять или снизить» проверяем делом: сдвигаем цену и смотрим на выручку */
    el: ({ m, p }, b) => { const R = x => x * buy(m, x), h = 0.01, a = Object.values(answer(b)).map(val), ok = right(step(b, 'adv')); return close(a[0], elastic(m, p)) && near(a[1], R(p)) && ok === (R(p + h) > R(p) + 1e-9 ? 'Поднять' : R(p - h) > R(p) + 1e-9 ? 'Снизить' : 'Оставить как есть'); },
    arc: ({ p, q }, b) => { const mid = (x, y) => (y - x) / ((x + y) / 2), e = mid(...q) / mid(...p); return same(b, e) && right(step(b, 'type')) === kind(+e.toFixed(9)); },
    cross: (z, b) => { const e = nums(b, 'E')[0], ok = right(step(b, 'type')); return ok === (z.inc ? (e < 0 ? 'Товар низшей категории' : e < 1 ? 'Товар первой необходимости' : 'Предмет роскоши') : e > 0 ? 'Заменяют друг друга' : e < 0 ? 'Их берут вместе' : 'Никак не связаны'); },
    taxeq: ({ m, t }, b) => same(b, meet(m, -t)),
    burden: ({ m, t }, b) => { const p = meet(m), pd = meet(m, -t); return same(b, pd - p, p - (pd - t)) && right(step(b, 'why')).startsWith(pd - p > t / 2 ? 'Покупатели' : 'Продавцы'); },
    tax: ({ m, t }, b) => { const pd = meet(m, -t); return same(b, pd, pd - t, buy(m, pd), t * buy(m, pd)); },
    subs: ({ m, t }, b) => { const pd = meet(m, t); return same(b, pd, pd + t, buy(m, pd), t * buy(m, pd)); },
    cs: ({ m, p }, b) => close(val(Object.values(answer(b))[0]), area(x => buy(m, x), p, 500)),
    ps: ({ m, p }, b) => close(val(Object.values(answer(b))[0]), area(x => sell(m, x), 0, p)),
    /* Потери — это то, чего не хватает до прежней общей выгоды */
    loss: ({ m, t }, b) => {
      const p = meet(m), pd = meet(m, -t), ps = pd - t, [x, y, z] = Object.values(answer(b)).map(val);
      const was = area(q => buy(m, q), p, 500) + area(q => sell(m, q), 0, p), c = area(q => buy(m, q), pd, 500), s = area(q => sell(m, q), 0, ps);
      return close(x, c) && close(y, s) && Math.abs(z - (was - c - s - t * buy(m, pd))) < 0.02 * Math.max(1, was / 100);
    },
  };

  const PIES = T.pies;
  return {
    independent,
    /* У всех вариантов ответа, кроме верного, сказано, почему они не подходят */
    step: (w, s) => { if (s.go.type === 'choice') { if (T.nots(s.go).length !== s.go.options.length - 1) fail(w, 'не у всех неверных вариантов сказано, почему они не подходят'); count(); } },
    /* Рынок пирожков из уроков: ответы посчитаны вручную */
    last: ids => {
      /* «Сложнее» — это другие задачи, а не те же самые. Плюс в предложении бывает только там и там, где ему учат */
      const UP = ['subst', 'solve', 'equil', 'gap', 'limit', 'move', 'taxeq', 'tax', 'subs'];
      for (const id of ids) {
        const t = T.tasks[id];
        if (!t.levels) continue;
        const [easy, hard] = [0, 1].map(lvl => Array.from({ length: 150 }, (_, i) => t.make(T.rng(i * 104729 + 7), lvl)));
        const key = p => JSON.stringify({ ...p, g: 0, m: p.m && { ...p.m, g: 0 } }), seen = new Set(easy.map(key)), up = p => (p.m || p).c < 0 || p.n < 0;
        if (id !== 'rev' && hard.some(p => seen.has(key(p)))) fail('уровни ' + id, 'одна и та же задача на обоих уровнях'); // у выручки второй уровень включает первый
        if (easy.some(up) || hard.some(up) !== UP.includes(id) || (UP.includes(id) && hard.every(up))) fail('уровни ' + id, 'плюс в предложении не там, где нужно');
        count();
      }
      const want = (id, p, need) => { if (!ids.includes(id)) return; const b = T.tasks[id].build({ m: PIES, ...p }); checkBuild(id, 'пирожки', 0, b); const a = Object.values(answer(b)).map(txt).join(' '); if (a !== need) fail('пирожки ' + id, `получили ${a}, ждали ${need}`); };
      want('equil', {}, '30 60');
      want('limit', { kind: 'top', x: 20 }, '80 20 20');
      want('limit', { kind: 'floor', x: 40 }, '40 100 40');
      want('limit', { kind: 'top', x: 40 }, '60 60 60');
      want('move', { side: 'D', by: 30 }, '35 80');
      want('move', { side: 'S', by: -30 }, '35 50');
      want('elpoint', { p: 20 }, '−0,5');
      want('el', { p: 40 }, '−2 1600');
      want('el', { p: 30 }, '−1 1800');
      want('taxeq', { t: 9 }, '36');
      want('burden', { t: 9 }, '6 3');
      want('tax', { t: 9 }, '36 27 48 432');
      want('subs', { t: 9 }, '24 33 72 648');
      want('cs', { p: 30 }, '900');
      want('ps', { p: 30 }, '450');
      want('loss', { t: 9 }, '576 288 54');
    },
  };
};
