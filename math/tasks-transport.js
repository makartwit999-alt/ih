/* Транспортная задача: метод минимальной стоимости и метод потенциалов.
   X[r][c] = null — клетка свободна, число — занята (в том числе «базисный ноль»). */
(T => {
  'use strict';
  const { F, num, par, ma, mb, mc, v, cell, auto, lines, later, step, task, eq } = T;
  const LV3 = ['Лёгкий', 'Как на экзамене', 'С подвохом'], LV2 = ['Проще', 'Сложнее'];
  const A = i => v('A', i + 1), B = j => v('B', j + 1), U = i => v('u', i + 1), V = j => v('v', j + 1);
  const D = (i, j) => `Δ<sub>${i + 1}${j + 1}</sub>`, way = (i, j) => `${A(i)} → ${B(j)}`, TH = v('θ');
  const copy = X => X.map(r => r.slice());
  const cells = X => X.flatMap((row, r) => row.map((x, c) => [r, c, x])).filter(q => q[2] !== null);
  const total = (p, X) => cells(X).reduce((s, [r, c, x]) => s + x * p.cost[r][c], 0);

  /* ---------- Доска ---------- */
  function board(id, p, X, o = {}) {
    return {
      kind: 'transport', id, title: o.title, s: p.s, d: p.d, rs: o.rs, rd: o.rd, closedR: o.closedR, closedC: o.closedC, path: o.path, reveal: o.reveal,
      u: o.u, vv: o.vv, hideMargins: o.hideMargins,
      cells: p.cost.map((row, r) => row.map((c, k) => ({
        c, x: o.x && o.x(r, k) !== undefined ? o.x(r, k) : X[r][k] === null ? null : { v: F(X[r][k]) },
        d: o.d ? o.d(r, k) : null, sign: o.sign ? o.sign(r, k) : null, mark: o.mark ? o.mark(r, k) : null,
      }))),
    };
  }
  const given = p => ({ kind: 'exam', id: 'g', s: p.s, d: p.d, cost: p.cost });

  /* ---------- 4.1. Метод минимальной стоимости ---------- */
  function minCost(p) {
    const m = p.s.length, n = p.d.length, X = p.s.map(() => p.d.map(() => null)), steps = [];
    const rs = p.s.slice(), rd = p.d.slice(), cr = p.s.map(() => false), cc = p.d.map(() => false);
    let tie = false, zero = false, k = 0;
    const view = (id, o) => board(id, p, X, { rs: rs.slice(), rd: rd.slice(), closedR: cr.slice(), closedC: cc.slice(), ...o });
    while (true) {
      const open = [];
      p.cost.forEach((row, r) => row.forEach((c, j) => { if (!cr[r] && !cc[j]) open.push([r, j, c]); }));
      if (!open.length) break;
      const low = Math.min(...open.map(q => q[2])), best = open.filter(q => q[2] === low);
      if (best.length > 1) tie = true;
      const [r, c] = best[0], S = rs[r], N = rd[c], x = Math.min(S, N), only = open.length === 1;
      if (!only) steps.push(step({
        tag: 'pick', name: k ? 'Следующий по цене маршрут' : 'Ищем самый дешёвый маршрут',
        say: [k ? 'Закрытые строки и столбцы больше не смотрим. Среди оставшихся тарифов снова ищем самый маленький.'
          : 'Тариф — это цена перевозки одной единицы, он стоит в углу клетки. Находим самый маленький во всей таблице: туда выгоднее всего везти.'],
        boards: [view('t')],
        go: { type: 'pick', board: 't', targets: [[r, c]], q: 'Нажми на клетку с самым маленьким тарифом.',
          bad: (i, j) => (cr0[i] || cc0[j] ? 'Эта клетка уже закрыта, её не рассматриваем.' : `Здесь тариф ${p.cost[i][j]}, а есть дешевле.`),
          hint: 'Смотри только на маленькие числа в углах незакрытых клеток.', tell: `Самый маленький тариф — ${low}: маршрут ${way(r, c)}.` },
      }));
      const cr0 = cr.slice(), cc0 = cc.slice();
      const before = { rs: rs.slice(), rd: rd.slice() };
      const cl = T.calc(x, [num(x)], `меньшее из двух: ${ma('сколько осталось на складе')} и ${mc('сколько ещё нужно магазину')}`,
        [`На складе ${A(r)} сейчас ${S}, магазину ${B(c)} нужно ${N}.`, S === N ? `Они равны, везём ${x}.` : `Больше, чем ${S < N ? 'есть на складе' : 'нужно магазину'}, не увезти. Берём меньшее: ${x}.`],
        [[Math.max(S, N), S < N ? `На складе столько нет: там всего ${S}.` : `Магазину столько не нужно: он просит ${N}.`], [low, 'Это тариф, то есть цена. А нужно количество груза.']]);
      cl.from = `меньшее из ${ma(S)} (есть на складе) и ${mc(N)} (нужно магазину)`;
      const xb = board('t', p, X, { rs: before.rs, rd: before.rd, closedR: cr0, closedC: cc0, x: (i, j) => (i === r && j === c ? cell(x, cl, [[`t:s:${r}`, 'a'], [`t:d:${c}`, 'c']]) : undefined), mark: (i, j) => (i === r && j === c ? 'now' : null) });
      X[r][c] = x; rs[r] -= x; rd[c] -= x;
      const openR = cr.filter(q => !q).length, openC = cc.filter(q => !q).length;
      let after;
      if (rs[r] === 0 && rd[c] === 0) {
        const last = openR === 1 && openC === 1;
        if (last) { cr[r] = cc[c] = true; after = 'Всё вывезли и всё привезли. План готов.'; }
        else {
          zero = true;
          if (openR > 1) { cr[r] = true; after = `Склад ${A(r)} опустел, и магазин ${B(c)} сразу всё получил. Закрываем только что-то одно — строку ${A(r)}. Столбец ${B(c)} оставляем с нулём: позже поставим туда 0, и эта клетка будет считаться занятой.`; }
          else { cc[c] = true; after = `Кончилось и там, и там. Закрываем только столбец ${B(c)}, а строку ${A(r)} оставляем с нулём: позже поставим туда 0.`; }
        }
      } else if (rs[r] === 0) { cr[r] = true; after = `Склад ${A(r)} опустел, закрываем строку. Магазину ${B(c)} осталось привезти ${N} − ${x} = ${rd[c]}.`; }
      else { cc[c] = true; after = `Магазин ${B(c)} получил всё, закрываем столбец. На складе ${A(r)} осталось ${S} − ${x} = ${rs[r]}.`; }
      steps.push(step({
        tag: 'put', name: only ? `Последняя клетка: ${way(r, c)}` : `Сколько везём ${way(r, c)}`,
        say: [(only ? 'Осталась одна незакрытая клетка, выбирать не из чего. ' : '') + 'Везём как можно больше: либо всё, что осталось на складе, либо всё, что нужно магазину. Берём меньшее из двух чисел.'],
        boards: [xb], after,
      }));
      k++;
    }
    const occ = cells(X), prods = occ.map(([r, c, x]) => F(x * p.cost[r][c])), F0 = total(p, X);
    const plan = () => board('t', p, X, {});
    const basis = m + n - 1;
    steps.push(step({
      tag: 'count', name: 'Проверяем число занятых клеток',
      say: ['Для следующего задания занятых клеток должно быть ровно столько: строки + столбцы − 1. Считаем и сравниваем.'],
      boards: [plan(), lines('k', [
        ['занято клеток: ', cell(occ.length, Object.assign(T.calc(occ.length, [num(occ.length)], 'посчитать клетки, где стоит количество груза'), { from: `клетки ${occ.map(([r, c]) => way(r, c)).join(', ')}` }))],
        [`должно быть: ${m} + ${n} − 1 = `, cell(basis, T.calc(basis, [`${m} + ${n} − 1`, num(basis)], 'число складов + число магазинов − 1'))]])],
      after: 'Числа совпали, план годится для метода потенциалов.',
    }), costStep(p, X, occ, prods, F0, 'Это ответ на задание 4.1.'));
    return { X, steps, tie, zero, F: F0 };
  }

  const costStep = (p, X, occ, prods, F0, tail) => step({
    tag: 'cost', name: 'Сколько стоит план',
    say: ['В каждой занятой клетке умножаем тариф на количество груза. Потом всё складываем.'],
    rule: `F = сумма: ${ma('тариф')} × ${mc('сколько везём')}`,
    boards: [board('t', p, X, {}), lines('k', [
      ...occ.map(([r, c, x], i) => [`${way(r, c)}: ${p.cost[r][c]} · ${x} = `, cell(prods[i], T.product(p.cost[r][c], x, `${ma('тариф')} × ${mc('груз')}`), [[`t:${r}:${c}:c`, 'a'], [`t:${r}:${c}:x`, 'c']])]),
      [`${v('F')} = `, cell(F0, T.calc(F0, T.sumParts(prods), 'сложить все строчки выше', T.sumLines(prods)), prods.map((_, i) => [`k:${i}:0`, 'a']), { tag: 'F' })],
    ])],
    after: `${v('F')} = ${F0}. ${tail || ''}`,
  });

  /* ---------- 4.2. Метод потенциалов ---------- */
  function potentials(p, X) {
    const m = p.s.length, n = p.d.length, u = Array(m).fill(null), w = Array(n).fill(null), order = [];
    u[0] = 0;
    let go = true;
    while (go) {
      go = false;
      for (const [r, c] of cells(X)) {
        if (u[r] !== null && w[c] === null) { w[c] = p.cost[r][c] - u[r]; order.push(['v', c, r, c]); go = true; }
        else if (u[r] === null && w[c] !== null) { u[r] = p.cost[r][c] - w[c]; order.push(['u', r, r, c]); go = true; }
      }
    }
    return { u, w, order };
  }
  function findCycle(X, r0, c0) {
    const occ = cells(X), prev = new Map(), seen = new Set(['r' + r0]), queue = [['r', r0]];
    while (queue.length) {
      const [t, i] = queue.shift();
      if (t === 'c' && i === c0) break;
      for (const [r, c] of occ) {
        const to = t === 'r' ? (r === i ? ['c', c] : null) : c === i ? ['r', r] : null;
        if (to && !seen.has(to.join(''))) { seen.add(to.join('')); prev.set(to.join(''), [t + i, [r, c]]); queue.push(to); }
      }
    }
    const path = [];
    for (let at = 'c' + c0; at !== 'r' + r0;) { const [b, e] = prev.get(at); path.unshift(e); at = b; }
    return [[r0, c0], ...path];
  }

  function improve(p, X0, F0) {
    const steps = [], m = p.s.length, n = p.d.length;
    let X = X0, cost = F0, it = 0, tieTheta = false, tieDelta = false, alt = false, maxLen = 0;
    while (it < 8) {
      const { u, w, order } = potentials(p, X);
      if (u.includes(null) || w.includes(null)) return null;
      const pos = (t, i) => order.findIndex(q => q[0] === t && q[1] === i);
      const mk = (t, i) => {
        if (t === 'u' && i === 0) {
          const c0 = T.calc(0, ['0'], 'договорились начинать с нуля'); c0.from = 'начинаем всегда с нуля, так договорились';
          return auto(0, c0, [], { ord: -1 });
        }
        const [, , r, c] = order[pos(t, i)], tar = p.cost[r][c], known = t === 'u' ? w[c] : u[r], val = tar - known;
        const me = t === 'u' ? U(i) : V(i), other = t === 'u' ? V(c) : U(r);
        const cl = T.calc(val, T.chain(`${ma(tar)} − ${mc(par(known))}`, T.minus(tar, known)), `${ma('тариф занятой клетки')} − ${mc('известный потенциал')}`, [
          `Клетка ${way(r, c)} занята, её тариф ${ma(tar)}. Значит, ${U(r)} + ${V(c)} = ${tar}.`,
          `${other} = ${mc(known)} уже знаем. Остаётся ${me} = ${tar} − ${par(known)}.`,
          ...(known < 0 ? T.finish('Два минуса рядом превращаются в плюс: ', [F(tar), F(-known)]) : known ? T.sumLines([F(tar), F(-known)]) : [])],
          [[tar + known, 'Известный потенциал нужно вычесть из тарифа, а не прибавить.'], [-val, 'Вычтено наоборот: из тарифа вычитаем потенциал.']]);
        return cell(val, cl, [[`t:${r}:${c}:c`, 'a'], [t === 'u' ? `t:v:${c}` : `t:u:${r}`, 'c']], { ord: pos(t, i) });
      };
      const it1 = it === 0;
      steps.push(step({
        tag: 'pot', it, name: it1 ? 'Находим потенциалы' : 'Новые потенциалы',
        say: it1 ? [`У каждого склада и магазина появляется число — потенциал. Представь посредника: за вывоз со склада он берёт ${v('u')}, за доставку в магазин ${v('v')}. На маршрутах, которыми уже пользуемся, его плата ровно равна тарифу: ${v('u')} + ${v('v')} = тариф.`,
          `Начинаем с ${U(0)} = 0. Ищем занятую клетку, у которой один потенциал уже известен, и находим второй: из тарифа вычитаем известный.`]
          : ['План изменился, поэтому потенциалы считаем заново, по новым занятым клеткам. Снова начинаем с нуля.'],
        rule: `новый потенциал = ${ma('тариф занятой клетки')} − ${mc('известный потенциал')}`,
        boards: [board('t', p, X, { u: u.map((_, i) => mk('u', i)), vv: w.map((_, j) => mk('v', j)) })],
      }));
      const pu = () => u.map(x => auto(x)), pv = () => w.map(x => auto(x));
      const dl = p.cost.map((row, r) => row.map((c, j) => (X[r][j] === null ? c - u[r] - w[j] : null)));
      const dCell = (r, c, ask) => {
        if (dl[r][c] === null) return null;
        const s = u[r] + w[c], t = p.cost[r][c], val = dl[r][c];
        const cl = T.calc(val, T.chain(`${ma(t)} − (${mb(u[r])} ${w[c] < 0 ? '−' : '+'} ${mc(Math.abs(w[c]))})`, `${t} − ${par(s)}`, T.minus(t, s)), `${ma('тариф')} − (${mb('u строки')} + ${mc('v столбца')})`, [
          `Сначала плата посредника: ${T.sumLines([F(u[r]), F(w[c])])[0]}`,
          ...(s ? T.finish(s < 0 ? `Теперь из тарифа вычитаем её: ${t} − (${num(s)}). Два минуса рядом — это плюс: ` : 'Теперь из тарифа вычитаем её: ', [F(t), F(-s)]) : [`Из тарифа вычитаем ноль, остаётся ${t}.`])],
          [[-val, 'Вычтено наоборот: из тарифа вычитаем сумму потенциалов.'], [t + s, s < 0 ? 'Сумма потенциалов отрицательная. Вычесть её — значит прибавить.' : 'Сумму потенциалов нужно вычесть.'], [t - u[r] + w[c], `Вычитать нужно и ${v('u')}, и ${v('v')}. Скобки обязательны.`], [s, 'Это только плата посредника. Вычти её из тарифа.']]);
        return { v: F(val), calc: cl, ask, quiet: !ask, refs: [[`t:${r}:${c}:c`, 'a'], [`t:u:${r}`, 'b'], [`t:v:${c}`, 'c']] };
      };
      steps.push(step({
        tag: 'delta', it, name: 'Оценки пустых клеток',
        say: ['Для каждой пустой клетки сравниваем настоящий тариф с тем, что взял бы посредник. Разницу называют оценкой и обозначают Δ.',
          'Если Δ меньше нуля, возить здесь напрямую дешевле, чем через нынешние маршруты. Значит, план можно улучшить.'],
        rule: `Δ = ${ma('тариф')} − (${mb('u строки')} + ${mc('v столбца')})`,
        boards: [board('t', p, X, { u: pu(), vv: pv(), d: (r, c) => dCell(r, c, true) })],
      }));
      const flat = dl.flatMap((row, r) => row.map((x, c) => [r, c, x])).filter(q => q[2] !== null).sort((a, b) => a[2] - b[2]);
      const best = flat[0], done = best[2] >= 0, view = o => board('t', p, X, { u: pu(), vv: pv(), d: (r, c) => dCell(r, c, false), ...o });
      steps.push(step({
        tag: 'opt', it, name: 'План уже лучший?',
        say: ['Если все Δ больше нуля или равны нулю, дешевле уже не сделать. Если есть хоть один минус, план улучшаем.'],
        boards: [view()],
        go: { type: 'choice', q: 'Есть ли отрицательные оценки?', options: [{ t: 'Есть, улучшаем', ok: !done }, { t: 'Нет, план лучший', ok: done }],
          tell: done ? `Все оценки не меньше нуля. План оптимален, ${v('F')} = ${cost}.` : `Отрицательная оценка: ${flat.filter(q => q[2] < 0).map(([r, c, x]) => `${D(r, c)} = ${num(x)}`).join(', ')}. Улучшаем.` },
      }));
      if (done) { alt = flat.some(q => q[2] === 0); break; }
      if (flat[1] && flat[1][2] === best[2]) tieDelta = true;
      const [r0, c0, dv] = best;
      if (flat.filter(q => q[2] < 0).length > 1) steps.push(step({
        tag: 'enter', it, name: 'Выбираем клетку, которую займём', say: ['Минусов несколько. Берём самый отрицательный: на нём экономия с каждой единицы груза больше всего.'], boards: [view()],
        go: { type: 'pick', board: 't', targets: [[r0, c0]], q: 'Нажми на клетку с самой отрицательной оценкой.',
          bad: (r, c) => (dl[r][c] === null ? 'Эта клетка уже занята.' : dl[r][c] < 0 ? 'Тоже минус, и так тоже можно. Но договоримся брать самый отрицательный.' : `Здесь Δ = ${num(dl[r][c])}, экономии не будет.`),
          hint: 'Из чисел с минусом выбери то, у которого цифра больше.', tell: `Самая отрицательная — ${D(r0, c0)} = ${num(dv)}. Занимаем клетку ${way(r0, c0)}.`,
          not: flat.filter(q => q[2] < 0).slice(1).map(([r, c, x]) => [`Почему не ${way(r, c)}?`, `Там ${num(x)}: каждая единица груза сэкономит ${-x}, а здесь ${-dv}. Начать оттуда тоже можно, стоимость в конце выйдет та же. Но договоримся брать самый большой минус.`]) },
      }));
      const cyc = findCycle(X, r0, c0), sign = (r, c) => { const i = cyc.findIndex(q => q[0] === r && q[1] === c); return i < 0 ? null : i % 2 ? '−' : '+'; };
      maxLen = Math.max(maxLen, cyc.length);
      const alternating = cyc.map(([r, c], i) => (i ? (i % 2 ? ' − ' : ' + ') : '') + p.cost[r][c]).join(''), Xn = X;
      steps.push(step({
        tag: 'cycle', it, name: 'Строим цикл',
        say: [`Начинаем в клетке ${way(r0, c0)}, ставим в ней «+». Идём по строке до занятой клетки, там поворачиваем и идём по столбцу, потом опять по строке — и так, пока не вернёмся в начало.`,
          'Поворачивать можно только в занятых клетках. В углах знаки чередуются: плюс, минус, плюс, минус.'],
        boards: [view({ path: cyc, sign, mark: (r, c) => (r === r0 && c === c0 ? 'now' : null) })],
        go: { type: 'pick', many: true, board: 't', targets: cyc.slice(1), q: `Нажми на остальные углы цикла (их ${cyc.length - 1}).`,
          bad: (r, c) => (r === r0 && c === c0 ? 'Это начало цикла, оно уже отмечено.' : Xn[r][c] === null ? 'Эта клетка пустая. Поворачивать можно только в занятых.' : 'Клетка занята, но цикл через неё не проходит: из неё не вернуться в начало, шагая по занятым клеткам.'),
          hint: `Из начала иди по ${A(r0)}-строке до занятой клетки, из неё — по столбцу до другой занятой. Последний угол стоит в столбце ${B(c0)}.`,
          tell: `Цикл: ${cyc.map(([r, c], i) => `${A(r)}${B(c)}&nbsp;(${i % 2 ? '−' : '+'})`).join(' → ')} → начало. Проверка: ${alternating} = ${num(dv)}. Это и есть ${D(r0, c0)}: столько прибавится к стоимости, если провезти по циклу одну единицу.`,
          not: [['Почему не другие клетки?', 'В пустых поворачивать нельзя. А если повернуть в другой занятой, в начало уже не вернуться: такой замкнутый путь всегда ровно один.']] },
      }));
      const minus = cyc.filter((_, i) => i % 2), vals = minus.map(([r, c]) => X[r][c]), th = Math.min(...vals);
      if (vals.filter(x => x === th).length > 1) tieTheta = true;
      const tc = T.calc(th, [num(th)], `наименьшее число в клетках с «−»`, [`В клетках с минусом стоят ${vals.join(' и ')}. Забрать больше ${th} нельзя: в одной из них груза не хватит.`],
        [[Math.max(...vals), 'Столько забрать нельзя: в другой клетке с минусом груза меньше.']]);
      tc.from = `меньшее из чисел в клетках с «−»: ${vals.join(' и ')}`;
      const leave = minus.find(([r, c]) => X[r][c] === th), Y = copy(X);
      cyc.forEach(([r, c], i) => { Y[r][c] = (X[r][c] || 0) + (i % 2 ? -th : th); });
      steps.push(step({
        tag: 'theta', it, name: 'Сколько перевезти по циклу',
        say: [`Из клеток с «−» груз забираем, в клетки с «+» добавляем. Забрать больше, чем лежит, нельзя. Поэтому ${TH} — самое маленькое число среди клеток с «−».`],
        boards: [view({ path: cyc, sign, d: null }), lines('k', [[`${TH} = `, cell(th, tc, minus.map(([r, c]) => [`t:${r}:${c}:x`, 'a']), { tag: 'th' })]])],
      }));
      const Yb = copy(Y);
      Yb[leave[0]][leave[1]] = null;
      steps.push(step({
        tag: 'shift', it, name: 'Новый план',
        say: [`Где «+» — прибавляем ${TH}, где «−» — вычитаем. Остальные клетки не трогаем. Суммы по строкам и столбцам при этом не меняются.`],
        rule: `новое = ${ma('старое')} ± ${mb(TH)}`,
        boards: [view({ path: cyc, sign, d: null, title: 'Было', u: undefined, vv: undefined }), lines('k', [[`${TH} = `, auto(th, null, [], { was: '#th' })]]),
          board('n', p, Y, { title: 'Стало', x: (r, c) => {
            const i = cyc.findIndex(q => q[0] === r && q[1] === c);
            if (i < 0) return undefined;
            const old = X[r][c] || 0, pl = i % 2 === 0, x = Y[r][c];
            const cl = T.calc(x, T.chain(`${ma(old)} ${pl ? '+' : '−'} ${mb(th)}`, num(x)), `${ma('старое число')} ${pl ? '+' : '−'} ${mb('θ')}`,
              [`В этой клетке знак «${pl ? '+' : '−'}», поэтому ${pl ? 'прибавляем' : 'вычитаем'} ${th}.` + (X[r][c] === null ? ' Клетка была пустой, то есть там был 0.' : '')],
              [[pl ? old - th : old + th, `В этой клетке знак «${pl ? '+' : '−'}», нужно ${pl ? 'прибавить' : 'вычесть'}.`]]);
            return cell(x, cl, [[`t:${r}:${c}${X[r][c] === null ? '' : ':x'}`, 'a'], ['k:0:0', 'b']]);
          } })],
        after: `В клетке ${way(...leave)} стало 0, она освобождается.` + (tieTheta && cells(Yb).some(q => q[2] === 0) ? ' Ещё в одной клетке тоже 0, но её оставляем занятой: иначе занятых клеток станет меньше, чем нужно.' : ''),
      }));
      const nf = cost + dv * th;
      const fc = T.calc(nf, T.chain(`${ma(cost)} + ${mb(par(dv))} · ${mc(th)}`, T.sumParts([cost, dv * th])), `${ma('старая стоимость')} + ${mb('Δ')} × ${mc('θ')}`,
        [`Каждая единица по циклу меняет стоимость на ${num(dv)}. Перевезли ${th}: ${num(dv)} · ${th} = ${num(dv * th)}.`, T.sumLines([F(cost), F(dv * th)])[0]],
        [[cost - dv * th, 'Стоимость должна уменьшиться: Δ отрицательная.']]);
      steps.push(step({
        tag: 'newF', it, name: 'Новая стоимость',
        say: ['Пересчитывать всё заново не нужно. Каждая единица, проехавшая по циклу, меняет стоимость ровно на Δ.'],
        boards: [board('n', p, Yb, { title: 'Новый план' }), lines('k', [[`было: ${v('F')} = `, auto(cost, null, [], { was: '#F' })], [`${D(r0, c0)} = `, auto(dv, null, [], { was: `*:${r0}:${c0}:d` })], [`${TH} = `, auto(th, null, [], { was: '#th' })], [`стало: ${v('F')} = `, cell(nf, fc, [['k:0:0', 'a'], ['k:1:0', 'b'], ['k:2:0', 'c']], { tag: 'F' })]])],
        after: 'План изменился. Проверяем его заново: потенциалы, оценки.',
      }));
      X = Yb; cost = nf; it++;
    }
    steps.push(step({
      tag: 'answer', it, name: 'Ответ', go: { type: 'read' },
      say: [`Наименьшая стоимость ${v('F')}<sub>min</sub> = ${cost}. Ниже — план перевозок: в каждой клетке сколько везём, в пустых ноль.`,
        ...(alt ? ['Среди оценок есть ноль. Значит, существует ещё один план с такой же стоимостью. Засчитывается любой из них.'] : [])],
      boards: [board('t', p, X, {}), T.matrix('x', X.map(row => row.map(q => q || 0)), { title: 'Ответ в виде матрицы', cell: (r, c) => (X[r][c] === null ? { note: 'Сюда ничего не везём, поэтому 0.' } : { was: `*:${r}:${c}:x` }) })],
      after: `${v('F')}<sub>min</sub> = ${cost}. Это ответ на задание 4.2.`,
    }));
    return { X, F: cost, steps, it, tieTheta, tieDelta, alt, maxLen };
  }

  /* ---------- Генератор ---------- */
  function makeT(r, lvl) {
    return T.search(r, () => {
      const m = 3, n = lvl === 2 && r.next() < 0.35 ? 4 : 3, hi = lvl ? 7 : 5;
      const s = Array.from({ length: m }, () => r.int(1, hi) + (n > 3 ? 1 : 0)), sum = s.reduce((a, b) => a + b, 0), d = [];
      let rest = sum;
      for (let j = 0; j < n - 1; j++) { const x = r.int(1, Math.max(1, rest - (n - 1 - j))); d.push(x); rest -= x; }
      if (rest < 1) return null;
      d.push(rest);
      return { s, d: r.shuffle(d), cost: s.map(() => d.map(() => r.int(1, 9))) };
    }, p => {
      if (p.d.some(x => x > 12)) return false;
      const a = minCost(p);
      if (a.tie || (lvl < 2 && a.zero)) return false;
      const b = improve(p, a.X, a.F);
      if (!b || b.tieDelta || b.tieTheta || b.it > 3) return false;
      if (lvl === 0) return b.it === 1 && b.maxLen === 4;
      if (lvl === 1) return b.it >= 1 && b.it <= 2;
      return b.it >= 1 && (a.zero || p.d.length > 3 || b.it >= 2 || b.maxLen > 4);
    });
  }

  /* ---------- Задачи ---------- */
  const askT = (p, text) => ({ ask: `<p>${text}</p>`, given: [given(p)] });
  const finalT = (p, X, Fv, check) => {
    const m = p.s.length, n = p.d.length;
    const read = get => p.s.map((_, r) => p.d.map((__, c) => get(`f:${r}:${c}:x`) || F(0)));
    const wrong = get => {
      const Y = read(get), f = get('q:0:0');
      for (let r = 0; r < m; r++) for (let c = 0; c < n; c++) if (Y[r][c].n < 0) return `В клетке ${way(r, c)} отрицательный груз, так не бывает.`;
      for (let r = 0; r < m; r++) { const s = T.sum(Y[r]); if (!eq(s, p.s[r])) return `Со склада ${A(r)} у тебя вывезено ${num(s)}, а там ${p.s[r]}. Должно уехать всё.`; }
      for (let c = 0; c < n; c++) { const s = T.sum(Y.map(row => row[c])); if (!eq(s, p.d[c])) return `В магазин ${B(c)} у тебя приехало ${num(s)}, а нужно ${p.d[c]}.`; }
      const real = T.sum(Y.flatMap((row, r) => row.map((x, c) => T.mul(x, p.cost[r][c]))));
      if (!eq(real, f)) return `Груз везде сходится, но стоимость твоего плана — ${num(real)}, а записано ${num(f)}. Пересчитай ${v('F')}.`;
      return check(Y, real);
    };
    return {
      boards: [board('f', p, X, { x: (r, c) => ({ v: F(X[r][c] || 0), ask: true, blank: true }) }), lines('q', [[`${v('F')} = `, { v: F(Fv), ask: true }]])],
      wrong, accept: get => !wrong(get), note: 'Клетки, куда ничего не везём, можно оставить пустыми.',
    };
  };
  /* В каком уроке учат каждому шагу: на него ссылаются числа, посчитанные до упражнения */
  const LESSONS = { put: 'tr-2', cost: 'tr-2', pot: 'tr-3', delta: 'tr-4', theta: 'tr-5', shift: 'tr-5', newF: 'tr-5' };
  const improveFrom = (p, a) => { const b = improve(p, a.X, a.F); T.early([...a.steps, ...b.steps], 'tr2', LESSONS); return b; };
  task('tr1', {
    name: 'Задание 4.1: метод минимальной стоимости', levels: LV3, need: 1, exam: 1, make: makeT,
    build(p) {
      const a = minCost(p);
      return { ...askT(p, 'Составь план перевозок методом минимальной стоимости.'), steps: a.steps,
        final: finalT(p, a.X, a.F, Y => (Y.every((row, r) => row.every((x, c) => eq(x, a.X[r][c] || 0))) ? null
          : 'План допустимый: всё вывезено и всё привезено. Но метод минимальной стоимости даёт другой. На каждом шаге бери самый маленький тариф из незакрытых и вези туда максимум.')) };
    },
  });
  task('tr2', {
    name: 'Задание 4.2: метод потенциалов', levels: LV3, need: 1, exam: 1, make: makeT,
    build(p) {
      const a = minCost(p), b = improveFrom(p, a);
      return { ...askT(p, 'План методом минимальной стоимости уже составлен. Улучши его методом потенциалов до оптимального.'),
        given: [given(p), board('g2', p, a.X, { title: `План из задания 4.1, F = ${a.F}` })], givenSolo: [given(p)], askSolo: '<p>Найди план с наименьшей стоимостью.</p>',
        steps: b.steps, final: finalT(p, b.X, b.F, (Y, real) => (eq(real, b.F) ? null : `План допустимый, но не самый дешёвый: ${num(real)}. Бывает меньше. Посчитай оценки ещё раз и найди минус.`)) };
    },
  });
  const part = (id, name, need, text, tags, o = {}) => task(id, {
    name, levels: LV2, need, make: (r, lvl) => makeT(r, lvl ? 1 : 0),
    build(p) {
      const s = improveFrom(p, minCost(p)).steps.filter(q => q.it === 0 && tags.includes(q.tag));
      return { ask: `<p>${text}</p>`, steps: s, ...o };
    },
  });
  part('pot', 'Потенциалы', 2, 'План перевозок уже составили, как в задании 4.1. Найди для него потенциалы.', ['pot']);
  part('delta', 'Оценки', 2, 'План и потенциалы уже нашли. Посчитай оценки пустых клеток.', ['delta', 'opt']);
  part('cycle', 'Цикл и сдвиг', 2, 'План, потенциалы и оценки уже нашли. Построй цикл и перевези груз.', ['cycle', 'theta', 'shift', 'newF']);

  task('trread', {
    name: 'Читаем таблицу', levels: null, need: 2,
    make(r) {
      const p = makeT(r, 1), open = r.next() < 0.4;
      if (open) p.s[r.int(0, 2)] += r.int(1, 3);
      const q = []; while (q.length < 2) { const z = [r.int(0, 2), r.int(0, 2)]; if (z[0] !== z[1] && !q.some(y => y.join() === z.join())) q.push(z); }
      return { ...p, q };
    },
    build(p) {
      const empty = p.s.map(() => p.d.map(() => null)), S = p.s.reduce((a, b) => a + b, 0), N = p.d.reduce((a, b) => a + b, 0), same = S === N;
      return { ask: '<p>Разберись, что где записано.</p>', steps: [
        ...p.q.map(([r, c]) => step({
          name: `Сколько стоит везти ${way(r, c)}?`, say: ['Склады — это строки, магазины — столбцы. Тариф стоит на их пересечении.'], boards: [board('t', p, empty)],
          go: { type: 'pick', board: 't', targets: [[r, c]], q: `Нажми на клетку ${way(r, c)}.`, bad: (i, j) => (i === c && j === r ? 'Склад и магазин перепутаны. Склад — это строка.' : `Это маршрут ${way(i, j)}.`),
            hint: `Строка ${A(r)}, столбец ${B(c)}.`, tell: `Тариф ${p.cost[r][c]}: столько стоит перевезти одну единицу груза ${way(r, c)}.` } })),
        step({ name: 'Хватает ли груза', say: ['Складываем всё, что есть на складах, и всё, что нужно магазинам.'], boards: [board('t', p, empty), lines('k', [
          ['на складах всего: ', cell(S, T.calc(S, T.sumParts(p.s), 'сложить числа слева'), p.s.map((_, i) => [`t:s:${i}`, 'a']), { tag: 'S' })],
          ['магазинам нужно: ', cell(N, T.calc(N, T.sumParts(p.d), 'сложить числа сверху'), p.d.map((_, i) => [`t:d:${i}`, 'c']), { tag: 'N' })]])] }),
        step({ name: 'Закрытая или открытая', say: ['Если суммы равны, задача закрытая и её можно сразу решать. Если нет — открытая, сначала нужно добавить выдуманный склад или магазин.'], boards: [lines('k', [['на складах ', auto(S, null, [], { was: '#S' }), ', магазинам нужно ', auto(N, null, [], { was: '#N' })]])],
          go: { type: 'choice', q: 'Какая это задача?', options: [{ t: 'Закрытая', ok: same }, { t: 'Открытая', ok: !same }],
            tell: same ? `${S} = ${N}, задача закрытая. Можно решать.` : `${S} ≠ ${N}. Лишние ${S - N} добавили бы как выдуманный магазин с тарифами 0.` } }),
      ] };
    },
  });

  T.tr = { minCost, improve, board, given, total, makeT };
})(window.T);
