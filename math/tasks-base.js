/* Разминка: минусы, дроби и действие «строка минус число × строка» */
(T => {
  'use strict';
  const { F, num, par, raw, fr, ma, mb, mc, ROM, cell, lines, later, step, task, eq } = T;
  const LV = ['Проще', 'Сложнее'];

  /* a − m·b */
  task('neg', {
    name: 'Число минус произведение', levels: LV, need: 3,
    make: (r, lvl) => ({ a: lvl ? r.nz(-15, 15) : r.nz(-9, 12), m: r.int(2, lvl ? 9 : 5), b: lvl ? r.int(-9, -2) : r.nz(-6, 6) }),
    build({ a, m, b }) {
      const t = T.mul(m, b), c1 = T.product(m, b), c2 = T.row(a, m, b, 'Рядом стоит');
      const last = T.calc(c2.v, c2.parts.slice(1), `${ma('первое число')} − ${mc('ответ сверху')}`,
        T.finish(t.n < 0 ? `${num(a)} − (${num(t)}). Два минуса рядом превращаются в плюс: ` : '', [F(a), T.neg(t)]), c2.traps);
      last.parts = T.chain(`${ma(a)} − ${mc(par(t))}`, T.sumParts([a, T.neg(t)]));
      return {
        ask: `<p>Посчитай:</p><p class="big">${num(a)} − ${num(m)} · ${par(b)}</p>`,
        steps: [step({
          name: 'Сначала умножить, потом вычесть',
          say: ['Умножение делаем первым, даже если оно стоит вторым. Потом вычитаем то, что получилось, вместе с его знаком.'],
          boards: [lines('k', [
            [`${num(m)} · ${par(b)} = `, cell(t, c1)],
            [`${num(a)} − `, later(0, 0, par(t), 'ответ сверху'), ' = ', cell(last.v, last, [['k:0:0', 'c']])],
          ])],
        })],
      };
    },
  });

  /* Дроби: один из пяти видов действий */
  const FEW = { 2: 'вторых', 3: 'третьих', 4: 'четвёртых', 5: 'пятых', 6: 'шестых', 7: 'седьмых', 8: 'восьмых', 9: 'девятых' };
  const proper = (r, lo = 2, hi = 7) => { let d, n; do { d = r.int(lo, hi); n = r.int(1, 9); } while (T.gcd(n, d) > 1); return F(n, d); };
  task('frac', {
    name: 'Действия с дробями', levels: LV, need: 5,
    make(r, lvl) {
      const kind = r.pick(['mul', 'div', 'sub', 'red', 'cmp']);
      const s = () => (lvl && r.next() < 0.5 ? -1 : 1);
      if (kind === 'mul') return { kind, a: F(s() * r.int(2, 9)), b: T.mul(proper(r), s()) };
      if (kind === 'div') return { kind, a: T.mul(proper(r, 2, 6), s()), b: T.mul(r.next() < 0.3 ? F(r.int(2, 5)) : proper(r, 2, 6), s()) };
      if (kind === 'sub') return { kind, a: F(r.int(1, 9)), b: T.mul(proper(r), lvl ? s() : 1) };
      if (kind === 'red') { const f = proper(r), k = r.int(2, lvl ? 7 : 4); return { kind, n: f.n * k * s(), d: f.d * k }; }
      let a, b; do { a = proper(r); b = proper(r); } while (eq(a, b) || a.d === b.d);
      return { kind, a, b };
    },
    build(p) {
      const { kind, a, b } = p;
      if (kind === 'mul') {
        const c = T.product(a, b);
        return { ask: `<p>Умножь:</p><p class="big">${num(a)} · ${par(b)}</p>`, steps: [step({
          name: 'Умножаем', say: ['Верх умножаем на верх, низ — на низ. У целого числа внизу стоит невидимая единица.'],
          boards: [lines('k', [[`${num(a)} · ${par(b)} = `, cell(c.v, c)]])],
        })] };
      }
      if (kind === 'div') {
        const c = T.quotient(a, b), flip = T.div(1, b);
        const f = T.calc(flip, [num(flip)], 'перевёрнутое второе число', [
          b.d === 1 ? `${num(b)} — это ${raw(b.n, 1)} сверху и 1 снизу. Переворачиваем: ${num(flip)}.` : `Меняем верх и низ местами: ${num(b)} → ${num(flip)}. Знак остаётся.`]);
        f.from = `${mb(b)} перевернули`;
        return { ask: `<p>Раздели:</p><p class="big">${num(a)} : ${par(b)}</p>`, steps: [step({
          name: 'Переворачиваем и умножаем', say: ['Делить на дробь — то же самое, что умножать на перевёрнутую. Переворачиваем только вторую, первую не трогаем.'],
          boards: [lines('k', [
            [`${par(b)} перевернули: `, cell(flip, f)],
            [`${num(a)} · `, later(0, 0, par(flip), 'перевёрнутая'), ' = ', cell(c.v, c, [['k:0:0', 'b']])],
          ])],
        })] };
      }
      if (kind === 'sub') {
        const top = a.n * b.d, v = T.sub(a, b), list = [a, T.neg(b)];
        const c1 = T.calc(top, [`${ma(a)} · ${mb(b.d)}`, num(top)], `${ma('целое число')} × ${mb('низ дроби')}`,
          [`В каждой единице ${b.d} ${FEW[b.d]}. Значит, в числе ${num(a)} их ${num(a)} · ${b.d} = ${top}.`]);
        const c2 = T.calc(v, T.sumParts(list), 'вычитаем верхние числа, низ не трогаем', T.sumLines(list),
          [[T.add(a, b), b.n < 0 ? 'Два минуса рядом превращаются в плюс.' : 'Нужно вычесть, а не сложить.'], [F(a.n - b.n, b.d), `Нельзя вычитать ${Math.abs(b.n)} прямо из ${a.n}: сначала преврати ${a.n} в ${FEW[b.d]}.`]]);
        const sign = b.n < 0 ? '+' : '−';
        return { ask: `<p>Вычти:</p><p class="big">${num(a)} − ${par(b)}</p>`, steps: [step({
          name: 'Приводим к общему низу', say: [`Вычитать можно только дроби с одинаковым низом. Поэтому сначала узнаём, сколько ${FEW[b.d]} в целом числе ${num(a)}.` +
            (b.n < 0 ? ' И помним: минус и минус рядом — это плюс.' : '')],
          boards: [lines('k', [
            [`${num(a)} = `, cell(top, c1, [], { over: b.d })],
            [later(0, 0, fr(top, b.d), num(a)), ` ${sign} ${num(T.abs(b))} = `, cell(v, c2, [['k:0:0', 'a']])],
          ])],
        })] };
      }
      if (kind === 'red') {
        const v = F(p.n, p.d), g = T.gcd(p.n, p.d);
        const c = T.calc(v, [raw(p.n, p.d), num(v)], 'делим верх и низ на одно и то же число',
          [`И ${Math.abs(p.n)}, и ${p.d} делятся на ${g}.`, `Верх: ${Math.abs(p.n)} : ${g} = ${Math.abs(v.n)}. Низ: ${p.d} : ${g} = ${v.d}.`]);
        return { ask: `<p>Сократи дробь до конца:</p><p class="big">${raw(p.n, p.d)}</p>`, steps: [step({
          name: 'Сокращаем', say: ['Ищем число, на которое делятся и верх, и низ. Делим на него оба. Повторяем, пока делится.'],
          boards: [lines('k', [[`${raw(p.n, p.d)} = `, cell(v, c, [], { low: true })]])],
        })] };
      }
      const L = a.n * b.d, R = b.n * a.d, less = L < R;
      return { ask: `<p>Что меньше?</p><p class="big">${num(a)} или ${num(b)}</p>`, steps: [step({
        name: 'Сравниваем', say: ['Умножаем крест-накрест: верх первой на низ второй и верх второй на низ первой. Где произведение меньше, та дробь и меньше.'],
        boards: [lines('k', [
          [`для ${num(a)}: ${a.n} · ${b.d} = `, cell(L, T.product(a.n, b.d, `${ma('верх первой')} × ${mc('низ второй')}`))],
          [`для ${num(b)}: ${b.n} · ${a.d} = `, cell(R, T.product(b.n, a.d, `${ma('верх второй')} × ${mc('низ первой')}`))],
        ])],
      }), step({
        name: 'Выбираем меньшую', say: ['Смотрим, какое из двух произведений меньше.'],
        go: { type: 'choice', q: 'Какая дробь меньше?', options: [[a, L, R], [b, R, L]].map(([x, own, other]) => ({ t: num(x), ok: own < other, why: `Почему не ${num(x)}?`, no: `Для неё вышло ${own}, а для другой ${other}. Где произведение больше, та дробь и больше.` })),
          tell: `${L} ${less ? '&lt;' : '&gt;'} ${R}, поэтому ${num(a)} ${less ? '&lt;' : '&gt;'} ${num(b)}. В симплекс-методе так выбирают строку: берут ту, где отношение меньше.` },
      })] };
    },
  });

  /* Строка минус число × строка */
  task('rowop', {
    name: 'Строка минус число × строка', levels: LV, need: 3,
    make(r, lvl) {
      const top = [1, r.nz(-5, 5), r.nz(-5, 5), r.nz(-9, 9)];
      if (lvl) for (let i = 1; i < 4; i++) if (r.next() < 0.4) top[i] = T.mul(proper(r, 2, 5), r.pick([1, -1]));
      const k = r.pick(lvl ? [-4, -3, 3, 4, 5, 6] : [2, 3, 4, 5, 6]);
      return { top, k, old: [k, r.nz(-9, 9), r.nz(-9, 9), r.nz(-9, 9)] };
    },
    build({ top, k, old }) {
      const K = F(k), kc = T.quotient(old[0], top[0], `${ma('число, которое убираем')} : ${mb('число над ним')}`);
      return {
        ask: '<p>Даны две строки чисел. Сделай ноль на первом месте во II строке.</p>',
        steps: [step({
          name: 'Подбираем множитель и пересчитываем строку',
          say: ['Смотрим на первый столбец: во сколько раз число во II строке больше числа над ним? Это и есть множитель.',
            'Потом идём по столбцам. От каждого числа II строки отнимаем множитель × число над ним.'],
          demo: [`Множитель ${num(k)}, поэтому действие записывают так: ${T.opName(1, K, 0)}.` +
            (k < 0 ? ' Вычесть отрицательное — всё равно что прибавить, поэтому в расчётах стоит плюс.' : '')],
          rule: `новое = ${ma('старое')} − ${mb('множитель')} × ${mc('число из I строки')}`,
          boards: [
            T.matrix('m', [top, old], { title: 'Было', side: ['I', 'II'], bar: 3, note: T.noteGiven }),
            lines('k', [['множитель: ', cell(K, kc, [['m:1:0', 'a'], ['m:0:0', 'b']])]]),
            T.matrix('n', [old.map((x, c) => T.row(x, K, top[c]).v)], {
              title: 'Новая II строка', side: ['II'], bar: 3,
              cell: (r, c) => ({ ask: true, calc: T.row(old[c], K, top[c], 'Над ним, в I строке, стоит', 'Множитель нашли выше:'), refs: [[`m:1:${c}`, 'a'], ['k:0:0', 'b'], [`m:0:${c}`, 'c']] }),
            }),
          ],
        })],
      };
    },
  });

  /* II − 6·I, III + 2·I */
  T.opName = (tr, k, pr) => {
    k = F(k);
    const a = T.abs(k);
    return `${ROM[tr]} ${k.n < 0 ? '+' : '−'} ${eq(a, 1) ? '' : num(a) + ' · '}${ROM[pr]}`;
  };
})(window.T);
