/* Матрицы: адреса, умножение, определители, обратная. Метод Гаусса и Гаусса–Жордана. */
(T => {
  'use strict';
  const { F, num, par, raw, fr, ma, mb, mc, v, ROM, cell, auto, lines, later, matrix, step, task, eq, isZ, X, inRow } = T;
  const LV2 = ['Проще', 'Сложнее'], LV3 = ['Лёгкий', 'Как на экзамене', 'С подвохом'];
  const el = (n, i, j) => `<i class="v">${n}<sub>${i + 1}${j + 1}</sub></i>`;
  const A = v('A'), Ai = `${v('A')}<sup>−1</sup>`, AS = `${v('A')}<sup>*</sup>`, E = v('E');
  Object.assign(T, { el, Ainv: Ai, Astar: AS });

  const randM = (r, n, m, lo, hi) => Array.from({ length: n }, () => Array.from({ length: m }, () => r.int(lo, hi)));
  const matmul = (P, Q) => P.map(row => Q[0].map((_, c) => T.sum(row.map((x, k) => T.mul(x, Q[k][c])))));
  const minorOf = (M, i, j) => M.filter((_, r) => r !== i).map(row => row.filter((_, c) => c !== j));
  const det2 = m => T.sub(T.mul(m[0][0], m[1][1]), T.mul(m[0][1], m[1][0]));
  const det3 = m => T.sum(m[0].map((x, j) => T.mul(T.mul(x, j % 2 ? -1 : 1), det2(minorOf(m, 0, j)))));
  const det = m => (m.length === 2 ? det2(m) : det3(m));
  const inverse = M => {
    const d = det(M), n = M.length;
    return M.map((_, i) => M.map((_, j) => {
      const m = minorOf(M, j, i), x = n === 2 ? F(m[0][0]) : det2(m);
      return T.div((i + j) % 2 ? T.neg(x) : x, d);
    }));
  };
  Object.assign(T, { matmul, det, inverse, minorOf });

  /* ---------- Адрес числа ---------- */
  task('addr', {
    name: 'Найди число по адресу', levels: LV2, need: 2,
    make(r, lvl) {
      const n = lvl ? 3 : r.int(2, 3), m = lvl ? 4 : 3;
      const M = randM(r, n, m, -9, 9), q = [];
      while (q.length < 3) {
        const p = [r.int(0, n - 1), r.int(0, m - 1)];
        if (!q.some(x => x[0] === p[0] && x[1] === p[1]) && !(q.length === 0 && p[0] === p[1])) q.push(p);
      }
      return { M, q };
    },
    build({ M, q }) {
      return {
        ask: '<p>Покажи нужные числа в матрице.</p>',
        steps: q.map(([i, j]) => step({
          name: `Где стоит ${el('a', i, j)}?`,
          say: ['Первая цифра внизу — номер строки (считаем сверху), вторая — номер столбца (считаем слева).'],
          boards: [matrix('m', M, { note: (r, c) => `Это число просто записано в таблице, вычислять его не нужно. Его адрес: ${el('a', +r, +c)}.` })],
          go: {
            type: 'pick', board: 'm', targets: [[i, j]],
            bad: (r, c) => (r === j && c === i ? `Это ${el('a', r, c)}: строка и столбец перепутаны. Сначала строка.` : `Это ${el('a', r, c)}: ${r + 1}-я строка, ${c + 1}-й столбец.`),
            hint: `Отсчитай сверху ${i + 1}-ю строку, потом в ней слева ${j + 1}-е число.`,
            tell: `${el('a', i, j)} = ${num(M[i][j])}: ${i + 1}-я строка, ${j + 1}-й столбец.`,
          },
        })),
      };
    },
  });

  /* ---------- Умножение матриц ---------- */
  const mulCell = (P, Q, r, c, a = 'a', b = 'b') => {
    const pairs = Q.map((_, k) => [P[r][k], Q[k][c]]);
    return {
      calc: T.dot(pairs, `${ma('числа строки')} × ${mc('числа столбца')}, всё сложить`, { names: ['Первое на первое', 'Второе на второе', 'Третье на третье'] }),
      refs: Q.flatMap((_, k) => [[`${a}:${r}:${k}`, 'a'], [`${b}:${k}:${c}`, 'c']]),
    };
  };
  const mulStep = (P, Q, o, noteQ = T.noteGiven) => step({
    say: ['Берём строку из первой матрицы и столбец из второй. Первое число умножаем на первое, второе — на второе, результаты складываем.',
      'Номер строки и номер столбца — это и есть место ответа.'],
    rule: `число на месте (строка, столбец) = ${ma('строка первой')} × ${mc('столбец второй')}`,
    boards: [matrix('a', P, { title: 'Первая', note: T.noteGiven }), matrix('b', Q, { title: 'Вторая', sign: '·', note: noteQ }),
      matrix('c', matmul(P, Q), { title: 'Произведение', sign: '=', cell: (r, c) => ({ ask: true, ...mulCell(P, Q, r, c) }) })],
    ...o,
  });
  task('mul', {
    name: 'Умножение матриц', levels: LV2, need: 2,
    make: (r, lvl) => (lvl ? { P: randM(r, 2, 3, -4, 5), Q: randM(r, 3, 2, -4, 5) } : { P: randM(r, 2, 2, -3, 5), Q: randM(r, 2, 2, -3, 5) }),
    build: ({ P, Q }) => ({ ask: '<p>Перемножь матрицы.</p>', steps: [mulStep(P, Q, { name: 'Строка на столбец' })] }),
  });

  /* ---------- Обратная ли? ---------- */
  task('isinv', {
    name: 'Проверка: обратная или нет', levels: LV2, need: 2,
    make(r, lvl) {
      return T.search(r, () => {
        const M = randM(r, 2, 2, -4, 5), d = det(M);
        if (isZ(d) || Math.abs(d.n) > (lvl ? 5 : 1)) return null;
        let B = inverse(M);
        const good = r.next() < 0.5;
        if (!good) {
          const t = r.int(0, 2);
          B = t === 0 ? B.map((row, i) => row.map((x, j) => (i !== j ? T.neg(x) : x)))
            : t === 1 ? B.map((row, i) => row.map((x, j) => (i === j ? B[1 - i][1 - j] : x))) : B.map(row => row.map(x => T.mul(x, 2)));
        }
        return { M, B };
      }, ({ M, B }) => M.flat().filter(x => !x).length < 2 && B.flat().every(x => x.d <= 5));
    },
    build({ M, B }) {
      const P = matmul(M, B), off = P.flatMap((row, i) => row.map((x, j) => [i, j, x])).find(([i, j, x]) => !eq(x, i === j ? 1 : 0)), good = !off;
      return {
        ask: `<p>Даны две матрицы. Верно ли, что вторая обратная к первой?</p>`,
        steps: [mulStep(M, B, { name: 'Перемножаем' }, () => 'Вторую матрицу дали для проверки, вычислять её не нужно. Обратная она или нет, сейчас узнаем.'), step({
          name: 'Сравниваем с единичной',
          say: ['У единичной матрицы на главной диагонали стоят единицы, а на остальных местах — нули.'],
          boards: [matrix('c', P, { title: 'Получилось' }), matrix('e', [[1, 0], [0, 1]], { title: 'Единичная E', note: (r, c) => `Так устроена единичная матрица: на главной диагонали единицы, на остальных местах нули. Это место ${r === c ? 'на диагонали' : 'не на диагонали'}.` })],
          go: { type: 'choice', q: 'Вторая матрица обратная к первой?', options: [{ t: 'Да, обратная', ok: good }, { t: 'Нет', ok: !good }],
            tell: good ? `Все четыре числа такие же, как в ${E}. Значит, это обратная матрица.`
              : `${off[0] ? 'Во' : 'В'} ${off[0] + 1}-й строке и ${off[1] + 1}-м столбце вышло ${num(off[2])}, а в ${E} там ${off[0] === off[1] ? 1 : 0}. Одного несовпадения хватает: это не обратная матрица.` },
        })],
      };
    },
  });

  /* ---------- Определитель 2×2 ---------- */
  task('det2', {
    name: 'Определитель 2×2 и есть ли обратная', levels: LV2, need: 3,
    make(r, lvl) {
      const zero = r.next() < 0.35, lo = lvl ? -9 : -4, hi = 9;
      return T.search(r, () => {
        if (!zero) return { M: randM(r, 2, 2, lo, hi) };
        const a = r.nz(-4, 4), b = r.nz(-4, 4), k = r.pick([2, 3, -2, -3]);
        return { M: [[a, b], [k * a, k * b]] };
      }, p => p.M.flat().every(Boolean) && (zero || !isZ(det(p.M))));
    },
    build({ M }) {
      const [[a, b], [c, d]] = M, full = T.det2(a, b, c, d), p = T.mul(a, d), q = T.mul(b, c);
      const has = !isZ(full.v);
      const last = T.calc(full.v, T.chain(`${ma(p)} − ${mc(par(q))}`, T.sumParts([p, T.neg(q)])), full.ask,
        T.finish(q.n < 0 ? `${num(p)} − (${num(q)}). Два минуса рядом — это плюс: ` : '', [p, T.neg(q)]), full.traps);
      return {
        ask: '<p>Посчитай определитель и скажи, есть ли у матрицы обратная.</p>',
        steps: [step({
          name: 'Считаем определитель',
          say: ['Перемножаем числа крест-накрест. Из главной диагонали (сверху слева вниз направо) вычитаем вторую.'],
          rule: `det ${A} = ${ma('главная диагональ')} − ${mc('вторая диагональ')}`,
          boards: [matrix('m', M, { title: v('A'), note: T.noteGiven }), lines('k', [
            [`главная: ${num(a)} · ${par(d)} = `, cell(p, T.product(a, d, 'числа главной диагонали перемножить', [ma, ma]), [['m:0:0', 'a'], ['m:1:1', 'a']])],
            [`вторая: ${num(b)} · ${par(c)} = `, cell(q, T.product(b, c, 'числа второй диагонали перемножить', [mc, mc]), [['m:0:1', 'c'], ['m:1:0', 'c']])],
            [`det ${A} = `, later(0, 0, num(p), 'главная'), ' − ', later(1, 0, par(q), 'вторая'), ' = ', cell(full.v, last, [['k:0:0', 'a'], ['k:1:0', 'c']])],
          ])],
        }), step({
          name: 'Есть ли обратная?',
          say: [`Правило одно: если определитель не равен нулю, обратная матрица есть. Если равен нулю — нет.`],
          boards: [matrix('m', M, { title: v('A'), note: T.noteGiven })],
          go: { type: 'choice', q: `Есть ли у ${A} обратная матрица?`, options: [{ t: 'Да', ok: has }, { t: 'Нет', ok: !has }],
            tell: has ? `det ${A} = ${num(full.v)}, это не ноль. Чтобы найти обратную, на определитель делят. На ${num(full.v)} делить можно, значит, обратная есть.`
              : `det ${A} = 0. Чтобы найти обратную, на определитель делят, а на ноль делить нельзя. Поэтому обратной нет. Посмотри: II строка — это I строка, умноженная на ${num(T.div(c, a))}. Новых сведений в ней нет.` },
        })],
      };
    },
  });

  /* ---------- Обратная 2×2 ---------- */
  const detLine = d => lines('k', [[`det ${A} = `, auto(d, null, [], { was: '#det' })]]);
  const divAll = (S, d, id, src, o) => matrix(id, S.map(row => row.map(x => T.div(x, d))), {
    ...o, cell: (r, c) => ({ ask: true, calc: T.quotient(S[r][c], d, `${ma('число из A*')} : ${mb('определитель')}`), refs: [[`${src}:${r}:${c}`, 'a'], ['k:0:0', 'b']] }),
  });
  task('inv2', {
    name: 'Обратная матрица 2×2', levels: LV2, need: 2,
    make: (r, lvl) => T.search(r, () => ({ M: randM(r, 2, 2, -5, 7) }), ({ M }) => {
      const d = Math.abs(det(M).n);
      return M.flat().every(Boolean) && (lvl ? d >= 2 && d <= 7 : d === 1 || d === 2);
    }),
    build({ M }) {
      const [[a, b], [c, d]] = M, D = T.det2(a, b, c, d), S = [[F(d), T.neg(b)], [T.neg(c), F(a)]];
      const why = [
        [`переставили: на место ${el('a', 0, 0)} пришло ${el('a', 1, 1)}`, 'm:1:1'], [`${num(b)} со сменой знака`, 'm:0:1'],
        [`${num(c)} со сменой знака`, 'm:1:0'], [`переставили: на место ${el('a', 1, 1)} пришло ${el('a', 0, 0)}`, 'm:0:0']];
      return {
        ask: '<p>Найди обратную матрицу.</p>',
        steps: [step({
          name: 'Определитель', say: ['Без него никуда: на него придётся делить. Если вышел ноль, обратной нет и решать дальше нечего.'],
          rule: `det ${A} = ${ma('главная диагональ')} − ${mc('вторая диагональ')}`,
          boards: [matrix('m', M, { title: A, note: T.noteGiven }), lines('k', [[`det ${A} = `, cell(D.v, D, [['m:0:0', 'a'], ['m:1:1', 'a'], ['m:0:1', 'c'], ['m:1:0', 'c']], { tag: 'det' })]])],
        }), step({
          name: `Присоединённая матрица ${AS}`, say: ['Для матрицы 2×2 всё просто: числа главной диагонали меняем местами, а у двух остальных меняем знак.'],
          boards: [matrix('m', M, { title: A, note: T.noteGiven }), matrix('s', S, { title: AS, cell: (r, k) => {
            const [t, from] = why[r * 2 + k], x = S[r][k], cl = T.calc(x, [num(x)], r === k ? 'поменять местами числа главной диагонали' : 'то же число, но с другим знаком');
            cl.from = t;
            if (r === k) cl.traps = [[T.F(M[r][k]), 'Числа главной диагонали нужно поменять местами.']];
            else cl.traps = [[T.F(M[r][k]), 'Здесь нужно сменить знак.'], [T.F(M[k][r]), 'Эти два числа остаются на своих местах, меняется только знак.']];
            return { ask: true, calc: cl, refs: [[from, 'a']] };
          } })],
        }), step({
          name: 'Делим каждое число на определитель', say: [`${Ai} = ${AS} : det ${A}. Делим все четыре числа.`],
          boards: [matrix('s', S, { title: AS }), detLine(D.v), divAll(S, D.v, 'i', 's', { title: Ai })],
          after: `Проверка: умножь ${A} на ${Ai}. Должна получиться единичная матрица.`,
        })],
        final: finalMatrix(inverse(M), M),
      };
    },
  });
  const finalMatrix = (R, M) => ({
    boards: [matrix('f', R, { title: Ai, cell: () => ({ ask: true }) })],
    wrong(get) {
      const P = matmul(M, R.map((row, r) => row.map((_, c) => get(`f:${r}:${c}`))));
      for (let i = 0; i < P.length; i++) for (let j = 0; j < P.length; j++)
        if (!eq(P[i][j], i === j ? 1 : 0)) return `Проверим умножением: ${i + 1}-я строка ${A} на ${j + 1}-й столбец твоей матрицы даёт ${num(P[i][j])}, а должно быть ${i === j ? 1 : 0}. Ошибка в ${j + 1}-м столбце.`;
      return null;
    },
  });

  /* ---------- Минор и алгебраическое дополнение ---------- */
  const minorCalc = (M, i, j, src = 'm') => {
    const rows = [0, 1, 2].filter(x => x !== i), cols = [0, 1, 2].filter(x => x !== j), m = minorOf(M, i, j);
    const cl = T.det2(m[0][0], m[0][1], m[1][0], m[1][1]);
    cl.ask = `вычеркнуть ${i + 1}-ю строку и ${j + 1}-й столбец; из оставшихся чисел ${cl.ask}`;
    cl.more = [`Вычёркиваем ${i + 1}-ю строку и ${j + 1}-й столбец. Остаётся ${num(m[0][0])}, ${num(m[0][1])} сверху и ${num(m[1][0])}, ${num(m[1][1])} снизу.`, ...cl.more];
    return { calc: cl, cross: [src, i, j], refs: [[`${src}:${rows[0]}:${cols[0]}`, 'a'], [`${src}:${rows[1]}:${cols[1]}`, 'a'], [`${src}:${rows[0]}:${cols[1]}`, 'c'], [`${src}:${rows[1]}:${cols[0]}`, 'c']] };
  };
  const cofCalc = (m, i, j) => {
    const odd = (i + j) % 2, x = odd ? T.neg(m) : F(m), cl = T.calc(x, [num(x)], odd ? 'минор с другим знаком' : 'минор без изменений');
    cl.from = `${el('M', i, j)} = ${ma(m)}, номера ${i + 1} + ${j + 1} = ${i + j + 2} — ${odd ? 'нечётное, знак меняем' : 'чётное, знак тот же'}`;
    cl.traps = [[T.neg(x), odd ? `${i + 1} + ${j + 1} = ${i + j + 2} — нечётное число, знак минора нужно сменить.` : `${i + 1} + ${j + 1} = ${i + j + 2} — чётное число, знак минора не трогаем.`]];
    return cl;
  };
  task('minor', {
    name: 'Минор и алгебраическое дополнение', levels: LV2, need: 2,
    make: (r, lvl) => ({ M: randM(r, 3, 3, lvl ? -7 : -3, 7), i: r.int(0, 2), j: r.int(0, 2) }),
    build({ M, i, j }) {
      const m = minorOf(M, i, j), mc2 = minorCalc(M, i, j), D = mc2.calc.v, cf = (i + j) % 2 ? T.neg(D) : D;
      const rows = [0, 1, 2].filter(x => x !== i), cols = [0, 1, 2].filter(x => x !== j);
      return {
        ask: `<p>Найди минор ${el('M', i, j)} и алгебраическое дополнение ${el('A', i, j)}.</p>`,
        steps: [step({
          name: 'Вычёркиваем строку и столбец',
          say: [`Для ${el('M', i, j)} закрываем рукой ${i + 1}-ю строку и ${j + 1}-й столбец. Четыре числа, которые остались видны, выписываем в том же порядке.`],
          boards: [matrix('m', M, { title: A, note: T.noteGiven }), matrix('s', m, { title: 'Осталось', cell: (r, c) => {
            const cl = T.calc(m[r][c], [num(m[r][c])], 'число, которое не закрыто');
            cl.from = `не вычеркнуто: ${rows[r] + 1}-я строка, ${cols[c] + 1}-й столбец`;
            return { ask: true, calc: cl, cross: ['m', i, j], refs: [[`m:${rows[r]}:${cols[c]}`, 'a']] };
          } })],
        }), step({
          name: `Минор ${el('M', i, j)} — определитель того, что осталось`,
          say: ['Дальше обычный определитель 2×2: главная диагональ минус вторая.'],
          boards: [matrix('s', m, { title: 'Осталось' }), lines('k', [[`${el('M', i, j)} = `, cell(D, T.det2(m[0][0], m[0][1], m[1][0], m[1][1]), [['s:0:0', 'a'], ['s:1:1', 'a'], ['s:0:1', 'c'], ['s:1:0', 'c']], { tag: 'minor' })]])],
        }), step({
          name: `Знак: получаем ${el('A', i, j)}`,
          say: ['Складываем номер строки и номер столбца. Сумма чётная — знак минора не меняем, нечётная — меняем на противоположный.'],
          boards: [matrix('z', [[1, -1, 1], [-1, 1, -1], [1, -1, 1]], { title: 'Знаки идут как клетки шахматной доски', signs: true }),
            lines('k', [[`${el('M', i, j)} = `, auto(D, null, [], { was: '#minor' })], [`${el('A', i, j)} = `, cell(cf, cofCalc(D, i, j), [[`z:${i}:${j}`, 'b'], ['k:0:0', 'a']])]])],
        })],
      };
    },
  });

  /* ---------- Определитель 3×3 ---------- */
  const det3Steps = M => {
    const m = [0, 1, 2].map(j => det2(minorOf(M, 0, j))), c = m.map((x, j) => (j % 2 ? T.neg(x) : x));
    return [step({
      name: 'Три минора первой строки',
      say: ['Идём по первой строке. Для каждого её числа закрываем строку и столбец, где оно стоит, и считаем определитель оставшихся четырёх чисел.'],
      rule: `минор = ${ma('главная диагональ')} − ${mc('вторая диагональ')} в том, что осталось`,
      boards: [matrix('m', M, { title: A, note: T.noteGiven }), lines('k', m.map((x, j) => [`${el('M', 0, j)} = `, { v: x, ask: true, tag: `M${j}`, ...minorCalc(M, 0, j) }]))],
    }), step({
      name: 'Расставляем знаки',
      say: ['Для первой строки знаки всегда такие: плюс, минус, плюс. Значит, меняем знак только у среднего.'],
      boards: [lines('p', m.map((x, j) => [`${el('M', 0, j)} = `, auto(x, null, [], { was: `#M${j}` })])), lines('k', c.map((x, j) => [`${el('A', 0, j)} = `, cell(x, cofCalc(m[j], 0, j), [[`p:${j}:0`, 'a']], { tag: `A${j}` })]))],
    }), step({
      name: 'Собираем определитель',
      say: ['Каждое число первой строки умножаем на его алгебраическое дополнение и всё складываем.'],
      rule: `det ${A} = ${ma('число первой строки')} × ${mc('его дополнение')} + … (три раза)`,
      boards: [matrix('m', M, { title: A, note: T.noteGiven }), lines('p', c.map((x, j) => [`${el('A', 0, j)} = `, auto(x, null, [], { was: `#A${j}` })])),
        lines('k', [[`det ${A} = `, cell(det3(M), T.dot(M[0].map((x, j) => [x, c[j]]), `${ma('число первой строки')} × ${mc('его дополнение')}, всё сложить`,
          { names: ['Первое', 'Второе', 'Третье'] }), [0, 1, 2].flatMap(j => [[`m:0:${j}`, 'a'], [`p:${j}:0`, 'c']]))]])],
    })];
  };
  task('det3', {
    name: 'Определитель 3×3', levels: LV2, need: 2,
    make: (r, lvl) => T.search(r, () => ({ M: randM(r, 3, 3, lvl ? -6 : -3, lvl ? 7 : 5) }), ({ M }) => M[0].every(Boolean) && Math.abs(det(M).n) < 200),
    build: ({ M }) => ({
      ask: '<p>Посчитай определитель.</p>', given: [matrix('g', M, { title: A })], steps: det3Steps(M),
      final: { boards: [lines('f', [[`det ${A} = `, { v: det(M), ask: true }]])] },
    }),
  });

  /* ---------- Обратная 3×3 через дополнения ---------- */
  task('inv3', {
    name: 'Обратная матрица 3×3', levels: ['Лёгкий', 'Обычный'], need: 1,
    make: (r, lvl) => T.search(r, () => ({ M: randM(r, 3, 3, lvl ? -3 : -2, lvl ? 4 : 3) }), ({ M }) => {
      const d = Math.abs(det(M).n), z = M.flat().filter(x => !x).length;
      return z <= 2 && M[0][0] && (lvl ? d >= 2 && d <= 6 : d === 1);
    }),
    build({ M }) {
      const mm = M.map((_, i) => M.map((_, j) => det2(minorOf(M, i, j)))), C = mm.map((row, i) => row.map((x, j) => ((i + j) % 2 ? T.neg(x) : x)));
      const S = C[0].map((_, i) => C.map(row => row[i])), d = det(M), R = inverse(M), steps = [];
      for (let i = 0; i < 3; i++) steps.push(step({
        name: `Миноры ${i + 1}-й строки`,
        say: [i ? `То же самое для ${i + 1}-й строки: закрываем строку и столбец, считаем определитель оставшихся четырёх чисел.`
          : 'Для каждого из девяти чисел закрываем его строку и столбец и считаем определитель оставшихся четырёх чисел. Начинаем с первой строки.'],
        rule: `минор = ${ma('главная диагональ')} − ${mc('вторая диагональ')} в том, что осталось`,
        boards: [matrix('m', M, { title: A, note: T.noteGiven }), matrix('n', mm, { title: 'Миноры', cell: (r, c) => (r === i ? { ask: true, ...minorCalc(M, r, c) } : r > i ? { hide: true } : {}) })],
      }));
      steps.push(step({
        name: 'Меняем знаки по шахматной доске',
        say: ['Угловые числа и центр не трогаем, у четырёх остальных меняем знак. Получаются алгебраические дополнения.'],
        boards: [matrix('n', mm, { title: 'Миноры' }), matrix('c', C, { title: 'Дополнения', cell: (r, c) => ({ ask: true, calc: cofCalc(mm[r][c], r, c), refs: [[`n:${r}:${c}`, 'a']] }) })],
      }), step({
        name: 'Определитель',
        say: ['Первую строку исходной матрицы умножаем на первую строку дополнений: число на число, и складываем.'],
        rule: `det ${A} = ${ma('первая строка A')} × ${mc('первая строка дополнений')}`,
        boards: [matrix('m', M, { title: A, note: T.noteGiven }), matrix('c', C, { title: 'Дополнения' }), lines('k', [[`det ${A} = `,
          cell(d, T.dot(M[0].map((x, j) => [x, C[0][j]]), `${ma('число первой строки')} × ${mc('его дополнение')}, всё сложить`, { names: ['Первое', 'Второе', 'Третье'] }),
            [0, 1, 2].flatMap(j => [[`m:0:${j}`, 'a'], [`c:0:${j}`, 'c']]), { tag: 'det' })]])],
        after: `Определитель ${num(d)} не равен нулю, значит, обратная матрица существует. Можно продолжать.`,
      }), step({
        name: 'Переворачиваем: строки становятся столбцами',
        say: [`Первую строку дополнений пишем первым столбцом, вторую — вторым, третью — третьим. Это и есть присоединённая матрица ${AS}.`],
        boards: [matrix('c', C, { title: 'Дополнения' }), matrix('s', S, { title: AS, cell: (r, c) => {
          const cl = T.calc(S[r][c], [num(S[r][c])], `число из ${c + 1}-й строки, ${r + 1}-го столбца дополнений`);
          cl.from = `взяли из ${c + 1}-й строки, ${r + 1}-го столбца`;
          cl.traps = [[C[r][c], 'Это число с того же места. А нужно перевернуть: номер строки и номер столбца меняются местами.']];
          return { ask: true, calc: cl, refs: [[`c:${c}:${r}`, 'a']] };
        } })],
      }), step({
        name: 'Делим всё на определитель',
        say: [`${Ai} = ${AS} : det ${A}. Каждое из девяти чисел делим на определитель.`],
        boards: [matrix('s', S, { title: AS }), detLine(d), divAll(S, d, 'i', 's', { title: Ai })],
      }), step({
        name: 'Проверка',
        say: [`Умножаем ${A} на то, что получилось. Если всё верно, выйдет единичная матрица. Нажми на любое число справа и посмотри, как оно получилось.`],
        boards: [matrix('m', M, { title: A, note: T.noteGiven }), matrix('i', R, { title: Ai, sign: '·' }), matrix('e', matmul(M, R), { title: E, sign: '=', cell: (r, c) => mulCell(M, R, r, c, 'm', 'i') })],
        go: { type: 'read' },
      }));
      return { ask: '<p>Найди обратную матрицу через алгебраические дополнения.</p>', given: [matrix('g', M, { title: A })], steps, final: finalMatrix(R, M) };
    },
  });

  /* ---------- Гаусс: общие шаги ---------- */
  const names = [1, 2, 3].map(X);
  const copy = M => M.map(row => row.slice());
  const aug = (A2, b) => A2.map((row, i) => [...row.map(x => F(x)), F(b[i])]);
  const mb0 = (id, M, o = {}) => matrix(id, M, { bar: 3, side: ROM.slice(0, M.length), ...o });
  const setupStep = (p) => {
    const M = aug(p.A, p.b);
    return step({
      name: 'Переписываем систему таблицей', tag: 'setup',
      say: [`Писать буквы в каждой строчке долго, поэтому оставляем только числа. Первый столбец — числа перед ${X(1)}, второй — перед ${X(2)}, третий — перед ${X(3)}. За чертой — то, что стоит справа от «=».`,
        'Число берём вместе со знаком. Если перед буквой числа нет, там спрятана единица. Если буквы в уравнении нет совсем, пишем 0.'],
      boards: [T.system('s', p.A, p.b, { order: p.order }), mb0('m', M, { cell: (r, c) => {
        const x = M[r][c], cl = T.calc(x, [num(x)], c < 3 ? `число перед ${X(c + 1)} ${T.inEq(r)}` : `число справа от «=» ${T.inEq(r)}`);
        cl.from = c === 3 ? `справа от «=» ${T.inEq(r)}` : isZ(x) ? `${X(c + 1)} ${T.inEq(r)} нет — значит, 0`
          : eq(T.abs(x), 1) ? `${T.inEq(r)} просто ${ma(T.term(x, X(c + 1), true))} — перед буквой спрятана 1` : `${T.inEq(r)} стоит ${ma(T.term(x, X(c + 1), true))}`;
        cl.traps = [[T.neg(x), 'Знак потерялся: число берём вместе с минусом или плюсом, который стоит перед ним.']];
        return { ask: true, calc: cl, refs: [[`s:${r}:${c}`, 'a']] };
      } })],
    });
  };
  const swapStep = (M, i, j, why) => {
    const N = copy(M);
    [N[i], N[j]] = [N[j], N[i]];
    const word = isZ(M[i][why === 'pivot' ? i : 0]) ? 'zero' : 'one', col = why === 'pivot' ? i : 0;
    return [N, step({
      name: 'Меняем строки местами', tag: 'swap',
      say: [word === 'zero' ? `На месте, с которого начинаем, стоит 0. Нулём ничего не обнулишь, а делить на него нельзя. Поэтому поменяем строки местами: уравнения можно писать в любом порядке, ответ не изменится.`
        : 'Считать удобнее, когда первая строка начинается с 1: тогда множители будут целыми. Уравнения можно писать в любом порядке, ответ от этого не изменится.'],
      boards: [mb0('m', M), mb0('n', N, { title: 'Стало', reveal: true, hl: [i, j], cell: (r, c) => (r === i || r === j ? { src: [i + j - r, c] } : {}) })],
      go: {
        type: 'pick', unit: 'row', board: 'm', targets: [[j, 0]],
        q: word === 'zero' ? `Какую строку поставить на место ${ROM[i]}?` : 'Какая строка начинается с 1? Поставим её первой.',
        bad: r => (r === i ? 'Это та самая строка, которую хотим подвинуть.' : `Здесь на нужном месте ${num(M[r][col])}. Ищем строку, где ${word === 'zero' ? 'не ноль' : 'единица'}.`),
        hint: word === 'zero' ? `Нужна строка ниже, у которой в ${col + 1}-м столбце не ноль.` : 'Посмотри на первый столбец и найди в нём единицу.',
        tell: `${word === 'zero' ? `${T.inRow(j, true)} на нужном месте стоит ${num(M[j][col])}, это не ноль.` : `С 1 начинается ${ROM[j]} строка.`} Меняем местами ${ROM[i]} и ${ROM[j]} строки.`,
      },
    })];
  };
  /* Обнулить M[tr][pc] строкой pr */
  const elimStep = (M, pr, pc, tr, o = {}) => {
    const piv = M[pr][pc], a = M[tr][pc], k = T.div(a, piv), N = copy(M);
    N[tr] = M[tr].map((x, c) => T.row(x, k, M[pr][c]).v);
    const up = tr < pr, from = up ? 0 : pc;
    const st = step({
      name: up ? `Ноль над единицей: ${ROM[tr]} строка` : `Делаем ноль ${pc ? 'под числом ' + num(piv) + ': ' : 'в начале: '}${ROM[tr]} строка`, tag: o.tag || `c${pc}`,
      say: [`В столбце стоят ${ma(a)} (${ROM[tr]} строка) и ${mb(piv)} (${ROM[pr]} строка). Хотим вместо ${num(a)} получить 0.`,
        `Множитель — это сколько раз нужно взять ${num(piv)}, чтобы вышло ${num(a)}. Потом от каждого числа ${ROM[tr]} строки отнимаем множитель × число из ${ROM[pr]} строки.`],
      demo: [`Коротко это действие записывают так: <b>${T.opName(tr, k, pr)}</b>.` + (k.n < 0 ? ' Множитель отрицательный. Вычесть отрицательное — всё равно что прибавить, поэтому в расчётах стоит плюс.' : '')],
      rule: `новое = ${ma('старое')} − ${mb('множитель')} × ${mc(`число из ${ROM[pr]} строки`)}`,
      boards: [mb0('m', M, { title: 'Было', bar: 3, use: [pr], hl: [tr] }),
        lines('k', [['множитель: ', cell(k, T.quotient(a, piv, `${ma('число, которое убираем')} : ${mb(`число из ${ROM[pr]} строки`)}`), [[`m:${tr}:${pc}`, 'a'], [`m:${pr}:${pc}`, 'b']])]]),
        mb0('n', N, { title: 'Стало', hl: [tr], cell: (r, c) => (r !== tr ? {} : {
          ask: c >= from, quiet: c < from, calc: T.row(M[tr][c], k, M[pr][c], `${inRow(pr, true)} в этом столбце стоит`, 'Множитель нашли выше:'),
          refs: [[`m:${tr}:${c}`, 'a'], ['k:0:0', 'b'], [`m:${pr}:${c}`, 'c']] }) })],
    });
    return [N, st];
  };
  const normStep = (M, i) => {
    const piv = M[i][i], N = copy(M);
    N[i] = M[i].map(x => T.div(x, piv));
    return [N, step({
      name: `Делаем единицу: ${ROM[i]} строку делим на ${num(piv)}`, tag: 'norm',
      say: [`Хотим, чтобы на диагонали стояла 1. Делим всю ${ROM[i]} строку на ${num(piv)}: обе части уравнения можно делить на одно и то же число.`],
      rule: `новое = ${ma('старое')} : ${mb(piv)}`,
      boards: [mb0('m', M, { title: 'Было', hl: [i] }), mb0('n', N, { title: 'Стало', hl: [i], cell: (r, c) => (r !== i ? {} : {
        ask: c >= i, quiet: c < i, calc: T.quotient(M[i][c], piv, `${ma('старое число')} : ${mb('число на диагонали')}`), refs: [[`m:${i}:${c}`, 'a'], [`m:${i}:${i}`, 'b']] }) })],
    })];
  };
  const skipStep = (M, pc, tr) => step({
    name: `${ROM[tr]} строка: ноль уже есть`, tag: `c${pc}`, go: { type: 'read' },
    say: [`${pc === 1 ? 'Во' : 'В'} ${pc + 1}-м столбце ${ROM[tr]} строки уже стоит 0. Делать ничего не нужно, идём дальше.`], boards: [mb0('m', M, { hl: [tr] })],
  });

  /* Прямой ход: нули под диагональю */
  function forward(M, steps) {
    const n = M.length, one = x => eq(T.abs(x), 1);
    let s;
    if (!one(M[0][0])) {
      let j = M.findIndex((row, i) => i > 0 && eq(row[0], 1));
      if (j < 0) j = M.findIndex((row, i) => i > 0 && eq(row[0], -1));
      if (j < 0 && isZ(M[0][0])) j = M.findIndex(row => !isZ(row[0]));
      if (j > 0) { [M, s] = swapStep(M, 0, j, 'first'); steps.push(s); }
    }
    for (let c = 0; c < n - 1; c++) {
      if (isZ(M[c][c])) {
        const j = M.findIndex((row, i) => i > c && !isZ(row[c]));
        if (j < 0) continue;
        [M, s] = swapStep(M, c, j, 'pivot'); steps.push(s);
      }
      for (let r = c + 1; r < n; r++) {
        if (isZ(M[r][c])) steps.push(skipStep(M, c, r));
        else { [M, s] = elimStep(M, c, c, r); steps.push(s); }
      }
    }
    return M;
  }

  /* Обратный ход: одна неизвестная */
  function backStep(M, i, xs) {
    const row = M[i], b = row[3], a = row[i], js = [1, 2].filter(j => j > i && !isZ(row[j]));
    const known = [2, 1].filter(j => j > i), rows = [], prods = js.map(j => T.mul(row[j], xs[j]));
    js.forEach(j => rows.push([`${T.term(row[j], X(j + 1), true)} = ${num(row[j])} · ${par(xs[j])} = `,
      cell(T.mul(row[j], xs[j]), T.product(row[j], xs[j], `${ma('число перед буквой')} × ${mc('уже найденное значение')}`), [[`m:${i}:${j}`, 'a'], [`f:${known.indexOf(j)}:0`, 'c']])]));
    const t = T.sub(b, T.sum(prods)), x = T.div(t, a), aOne = eq(a, 1), left = T.term(a, X(i + 1), true);
    if (js.length) {
      const list = [b, ...prods.map(T.neg)];
      const cl = T.calc(t, T.chain(`${ma(b)}${prods.map(p => ` − ${mc(par(p))}`).join('')}`, T.sumParts(list)), `${ma('число справа')} − ${mc('то, что посчитали выше')}`,
        [`Слева оставляем только ${X(i + 1)}. Всё остальное переносим через «=», и знак при этом меняется на противоположный.`,
          ...(prods.some(p => p.n < 0) ? [`${num(b)}${prods.map(p => ` − ${par(p)}`).join('')} = ${T.signed(list)}: минус и минус рядом — это плюс.`] : []), ...T.sumLines(list)],
        [[T.add(b, T.sum(prods)), 'При переносе через «=» знак нужно поменять: эти числа вычитаем.']]);
      rows.push([`${left} = ${num(b)} − `, ...js.flatMap((_, q) => [...(q ? [' − '] : []), later(q, 0, par(prods[q]), 'ответ ' + (js.length > 1 ? (q ? 'второй строчки' : 'первой строчки') : 'сверху'))]), ' = ',
        cell(t, cl, [[`m:${i}:3`, 'a'], ...js.map((_, q) => [`k:${q}:0`, 'c'])], aOne ? { tag: `x${i}` } : {})]);
    }
    if (!js.length || !aOne) {
      const src = js.length ? `k:${js.length}:0` : `m:${i}:3`;
      rows.push([`${X(i + 1)} = `, ...(js.length ? [later(js.length, 0, num(t), 'ответ сверху')] : [num(b)]), ` : ${par(a)} = `,
        cell(x, T.quotient(t, a, `${ma('правая часть')} : ${mb(`число перед ${X(i + 1)}`)}`), [[src, 'a'], [`m:${i}:${i}`, 'b']], { tag: `x${i}` })]);
    }
    return step({
      name: `Находим ${X(i + 1)} из ${ROM[i]} строки`, tag: 'back',
      say: [`${ROM[i]} строка — это уравнение ${T.linear(row.slice(0, 3), names)} = ${num(b)}.` +
        (js.length ? ` ${js.map(j => X(j + 1)).join(' и ')} уже знаем, подставляем.` : ' Неизвестная одна, её сразу и находим.')],
      demo: js.length && aOne ? [`Перед ${X(i + 1)} стоит 1, поэтому делить не на что: это уже ответ.`] : [],
      boards: [mb0('m', M, { hl: [i] }), ...(known.length ? [lines('f', known.map(j => [`${X(j + 1)} = `, auto(xs[j], null, [], { was: `#x${j}` })]), { title: 'Уже нашли' })] : []), lines('k', rows)],
      after: `${X(i + 1)} = ${num(x)}`,
    });
  }
  function solveTri(M) {
    const xs = [];
    for (let i = 2; i >= 0; i--) xs[i] = T.div(T.sub(M[i][3], T.sum([0, 1, 2].filter(j => j > i).map(j => T.mul(M[i][j], xs[j])))), M[i][i]);
    return xs;
  }
  const checkStep = (p, xs) => step({
    name: 'Проверка', tag: 'check', go: { type: 'read' },
    say: ['Подставляем найденные числа в исходную систему. На экзамене сделай то же самое: если все три равенства сошлись, ответ точно верный.'],
    boards: [T.system('s', p.A, p.b, { order: p.order }), lines('k', p.A.map((row, i) => {
      const c = T.dot(row.map((a, j) => [a, xs[j]]).filter(([a]) => !isZ(a)), '');
      return [`${i + 1}-е: ${c.parts.map((x, q) => (q ? x : T.unmark(x))).join(' = ')} <b class="ok">сошлось</b>`];
    }))],
    after: `Ответ: ${xs.map((x, i) => `${X(i + 1)} = ${num(x)}`).join(', ')}.`,
  });
  T.unmark = h => h.replace(/<\/?mark[^>]*>/g, '');

  const finalSystem = (p, xs) => ({
    boards: [lines('f', xs.map((x, i) => [`${X(i + 1)} = `, { v: x, ask: true }]))],
    wrong(get) {
      const g = [0, 1, 2].map(i => get(`f:${i}:0`));
      for (let i = 0; i < 3; i++) {
        const s = T.sum(p.A[i].map((a, j) => T.mul(a, g[j])));
        if (!eq(s, p.b[i])) return `Подставим твои числа в ${i + 1}-е уравнение: слева выходит ${num(s)}, а справа ${num(p.b[i])}. Не сходится.`;
      }
      return null;
    },
  });
  const sysAsk = (p, text) => ({ ask: `<p>${text}</p>`, given: [T.system('g', p.A, p.b, { order: p.order })] });

  function gauss(p) {
    const steps = [setupStep(p)];
    const M = forward(aug(p.A, p.b), steps), xs = solveTri(M);
    for (let i = 2; i >= 0; i--) steps.push(backStep(M, i, xs));
    steps.push(checkStep(p, xs));
    return { ...sysAsk(p, 'Реши систему методом Гаусса.'), steps, final: finalSystem(p, xs), xs };
  }
  function jordan(p) {
    const steps = [setupStep(p)];
    let M = forward(aug(p.A, p.b), steps), s;
    for (let i = 2; i >= 0; i--) {
      if (!eq(M[i][i], 1)) { [M, s] = normStep(M, i); steps.push(s); }
      for (let r = i - 1; r >= 0; r--) if (!isZ(M[r][i])) { [M, s] = elimStep(M, i, i, r, { tag: 'up' }); steps.push(s); }
    }
    const xs = M.map(row => row[3]);
    steps.push(step({ name: 'Читаем ответ', go: { type: 'read' }, say: ['Слева остались только единицы на диагонали. Каждая строка теперь говорит прямо: одна неизвестная равна числу за чертой.'],
      boards: [mb0('m', M), lines('k', xs.map((x, i) => {
        const cl = T.calc(x, [num(x)], '');
        cl.from = `число за чертой ${T.inRow(i)}`;
        return [`${ROM[i]} строка: ${X(i + 1)} = `, auto(x, cl, [[`m:${i}:3`, 'a']])];
      }))] }), checkStep(p, xs));
    return { ...sysAsk(p, 'Реши систему методом Гаусса–Жордана.'), steps, final: finalSystem(p, xs), xs };
  }

  /* ---------- Генератор систем ---------- */
  const mulInt = (P, Q) => P.map(row => Q[0].map((_, c) => row.reduce((s, x, k) => s + x * Q[k][c], 0)));
  function makeSystem(r, lvl) {
    return T.search(r, () => {
      const U = [[1, r.nz(-4, 4), r.nz(-4, 4)], [0, r.nz(-3, 4), r.int(-6, 6)], [0, 0, r.nz(-4, 4)]];
      const L = [[1, 0, 0], [r.pick([2, 3, 4, 5, 6, -2, -3, 1]), 1, 0], [r.pick([2, 3, 4, -1, -2, 1, 5]), r.pick(lvl === 1 ? [0, 0, 1, 2, -1] : [1, 2, -1, -2, 3]), 1]];
      let M = mulInt(L, U), b;
      if (lvl === 1) b = [r.nz(-9, 9), r.nz(-9, 9), r.nz(-9, 9)];
      else { const x = [r.nz(-5, 5), r.nz(-5, 5), r.nz(-5, 5)]; b = M.map(row => row.reduce((s, a, j) => s + a * x[j], 0)); }
      if (lvl === 2) { const o = r.pick([[1, 0, 2], [2, 1, 0], [1, 2, 0], [2, 0, 1]]); M = o.map(i => M[i]); b = o.map(i => b[i]); }
      return { A: M, b };
    }, p => {
      const flat = p.A.flat(), xs = T.solve3(p);
      if (flat.some(x => Math.abs(x) > (lvl === 1 ? 9 : 10)) || p.b.some(x => Math.abs(x) > 40)) return false;
      const zeros = flat.filter(x => !x).length;
      if (lvl === 2 ? Math.abs(p.A[0][0]) === 1 || zeros > 2 : zeros > 0) return false;
      if (lvl === 1) return xs.some(x => x.d > 1) && xs.every(x => x.d <= 6 && Math.abs(x.n) <= 80);
      return true;
    });
  }
  /* Правило Крамера — нужно генератору и тестам */
  T.solve3 = p => {
    const D = det3(p.A);
    return isZ(D) ? null : [0, 1, 2].map(j => T.div(det3(p.A.map((row, i) => row.map((x, c) => (c === j ? p.b[i] : x)))), D));
  };

  task('gauss', { name: 'Метод Гаусса целиком', levels: LV3, need: 1, exam: 1, make: makeSystem, build: gauss });
  task('jordan', { name: 'Метод Гаусса–Жордана целиком', levels: LV3, need: 1, make: makeSystem, build: jordan });

  /* ---------- Кусочки метода Гаусса ---------- */
  task('fits', {
    name: 'Подходит ли решение', levels: null, need: 2,
    make(r) {
      const p = makeSystem(r, 0), xs = T.solve3(p), good = r.next() < 0.5;
      if (!good) { const i = r.int(0, 2); xs[i] = T.add(xs[i], r.pick([-1, 1, 2])); }
      return { ...p, xs };
    },
    build(p) {
      const how = `${ma('число перед буквой')} × ${mc('значение буквы')}, всё сложить`;
      const left = p.A.map(row => T.dot(row.map((a, j) => [a, p.xs[j]]), how, { names }));
      const good = left.every((c, i) => eq(c.v, p.b[i])), bad = left.findIndex((c, i) => !eq(c.v, p.b[i]));
      return {
        ask: `<p>Дана система и три числа: ${T.trial(p.xs)}. Эти числа придумал тренажёр, вычислять их не нужно. Проверь, решение это или нет.</p>`,
        steps: [step({
          name: 'Подставляем числа вместо букв',
          say: [`Подставить — значит написать число вместо буквы. Между числом и буквой спрятано умножение, поэтому ${T.linear(p.A[0], names)} превращается в ${left[0].parts[0]}.` + (p.A[0].some((a, j) => j && a < 0) ? ' Минус забираем вместе с числом.' : ''),
            'Так считаем левую часть каждого уравнения.'],
          rule: `слева = ${how}`,
          boards: [T.system('s', p.A, p.b), T.trialBoard(p.xs, 'Числа для проверки', 'в уравнениях'),
            lines('k', left.map((c, i) => [`${i + 1}-е уравнение, слева: `, cell(c.v, c, [0, 1, 2].flatMap(j => [[`s:${i}:${j}`, 'a'], [`x:${j}:0`, 'c']]), { tag: `L${i}` })]))],
        }), step({
          name: 'Сравниваем с правой частью', say: ['Слева теперь стоит то, что посчитали. Числа подходят, только если сошлись <b>все</b> уравнения. Одно не сошлось — не подходят.'],
          boards: [T.system('s', p.A, p.b), lines('k', left.map((c, i) => [`${i + 1}-е уравнение: `, auto(c.v, null, [], { was: `#L${i}` }), ` = ${num(p.b[i])} `, T.verdict(eq(c.v, p.b[i]))]))],
          go: { type: 'choice', q: 'Эти числа — решение системы?', options: [{ t: 'Да', ok: good }, { t: 'Нет', ok: !good }],
            tell: good ? 'Все три левые части равны правым. Это решение.' : `${T.inEq(bad, true)} слева ${num(left[bad].v)}, а справа ${num(p.b[bad])}. Не решение.` },
          after: 'Угадывать решение не придётся: его находят методом Гаусса, это следующие уроки.',
        })],
      };
    },
  });

  task('aug', {
    name: 'Система → таблица', levels: LV2, need: 2,
    make: (r, lvl) => T.search(r, () => ({
      A: randM(r, 3, 3, -9, 9).map(row => row.map(x => (r.next() < 0.3 ? r.pick([1, -1]) : lvl && r.next() < 0.25 ? 0 : x))),
      b: [r.int(-9, 9), r.int(-9, 9), r.int(-9, 9)], order: lvl ? [0, 1, 2].map(() => r.shuffle([0, 1, 2])) : undefined,
    }), p => p.A.every(row => row.filter(Boolean).length >= 2)),
    build: p => ({ ask: '<p>Запиши систему таблицей чисел.</p>', steps: [Object.assign(setupStep(p), p.order ? { say: [`Осторожно: буквы могут стоять не по порядку, а какой-то может и не быть. В таблице порядок всегда один: ${names.join(', ')}, за чертой — число справа.`] } : {})] }),
  });

  /* Таблицу дали готовой. Её строка — это уравнение, по нему и видно, что значит число */
  const meaning = (M, blind) => (r, c) => {
    const row = M[r].map(x => F(x)), x = row[c], name = X(+c + 1), start = 'Эту таблицу дали готовой, вычислять в ней ничего не нужно. ';
    if (+r === blind) return start + (+c === 3 ? 'Здесь стоит число справа от «=».' : `Здесь стоит число перед ${name}.`);
    return `${start}${ROM[r]} строка — это уравнение ${T.linear(row.slice(0, 3), names)} = ${num(row[3])}. ` + (+c === 3 ? `Справа от «=» в нём ${num(x)}.`
      : isZ(x) ? `Буквы ${name} в нём нет, поэтому 0.` : `Перед ${name} в нём ${eq(T.abs(x), 1) ? `спрятано число ${num(x)}` : `стоит ${num(x)}`}.`);
  };

  task('elim', {
    name: 'Нули в первом столбце', levels: LV2, need: 2,
    make: (r, lvl) => makeSystem(r, lvl ? 1 : 0),
    build(p) {
      const steps = [];
      forward(aug(p.A, p.b), steps);
      return { ask: '<p>Систему уже записали таблицей. Сделай нули в первом столбце под единицей.</p>', steps: steps.filter(s => s.tag === 'c0'), note: meaning(aug(p.A, p.b)) };
    },
  });

  task('back', {
    name: 'Обратный ход', levels: LV2, need: 2,
    make: (r, lvl) => T.search(r, () => {
      const M = [[1, r.nz(-4, 4), r.nz(-4, 4), r.nz(-9, 9)], [0, r.nz(-3, 4), r.nz(-6, 6), r.nz(-9, 9)], [0, 0, r.nz(-4, 4), r.nz(-12, 12)]];
      return { M: M.map(row => row.map(x => F(x))) };
    }, p => { const x = solveTri(p.M); return lvl ? x.some(q => q.d > 1) && x.every(q => q.d <= 6) : x.every(q => q.d === 1); }),
    build({ M }) {
      const xs = solveTri(M);
      return { ask: '<p>Систему уже привели к лесенке. Найди все неизвестные снизу вверх.</p>', steps: [2, 1, 0].map(i => backStep(M, i, xs)), note: meaning(M) };
    },
  });

  /* ---------- Сколько решений ---------- */
  task('count', {
    name: 'Одно, ни одного или бесконечно много', levels: null, need: 3,
    make(r) {
      const kind = r.pick(['one', 'none', 'inf']), k = r.nz(-9, 9);
      return { kind, M: [[1, r.nz(-5, 5), r.nz(-5, 5), r.nz(-9, 9)], [0, r.nz(-4, 4), r.nz(-6, 6), r.nz(-9, 9)], [0, 0, kind === 'one' ? r.nz(-5, 5) : 0, kind === 'inf' ? 0 : kind === 'one' ? r.int(-9, 9) : k]] };
    },
    build({ kind, M }) {
      const [, , [, , c, b]] = M;
      const tell = {
        one: `Последняя строка: ${T.linear([0, 0, c], names)} = ${num(b)}. ${X(3)} находится однозначно, остальные — за ней. Решение одно.`,
        none: `Последняя строка: 0 = ${num(b)}. Такого не бывает, какие числа ни подставь. Решений нет.`,
        inf: `Последняя строка: 0 = 0. Это всегда верно и ничего не сообщает. Уравнений осталось два, а неизвестных три, поэтому ${X(3)} можно взять любым. Решений бесконечно много.`,
      }[kind];
      const say = { one: 'Одно решение', none: 'Решений нет', inf: 'Бесконечно много' };
      const wrong = { one: 'Одно решение бывает, когда в последней строке перед буквой стоит не ноль.', none: 'Решений нет, когда вышло «0 = не ноль».', inf: 'Бесконечно много бывает, когда вышло «0 = 0».' };
      return { ask: '<p>Систему уже привели к лесенке. Сколько у неё решений?</p>', note: meaning(M, 2), steps: [step({
        name: 'Читаем последнюю строку', say: ['Переведи последнюю строку обратно в уравнение и посмотри, что получилось.'],
        boards: [mb0('m', M, { hl: [2] })],
        go: { type: 'choice', q: 'Сколько решений?', options: ['one', 'none', 'inf'].map(x => ({ t: say[x], ok: x === kind, no: wrong[x] })), tell },
      })] };
    },
  });

  /* ---------- Обратная через (A | E) ---------- */
  task('invgj', {
    name: 'Обратная матрица через Гаусса–Жордана', levels: ['Лёгкий', 'Обычный'], need: 1,
    make: (r, lvl) => T.search(r, () => {
      const U = [[1, r.nz(-3, 3), r.nz(-3, 3)], [0, r.pick(lvl ? [1, -1, 2, -2] : [1, -1]), r.int(-3, 3)], [0, 0, r.pick(lvl ? [1, -1, 2, -2] : [1, -1])]];
      const L = [[1, 0, 0], [r.nz(-3, 3), 1, 0], [r.nz(-3, 3), r.nz(-2, 2), 1]];
      return { M: mulInt(L, U) };
    }, ({ M }) => M.flat().every(x => Math.abs(x) <= 7) && Math.abs(det3(M).n) >= (lvl ? 2 : 1)),
    build({ M: M0 }) {
      let M = M0.map((row, i) => [...row.map(x => F(x)), ...[0, 1, 2].map(j => F(i === j ? 1 : 0))]), s;
      const steps = [step({ name: 'Приписываем единичную матрицу', go: { type: 'read' },
        say: [`Слева от черты пишем ${A}, справа — единичную матрицу ${E}. Дальше делаем со строками всё то же, что в методе Гаусса. Когда слева появится ${E}, справа окажется ${Ai}.`], boards: [mb0('m', M)] })];
      M = forward(M, steps);
      for (let i = 2; i >= 0; i--) {
        if (!eq(M[i][i], 1)) { [M, s] = normStep(M, i); steps.push(s); }
        for (let r = i - 1; r >= 0; r--) if (!isZ(M[r][i])) { [M, s] = elimStep(M, i, i, r, { tag: 'up' }); steps.push(s); }
      }
      const R = M.map(row => row.slice(3));
      steps.push(step({ name: 'Читаем ответ', go: { type: 'read' }, say: [`Слева единичная матрица — значит, справа ${Ai}. Проверь умножением: нажми на любое число произведения.`],
        boards: [matrix('a', M0, { title: A }), matrix('b', R, { title: Ai, sign: '·' }), matrix('e', matmul(M0, R), { title: E, sign: '=', cell: (r, c) => mulCell(M0, R, r, c) })] }));
      return { ask: `<p>Найди ${Ai} преобразованиями строк.</p>`, given: [matrix('g', M0, { title: A })], steps, final: finalMatrix(R, M0),
        note: (r, c) => (+c < 3 ? `Это число из матрицы ${A}, оно стоит в условии.` : `Это число из единичной матрицы ${E}. Её приписали справа от черты на первом шаге.`) };
    },
  });
})(window.T);
