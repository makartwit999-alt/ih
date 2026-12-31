/* Вышмат: независимые решения и ответы варианта 6, полученные вручную */
'use strict';
module.exports = ({ answer, fail, checkBuild, count }) => {
  const { F, eq, add, mul, sub, cmp, plain, txt } = T;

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

  /* «≤» и «≥» → «=»: в примере условие выполнено, а верный знак — тот, при котором новая переменная больше нуля */
  function sign(w, s) {
    const { p, i, x } = s.figure, c = p.cons[i], left = c.a[0] * x[0] + c.a[1] * x[1], ok = s.go.options.map(o => o.ok);
    if (x.some(q => q < 0) || (c.op === 'le' ? left >= c.b : left <= c.b)) fail(w, `в примере (${x}) условие не выполнено с запасом: слева ${left}, справа ${c.b}`);
    if (ok[0] !== c.b - left > 0 || ok[1] !== left - c.b > 0) fail(w, `неверный знак: слева ${left}, справа ${c.b}`);
    const [why] = T.nots(s.go), minus = '−' + Math.abs(c.b - left);
    if (T.nots(s.go).length !== 1 || !plain(why[1]).includes(`= ${minus}, ведь`)) fail(w, `не объяснено, почему не подходит другой знак: ${plain(why ? why[1] : '')}`);
    count();
  }

  return {
    independent,
    step: (w, s) => { if (s.tag === 'canon') sign(w, s); },
    skip: where => where.startsWith('count/'), // там «0 = 5» показано нарочно: у системы нет решений
    odd: q => /Так не бывает/.test(q), // то же в тексте урока
    /* Вариант 6 — те же ответы, что получены вручную */
    last: ids => {
      const V = T.variant6;
      const want = (id, p, list) => { if (!ids.includes(id)) return; const b = T.tasks[id].build(p); checkBuild(id, 'вариант 6', 0, b); const a = Object.values(answer(b)).map(txt).join(' '); if (a !== list) fail('вариант 6 ' + id, `получили ${a}, ждали ${list}`); };
      want('gauss', V.gauss, '16/3 −13/3 −23/3');
      want('jordan', V.gauss, '16/3 −13/3 −23/3');
      want('lp1', V.lp, '0 4/5 28/5 0');
      want('lp2', V.lp, '0 8/3 16/3');
      want('tr1', V.tr, '0 2 1 2 0 1 0 0 4 51');
      want('tr2', V.tr, '1 2 0 1 0 2 0 0 4 50');
    },
  };
};
