/* Описание «досок» (матриц, таблиц, строчек с вычислениями) — только данные, без вёрстки.
   Клетка: { v, ask, calc, refs, … }. ask — её вписывает ученик, calc — откуда число,
   refs — какие клетки подсветить: [ключ, маркер 'a' | 'b' | 'c'].
   Ключ клетки: «доска:строка:столбец». */
(T => {
  'use strict';
  const { F, num, v, ROM, isZ, abs, eq } = T;

  T.cell = (value, calc, refs = [], extra = {}) => ({ v: F(value), calc, refs, ask: true, ...extra });
  /* То же, но число вписано заранее */
  T.auto = (value, calc, refs = [], extra = {}) => ({ v: F(value), calc, refs, ...extra });

  T.matrix = (id, M, o = {}) => ({
    kind: 'matrix', id, ...o,
    cells: M.map((line, r) => line.map((x, c) => ({ v: F(x), ...(o.cell ? o.cell(r, c, F(x)) : null) }))),
  });

  /* Пояснение к числу, которое стоит в условии: считать нечего, но сказать об этом нужно */
  T.noteGiven = () => 'Это число дали в условии. Вычислять его не нужно.';
  /* Числа, которые дали только для проверки: «x₁ = 0, x₂ = 4» */
  T.trial = xs => xs.map((x, i) => `${v('x', i + 1)} = ${num(x)}`).join(', ');
  T.trialBoard = (xs, title, where) => T.lines('x', xs.map((x, i) => [`${v('x', i + 1)} = `, T.auto(x)]), { title,
    note: r => `Это число придумал тренажёр, чтобы было что проверять. Его не вычисляют. Везде, где ${where} стоит ${v('x', +r + 1)}, пишем ${num(xs[r])}.` });

  /* Строчки с вычислениями: каждая — массив из текста и клеток */
  T.lines = (id, rows, o = {}) => ({ kind: 'lines', id, rows, ...o });
  /* Таблица с заголовками: head — названия столбцов, в строке клетки или { text } — название строки.
     at — как назвать строку по числу в её первой клетке: «при цене 20» */
  T.grid = (id, head, rows, o = {}) => ({ kind: 'grid', id, head, cells: rows, ...o });
  /* Текст, который откроется только после того, как решена клетка [r, c] */
  T.later = (r, c, html, hold = '…') => ({ after: [r, c], html, hold });
  /* «верно» или «неверно» в конце строчки; пока шаг не решён — знак вопроса */
  T.verdict = ok => T.later('-', '-', ok ? ' — <b class="ok">верно</b>' : ' — <b class="off">неверно</b>', '?');

  /* Система уравнений или неравенств */
  T.system = (id, A, b, o = {}) => ({
    kind: 'system', id, rel: A.map(() => '='), vars: A[0].map((_, i) => v('x', i + 1)), ...o,
    A: A.map(row => row.map(x => F(x))), b: b.map(x => F(x)),
  });

  /* Член уравнения: «− 2x₂», «+ x₃», «x₁» */
  T.term = (x, name, first) => {
    x = F(x);
    if (isZ(x)) return '';
    const a = abs(x), k = eq(a, 1) ? '' : num(a);
    return (first ? (x.n < 0 ? '−' : '') : x.n < 0 ? '− ' : '+ ') + k + name;
  };
  T.linear = (coef, names) => {
    let out = '';
    coef.forEach((x, i) => {
      const t = T.term(x, names[i], !out);
      if (t) out += (out ? ' ' : '') + t;
    });
    return out || '0';
  };

  T.X = i => v('x', i);
  /* «в I строке», «во II строке» */
  T.inRow = (i, cap) => (i === 1 ? (cap ? 'Во' : 'во') : cap ? 'В' : 'в') + ` ${ROM[i]} строке`;
  /* «в 1-м уравнении», «во 2-м уравнении» */
  T.inEq = (i, cap) => (i === 1 ? (cap ? 'Во' : 'во') : cap ? 'В' : 'в') + ` ${i + 1}-м уравнении`;

  /* Шаг решения. go.type: 'fill' — вписать клетки с ask, 'pick' — ткнуть в клетку или строку,
     'choice' — выбрать ответ, 'read' — просто прочитать. */
  T.step = o => ({ go: { type: 'fill' }, say: [], boards: [], ...o });

  /* Все клетки доски с их ключами */
  T.cellsOf = board => {
    const out = [];
    const put = (key, c) => { if (c && typeof c === 'object' && c.v !== undefined && !c.after) out.push([key, c]); };
    if (board.kind === 'lines') board.rows.forEach((row, r) => {
      let i = 0;
      row.forEach(t => { if (typeof t === 'object' && !t.after) put(`${board.id}:${r}:${i++}`, t); });
    });
    else if (board.kind === 'transport') {
      board.cells.forEach((row, r) => row.forEach((c, k) => {
        put(`${board.id}:${r}:${k}:x`, c.x);
        put(`${board.id}:${r}:${k}:d`, c.d);
      }));
      (board.u || []).forEach((c, r) => put(`${board.id}:u:${r}`, c));
      (board.vv || []).forEach((c, k) => put(`${board.id}:v:${k}`, c));
    } else if (board.kind === 'simplex') {
      board.rows.forEach(row => {
        row.cells.forEach((c, k) => put(`${board.id}:${row.key}:${k}`, c));
        put(`${board.id}:${row.key}:b`, row.b);
        put(`${board.id}:${row.key}:q`, row.q);
      });
    } else if (board.cells) board.cells.forEach((row, r) => row.forEach((c, k) => put(`${board.id}:${r}:${k}`, c)));
    return out;
  };
  /* Все ключи, которые доска показывает: нужно тестам, чтобы подсветка не ссылалась в пустоту */
  T.keysOf = b => {
    const keys = T.cellsOf(b).map(([k]) => k), put = (...p) => keys.push([b.id, ...p].join(':'));
    if (b.kind === 'system') b.A.forEach((row, r) => { row.forEach((_, c) => put(r, c)); put(r, row.length); });
    if (b.kind === 'simplex') b.rows.forEach(r => { put(r.key, 'n'); if (r.q && r.q.dash) put(r.key, 'q'); });
    if (b.kind === 'transport') {
      b.cells.forEach((row, r) => row.forEach((_, c) => { put(r, c); put(r, c, 'c'); }));
      b.s.forEach((_, r) => put('s', r)); b.d.forEach((_, c) => put('d', c));
    }
    return keys;
  };
  /* Одна и та же таблица на разных шагах называется то «было», то «стало» */
  const FLOW = { gauss: 'mn', jordan: 'mn', elim: 'mn', invgj: 'mn', lp1: 'tn', lp2: 'tn', pivot: 'tn', choose: 'tn', wrow: 'tn', zrow: 'tn', tr1: 'tn', tr2: 'tn', pot: 'tn', delta: 'tn', cycle: 'tn' };
  /* Число без своего расчёта получает past — где оно посчитано раньше: { i: шаг, k: ключ, c: клетка }.
     Совпадать должны и место в таблице, и значение, поэтому чужого объяснения число не получит.
     Строчки («lines») на каждом шаге свои, для них место задают метки: tag у расчёта, was у повтора.
     asOf: 1 у доски — она показывает таблицу, какой та была ещё на шаг раньше.
     note у доски или у всей задачи — что сказать о числах, которые не вычисляли: их дали в условии. */
  T.trace = (B, id) => {
    const past = new Map(), flow = FLOW[id] || '';
    const find = (pos, lim) => { const q = (past.get(pos) || []).filter(x => x.at <= lim); return q.length ? q[q.length - 1].src : null; };
    B.steps.forEach((s, i) => {
      const now = [];
      s.boards.forEach(b => T.cellsOf(b).forEach(([k, c]) => {
        const fam = flow.includes(b.id) ? '*' : b.id, pos = b.kind === 'lines' ? null : fam + k.slice(b.id.length);
        const lim = i - 1 - (b.asOf || 0);
        if (c.calc) {
          const was = c.quiet && find(pos, lim);
          if (was && eq(was.c.v, c.v)) return;
          if (pos) now.push([pos, { i, k, c }]);
          if (c.tag) now.push(['#' + c.tag, { i, k, c }]);
          return;
        }
        const from = c.was || (c.src ? [fam, ...c.src].join(':') : pos), was = from && find(from, lim);
        if (was && eq(was.c.v, c.v)) c.past = was;
        else if (!c.note && !c.before) { const say = b.note || (pos && B.note); if (say) c.note = say(...k.split(':').slice(1)); }
        if (c.src) now.push([pos, was]);
      }));
      now.forEach(([p, src]) => past.set(p, [...(past.get(p) || []), { at: i, src }]));
    });
    return B;
  };
  /* Упражнение на один кусок решения начинается с середины. Числам, посчитанным до него, оставляем их расчёт:
     before — { c: клетка с расчётом, lesson: урок, где учат такому шагу }. Вызывать на всём решении, до отбора шагов.
     lessons — { метка шага: урок } */
  T.early = (steps, id, lessons) => {
    T.trace({ steps }, id);
    steps.forEach(s => s.boards.forEach(b => T.cellsOf(b).forEach(([, c]) => {
      if (c.past) { c.before = { c: c.past.c, lesson: lessons[steps[c.past.i].tag] }; delete c.past; }
    })));
  };
  /* Почему остальные варианты не подходят: пары [вопрос, ответ].
     У выбора это no (и, если вопрос звучит иначе, why) неверных вариантов, у «нажми на клетку» — готовый список not */
  T.nots = g => (g.type === 'choice' ? g.options.filter(o => !o.ok && o.no).map(o => [o.why || `Почему не «${o.t}»?`, o.no]) : g.not || []);
  T.asks = step => step.boards.flatMap(T.cellsOf).filter(([, c]) => c.ask);
  T.explained = step => step.boards.flatMap(T.cellsOf).filter(([, c]) => c.calc && !c.quiet);
})(window.T);
