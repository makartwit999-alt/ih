/* Линейное программирование: канонический вид, искусственный базис, симплекс-метод.
   Во всей теме одно правило: строка цели записана как «цель − … = число»,
   ищем самое отрицательное число в ней, останавливаемся, когда минусов не осталось. */
(T => {
  'use strict';
  const { F, num, par, ma, mb, mc, v, cell, auto, lines, step, task, eq, isZ, cmp, X } = T;
  const LV3 = ['Лёгкий', 'Как на экзамене', 'С подвохом'], LV2 = ['Проще', 'Сложнее'];
  const VH = k => (k === 'y' ? v('y') : v('x', +k.slice(1))), W = v('W'), Z = v('z');
  const minus = a => a.map(T.neg);
  const REL = { le: '≤', ge: '≥' };

  /* ---------- Доска: симплекс-таблица ---------- */
  function table(id, tab, o = {}) {
    const get = o.cell || (() => null);
    const line = (key, name, a, b, extra = {}) => ({
      key, name, ...extra,
      cells: a.map((x, k) => ({ v: x, ...get(key, k) })), b: { v: b, ...get(key, 'b') }, q: o.q ? o.q(key) : null,
    });
    const rows = tab.rows.map((r, i) => line(String(i), o.name && o.name[i] ? o.name[i] : VH(r.base), r.a, r.b));
    if (o.raw) rows.push({ key: 'r', name: o.raw.name, faded: true, cells: o.raw.a.map((x, k) => ({ v: x, ...o.raw.from(k) })), b: { v: o.raw.b, ...o.raw.from('b') }, q: null });
    if (tab.idx) rows.push(line('z', tab.idx.name, tab.idx.a, tab.idx.b, { goal: true }));
    return { kind: 'simplex', id, title: o.title, cols: tab.cols.map(VH), rows, ratio: !!o.q, col: o.col, row: o.row, reveal: o.reveal, asOf: o.asOf };
  }

  const ineq = (c, i, n) => `${T.linear(c.a, c.a.map((_, j) => X(j + 1)))} ${REL[c.op]} ${num(c.b)}`;
  const given = (p, id = 'g') => T.system(id, p.cons.map(c => c.a), p.cons.map(c => c.b), {
    rel: p.cons.map(c => REL[c.op]),
    lead: `${T.linear(p.c, p.c.map((_, j) => X(j + 1)))} → max`,
    tail: p.c.map((_, j) => `${X(j + 1)} ≥ 0`).join(', '),
  });

  /* Числа для примера к i-му условию. Условие выполнено с запасом, а разница не совпадает с числами, которые уже есть на экране.
     Лучше, когда одни и те же числа годятся для всех условий сразу */
  const leftOf = (c, x) => c.a.reduce((s, a, j) => s + a * x[j], 0), gap = (c, x) => (c.op === 'le' ? c.b - leftOf(c, x) : leftOf(c, x) - c.b);
  function sample(p, i) {
    const list = [];
    for (let s = 1; s < 9; s++) for (let a = s; a >= 0; a--) list.push([a, s - a]);
    const clear = (c, x) => x[0] && x[1] && x[0] !== x[1] && ![c.b, leftOf(c, x)].includes(gap(c, x));
    const find = (cons, neat) => list.find(x => cons.every(c => gap(c, x) > 0 && (!neat || clear(c, x))));
    return find(p.cons, true) || find([p.cons[i]], true) || find([p.cons[i]]);
  }

  /* ---------- Решение целиком; каждый шаг помечен tag и phase ---------- */
  function solve(p) {
    const n = p.c.length, m = p.cons.length, steps = [], path = [];
    let phase = 1;
    const push = (tag, o) => steps.push(step({ tag, phase, ...o }));
    const sv = i => 'x' + (n + i + 1), g = p.cons.findIndex(c => c.op === 'ge');

    /* Неравенства → равенства */
    p.cons.forEach((c, i) => {
      const s = VH(sv(i)), left = T.linear(c.a, c.a.map((_, j) => X(j + 1))), le = c.op === 'le', b = num(c.b);
      const x = sample(p, i), L = T.dot(c.a.map((a, j) => [a, x[j]]), `${ma('число перед буквой')} × ${mc('значение буквы')}, всё сложить`, { names: x.map((_, j) => X(j + 1)) });
      const l = num(L.v), d = F(gap(c, x)), k = num(d);
      const D = T.calc(d, [le ? `${ma(F(c.b))} − ${mc(L.v)}` : `${ma(L.v)} − ${mc(F(c.b))}`, k], le ? `${ma('число справа')} − ${mc('что вышло слева')}` : `${ma('что вышло слева')} − ${mc('число справа')}`,
        [le ? `Справа ${b}, слева вышло ${l}. Вычитаем: ${b} − ${l} = ${k}.` : `Слева вышло ${l}, справа ${b}. Вычитаем: ${l} − ${b} = ${k}.`]);
      push('canon', {
        name: `${i + 1}-е условие: вместо «${REL[c.op]}» получаем «=»`, figure: { type: 'slack', p, i, x },
        say: [(le ? `${left} ≤ ${b}: слева может выйти меньше, чем ${b}. Новая переменная ${s} — это сколько до ${b} не хватает.`
          : `${left} ≥ ${b}: слева может выйти больше, чем ${b}. Новая переменная ${s} — это сколько вышло лишнего.`) + ' Как и все переменные в задаче, она не бывает меньше нуля.',
        `Проверим на числах. Возьмём ${T.trial(x)}: при них условие выполнено. Подошли бы и любые другие такие числа.`],
        boards: [given(p), T.trialBoard(x, 'Пример, в решение его не пишут', 'в условии'), lines('k', [
          ['слева: ', auto(L.v, L, x.flatMap((_, j) => [[`g:${i}:${j}`, 'a'], [`x:${j}:0`, 'c']]))],
          [le ? `до ${b} не хватает: ` : 'лишнее: ', auto(d, D, le ? [[`g:${i}:${x.length}`, 'a'], ['k:0:0', 'c']] : [['k:0:0', 'a'], [`g:${i}:${x.length}`, 'c']])]])],
        go: {
          type: 'choice', q: `Как поставить ${s} в левую часть, чтобы вышло равенство, а сама ${s} была не меньше нуля?`,
          options: [
            { t: `Прибавить: ${left} + ${s} = ${b}`, ok: le, why: 'Почему не прибавить?',
              no: le ? null : `Тогда ${l} + ${s} = ${b}: к ${l} прибавили, а стало меньше. Так бывает, только если ${s} = −${k}, ведь ${l} + (−${k}) = ${l} − ${k} = ${b}. А меньше нуля ${s} быть не может.` },
            { t: `Вычесть: ${left} − ${s} = ${b}`, ok: !le, why: 'Почему не вычесть?',
              no: !le ? null : `Тогда ${l} − ${s} = ${b}: из ${l} вычли, а стало больше. Так бывает, только если ${s} = −${k}, ведь ${l} − (−${k}) = ${l} + ${k} = ${b}. А меньше нуля ${s} быть не может.` }],
          tell: le ? `Слева ${l}, до ${b} не хватает ${k}. Прибавляем: ${l} + ${k} = ${b}. Вышло равенство, и ${s} = ${k} не меньше нуля. С другими числами будет так же: слева не больше ${b}, поэтому до ${b} нужно добавлять.`
            : `Слева ${l}, а нужно ${b}: лишнее ${k}. Вычитаем: ${l} − ${k} = ${b}. Вышло равенство, и ${s} = ${k} не меньше нуля. С другими числами будет так же: слева не меньше ${b}, поэтому лишнее нужно убирать.`,
        },
        after: le ? 'Запомни: «≤» — слева не хватает, поэтому прибавляем.' : 'Запомни: «≥» — слева лишнее, поэтому вычитаем.',
      });
    });

    /* Искусственная переменная */
    const cols = [...p.c.map((_, j) => 'x' + (j + 1)), ...p.cons.map((_, i) => sv(i)), ...(g >= 0 ? ['y'] : [])];
    const eqRow = (c, i) => [...c.a.map(x => F(x)), ...p.cons.map((_, k) => F(k === i ? (c.op === 'le' ? 1 : -1) : 0))];
    const eqBoard = (id, withY) => T.system(id, p.cons.map((c, i) => [...eqRow(c, i), ...(withY ? [F(i === g ? 1 : 0)] : [])]), p.cons.map(c => c.b), { vars: (withY ? cols : cols.filter(k => k !== 'y')).map(VH) });
    let tab = { cols, rows: p.cons.map((c, i) => ({ base: i === g ? 'y' : sv(i), a: [...eqRow(c, i), F(i === g ? 1 : 0)], b: F(c.b) })) };
    if (g >= 0) {
      const s = VH(sv(g)), b = num(p.cons[g].b), left = T.linear(p.cons[g].a, p.cons[g].a.map((_, j) => X(j + 1)));
      push('art', {
        name: 'Где не хватает базисной переменной',
        say: ['Симплекс-методу для старта нужен базис: в каждом уравнении должна быть своя переменная с коэффициентом +1, которой нет в других уравнениях.'],
        boards: [eqBoard('s', false)],
        go: {
          type: 'choice', q: 'В каком уравнении такой переменной нет?',
          options: p.cons.map((c, i) => ({ t: `В${i === 1 ? 'о' : ''} ${i + 1}-м`, ok: i === g, why: `Почему не в${i === 1 ? 'о' : ''} ${i + 1}-м?`, no: `Здесь есть ${VH(sv(i))}: перед ней +1, и в другом уравнении её нет. Базисная готова.` })),
          tell: `${T.inEq(g, true)} ${s} стоит с минусом. Если взять ${p.c.map((_, j) => X(j + 1)).join(' = ')} = 0, выйдет −${s} = ${b}, то есть ${s} = −${b}. Отрицательной она быть не может. Поэтому временно ставим подпорку — искусственную переменную ${v('y')}: ${left} − ${s} + ${v('y')} = ${b}.`,
        },
      });
    }
    const t0 = tab;
    push('table', {
      name: 'Заполняем первую таблицу',
      say: ['Каждое уравнение — это строка. В клетку пишем число, которое стоит перед переменной из заголовка столбца. Нет такой переменной в уравнении — пишем 0.',
        'Слева подписываем, кто в базисе. В столбец «Св. член» идёт число справа от «=».'],
      boards: [eqBoard('s', true), table('t', t0, { cell: (r, k) => {
        const i = +r, x = k === 'b' ? t0.rows[i].b : t0.rows[i].a[k], cl = T.calc(x, [num(x)], k === 'b' ? `число справа от «=» ${T.inEq(i)}` : `число перед ${VH(cols[k])} ${T.inEq(i)}`);
        cl.from = k === 'b' ? `справа от «=» ${T.inEq(i)}` : isZ(x) ? `${VH(cols[k])} ${T.inEq(i)} нет — значит, 0` : `${T.inEq(i)} стоит ${ma(T.term(x, VH(cols[k]), true))}` + (eq(T.abs(x), 1) ? ' — это ' + num(x) : '');
        cl.traps = [[T.neg(x), 'Знак потерялся: посмотри, что стоит перед этой переменной, плюс или минус.']];
        if (isZ(x)) cl.traps = [[F(1), `Переменной ${k === 'b' ? '' : VH(cols[k])} в этом уравнении нет, поэтому 0.`]];
        return { ask: true, calc: cl, refs: [[`s:${i}:${k === 'b' ? cols.length : k}`, 'a']] };
      } })],
    });

    /* Обнулить в строке цели число под базисной переменной */
    const fixIdx = (tag, name, raw, r, o) => {
      const k = tab.cols.indexOf(tab.rows[r].base), f = raw.a[k], src = tab.rows[r];
      const a = raw.a.map((x, c) => T.row(x, f, src.a[c]).v), b = T.row(raw.b, f, src.b).v;
      tab = { ...tab, idx: { name, a, b } };
      push(tag, {
        ...o,
        rule: `новое = ${ma('старое')} ${f.n < 0 ? '+' : '−'} ${eq(T.abs(f), 1) ? '' : mb(T.abs(f)) + ' × '}${mc(`число из строки ${VH(src.base)}`)}`,
        boards: [table('t', tab, { raw, cell: (key, c) => (key !== 'z' ? null : {
          ask: true, calc: T.row(c === 'b' ? raw.b : raw.a[c], f, c === 'b' ? src.b : src.a[c], `В строке ${VH(src.base)} в этом столбце стоит`, `В серой строке под ${VH(src.base)} стоит множитель`),
          refs: [[`t:r:${c}`, 'a'], [`t:${r}:${c}`, 'c'], ...(eq(T.abs(f), 1) ? [] : [[`t:r:${k}`, 'b']])] }) })],
      });
    };

    /* Одна итерация симплекс-метода */
    const iterate = G => {
      const idx = tab.idx, best = idx.a.reduce((q, x, k) => (cmp(x, idx.a[q]) < 0 ? k : q), 0), en = VH(tab.cols[best]), cols = tab.cols;
      const up = k => num(T.abs(idx.a[k]));
      push('in', {
        name: 'Кого вводим в базис',
        say: [`Смотрим на строку ${G}. Минус под переменной означает: если её увеличивать, ${G} растёт. Выбираем самое отрицательное число — от него рост быстрее всего.`],
        boards: [table('t', tab, { })],
        go: {
          type: 'pick', unit: 'cell', board: 't', targets: [['z', best]], q: `Нажми на самое отрицательное число в строке ${G}.`,
          bad: (r, c) => (r !== 'z' ? `Это не строка ${G}. Она самая нижняя.` : c === 'b' ? `Это само значение ${G}, а нужно число под какой-нибудь переменной.`
            : cmp(idx.a[c], 0) < 0 ? 'Тоже отрицательное, и так тоже можно дойти до ответа. Но договоримся брать самое отрицательное.' : `Здесь ${num(idx.a[c])}, минуса нет. От увеличения ${VH(cols[c])} цель не вырастет.`),
          hint: 'Среди чисел с минусом найди то, у которого цифра больше. Например, −5 меньше, чем −3.',
          tell: `Самое отрицательное — ${num(idx.a[best])} под ${en}. Значит, вводим ${en}. Её столбец называется разрешающим.`,
          not: [...idx.a.map((_, k) => k).filter(k => k !== best && idx.a[k].n < 0).map(k => [`Почему не ${VH(cols[k])}?`,
            `Под ней ${num(idx.a[k])}. Каждая единица ${VH(cols[k])} поднимет ${G} на ${up(k)}, а единица ${en} — на ${up(best)}. Начать с ${VH(cols[k])} тоже можно, ответ выйдет верный. Но договоримся брать самый большой минус.`]),
          ['Почему не остальные?', `Под ними нет минуса, от их роста ${G} не увеличится.`]],
        },
      });
      const rat = tab.rows.map(r => (cmp(r.a[best], 0) > 0 ? T.quotient(r.b, r.a[best], `${ma('св. член')} : ${mb('число из разрешающего столбца')}`) : null));
      const cand = rat.map((q, i) => [q, i]).filter(([q]) => q).sort((x, y) => cmp(x[0].v, y[0].v));
      const out = cand[0][1], piv = tab.rows[out].a[best], ou = VH(tab.rows[out].base);
      const ratioCells = ask => key => {
        if (key === 'z' || key === 'r') return null;
        const i = +key, q = rat[i], x = tab.rows[i].a[best];
        return q ? { v: q.v, ask, quiet: !ask, calc: q, refs: [[`t:${i}:b`, 'a'], [`t:${i}:${best}`, 'b']] }
          : { dash: true, tip: `В разрешающем столбце стоит ${num(x)}. На ${isZ(x) ? 'ноль делить нельзя' : 'отрицательное не делим'}: эта строка рост ${en} не ограничивает.` };
      };
      push('ratio', {
        name: `Насколько можно увеличить ${en}`,
        say: [`Каждая строка ставит свой потолок. Чтобы его найти, свободный член делим на число из разрешающего столбца в той же строке.`,
          'Делим только на положительные. Если там ноль или минус, ставим прочерк.'],
        rule: `отношение = ${ma('св. член')} : ${mb('число из разрешающего столбца')}`,
        boards: [table('t', tab, { col: best, q: ratioCells(true) })],
      });
      push('out', {
        name: 'Кого выводим из базиса',
        say: ['Берём строку с самым маленьким отношением. Если взять больше, одна из переменных уйдёт в минус, а это запрещено.'],
        boards: [table('t', tab, { col: best, q: ratioCells(false) })],
        go: {
          type: 'pick', unit: 'row', board: 't', targets: [[String(out), 'q']], q: 'Нажми на строку с самым маленьким отношением.',
          bad: r => (r === 'z' || r === 'r' ? `Строка ${G} в выборе не участвует.` : !rat[+r] ? 'Здесь прочерк, эта строка не участвует.' : `Здесь ${num(rat[+r].v)} (${T.approx(rat[+r].v)}). Есть отношение меньше.`),
          hint: 'Если дроби трудно сравнить, переведи их в десятичные: раздели верх на низ.',
          tell: (cand.length > 1 ? `Сравниваем: ${cand.map(([q]) => (q.v.d > 1 ? `${num(q.v)} ${T.approx(q.v)}` : num(q.v))).join(' и ')}. Меньше ${num(cand[0][0].v)}.` : `Отношение одно: ${num(cand[0][0].v)}.`) +
            ` Выводим ${ou}. На пересечении строки ${ou} и столбца ${en} стоит ${num(piv)} — это разрешающий элемент.`,
          not: tab.rows.map((r, i) => {
            const who = VH(r.base), x = r.a[best], b = tab.rows[out].b;
            if (i === out) return null;
            return [`Почему не строка ${who}?`, rat[i]
              ? `Там ${num(rat[i].v)}, это больше. Если увеличить ${en} до ${num(rat[i].v)}, выйдет ${ou} = ${num(b)} − ${eq(piv, 1) ? '' : num(piv) + ' · '}${num(rat[i].v)} = ${num(T.sub(b, T.mul(piv, rat[i].v)))}. А меньше нуля ${ou} быть не может.`
              : `Там прочерк: в столбце ${en} стоит ${num(x)}. ${isZ(x) ? `Когда ${en} растёт, ${who} не меняется` : `Когда ${en} растёт, ${who} тоже растёт`} и до нуля не дойдёт.`];
          }).filter(Boolean),
        },
      });
      const old = tab, hide = {};
      const prow = { base: old.cols[best], a: old.rows[out].a.map(x => T.div(x, piv)), b: T.div(old.rows[out].b, piv) };
      const next = {
        cols: old.cols,
        rows: old.rows.map((r, i) => (i === out ? prow : { base: r.base, a: r.a.map((x, c) => T.row(x, r.a[best], prow.a[c]).v), b: T.row(r.b, r.a[best], prow.b).v })),
        idx: { name: idx.name, a: idx.a.map((x, c) => T.row(x, idx.a[best], prow.a[c]).v), b: T.row(idx.b, idx.a[best], prow.b).v },
      };
      push('prow', {
        name: `Строку ${ou} делим на ${num(piv)}`,
        say: [`Хотим, чтобы на месте разрешающего элемента стояла 1. Поэтому всю строку делим на него. В базисе вместо ${ou} пишем ${en}.`],
        rule: `новое = ${ma('старое')} : ${mb('разрешающий элемент')}`,
        boards: [table('t', old, { title: 'Было', col: best, row: String(out) }), table('n', next, { title: 'Стало', row: String(out), cell: (key, c) => (key !== String(out) ? { hide: true } : {
          ask: true, calc: T.quotient(c === 'b' ? old.rows[out].b : old.rows[out].a[c], piv, `${ma('старое число')} : ${mb('разрешающий элемент')}`),
          refs: [[`t:${out}:${c}`, 'a'], [`t:${out}:${best}`, 'b']] }) })],
      });
      const unit = c => c !== 'b' && next.rows.some(r => r.base === next.cols[c]);
      push('rows', {
        name: `Делаем нули в столбце ${en}`,
        say: [`Во всех остальных строках, и в строке ${G} тоже, в столбце ${en} должен стоять 0. Приём тот же, что в методе Гаусса: от старого числа отнимаем множитель × число из новой строки ${en}.`,
          `Множитель у каждой строки свой: это её число в разрешающем столбце.`],
        demo: ['Столбцы базисных переменных уже заполнены: там всегда единица в своей строке и нули в остальных. На экзамене их тоже можно писать сразу.'],
        rule: `новое = ${ma('старое')} − ${mb('число этой строки в разрешающем столбце')} × ${mc(`число из новой строки ${en}`)}`,
        boards: [table('t', old, { title: 'Было', asOf: 1, col: best, row: String(out) }), table('n', next, { title: 'Стало', use: out, cell: (key, c) => {
          if (key === String(out)) return null;
          const r = key === 'z' ? old.idx : old.rows[+key];
          return { ask: !unit(c), quiet: unit(c), calc: T.row(c === 'b' ? r.b : r.a[c], r.a[best], c === 'b' ? prow.b : prow.a[c], `В новой строке ${en} в этом столбце стоит`, 'Множитель — число этой строки в разрешающем столбце:'),
            refs: [[`t:${key}:${c}`, 'a'], [`t:${key}:${best}`, 'b'], [`n:${out}:${c}`, 'c']] };
        } })],
        after: G === W ? `${W} ${isZ(next.idx.b) ? 'дошла до 0' : `теперь ${num(next.idx.b)}`}.` : `${Z} выросла с ${num(idx.b)} до ${num(next.idx.b)}.`,
      });
      tab = next;
      const more = tab.idx.a.some(x => x.n < 0);
      const ended = G === W ? isZ(tab.idx.b) : !more;
      push('stop', {
        name: 'Закончили или нужен ещё шаг?',
        say: [G === W ? `Первый этап закончен, когда ${W} = 0: тогда и подпорка ${v('y')} = 0.` : `Если в строке ${G} остались минусы под переменными, цель ещё можно увеличить. Если минусов нет — план лучший.`],
        boards: [table('t', tab)],
        go: { type: 'choice', q: G === W ? `${W} дошла до нуля?` : `Есть ли в строке ${G} отрицательные числа под переменными?`,
          options: G === W ? [{ t: 'Да, этап закончен', ok: ended }, { t: 'Нет, продолжаем', ok: !ended }] : [{ t: 'Есть, продолжаем', ok: !ended }, { t: 'Нет, закончили', ok: ended }],
          tell: G === W ? (ended ? `${W} = 0, ${v('y')} вышла из базиса. Подпорка больше не нужна, её столбец вычёркиваем.` : `${W} = ${num(tab.idx.b)}, ещё не ноль. Повторяем те же действия.`)
            : ended ? `Минусов нет. Увеличить ${Z} больше нельзя.` : `Минус ещё есть: ${tab.idx.a.map((x, k) => (x.n < 0 ? `${num(x)} под ${VH(tab.cols[k])}` : '')).filter(Boolean).join(', ')}. Повторяем те же действия.` },
      });
      return ended;
    };
    const valueOf = k => { const r = tab.rows.findIndex(q => q.base === k); return [r, r < 0 ? F(0) : tab.rows[r].b]; };
    const readStep = (tag, o) => {
      const vars = tab.cols, vals = vars.map(k => valueOf(k)[1]);
      const xs = vals.slice(0, n), z = T.sum(xs.map((x, j) => T.mul(p.c[j], x)));
      const zc = T.dot(xs.map((x, j) => [p.c[j], x]), `${ma('число перед буквой в цели')} × ${mc('значение буквы')}, всё сложить`, { names: xs.map((_, j) => X(j + 1)) });
      push(tag, {
        say: ['Кого нет в базисе, тот равен нулю. Кто в базисе, тот равен свободному члену своей строки.',
          `${Z} считаем по исходной формуле: ${Z} = ${T.linear(p.c, p.c.map((_, j) => X(j + 1)))}.` + (phase === 2 ? ` Должно совпасть с числом справа в строке ${Z}.` : '')],
        boards: [table('t', tab), lines('k', [...vars.map((k, i) => {
          const [r, x] = valueOf(k), cl = T.calc(x, [num(x)], r < 0 ? 'нет в базисе — значит, 0' : `св. член строки ${VH(k)}`);
          cl.from = r < 0 ? `${VH(k)} нет в базисе, поэтому 0` : `${VH(k)} в базисе, берём св. член её строки`;
          return [`${VH(k)} = `, cell(x, cl, r < 0 ? [] : [[`t:${r}:n`, 'b'], [`t:${r}:b`, 'a']])];
        }), [`${Z} = `, cell(z, zc, xs.map((_, j) => [`k:${j}:0`, 'c']))]])],
        ...o(vals, z),
      });
      path.push(xs);
      return { vals, z };
    };

    /* Первый этап */
    if (g >= 0) {
      const raw = { name: `${W} + ${v('y')}`, a: tab.cols.map(k => F(k === 'y' ? 1 : 0)), b: F(0),
        from: k => ({ note: `Временная цель записана так: ${W} + ${v('y')} = 0. ${k === 'b' ? 'Справа от «=» стоит 0.' : tab.cols[k] === 'y' ? `Перед ${v('y')} стоит 1.` : `Переменной ${VH(tab.cols[k])} в ней нет, поэтому 0.`}` }) };
      fixIdx('w', W, raw, g, {
        name: `Строка ${W}: избавляемся от подпорки`,
        say: [`В настоящей задаче никакой ${v('y')} нет, поэтому её нужно довести до нуля. Заводим временную цель ${W} = −${v('y')} и делаем её как можно больше. Самое большое значение — 0, и тогда ${v('y')} = 0.`,
          `Переписываем так: ${W} + ${v('y')} = 0. Под базисной ${v('y')} стоит 1, а в строке цели под базисными должны быть нули. Поэтому вычитаем строку ${v('y')}.`],
        after: `Справа в строке ${W} стоит ${num(T.neg(tab.rows[g].b))}: сейчас ${v('y')} = ${num(tab.rows[g].b)}, значит, ${W} = ${num(T.neg(tab.rows[g].b))}.`,
      });
      while (!iterate(W)) if (steps.length > 90) return null;
      if (tab.rows.some(r => r.base === 'y')) return null;
      const ky = tab.cols.indexOf('y'), cut = a => a.filter((_, k) => k !== ky);
      tab = { cols: cut(tab.cols), rows: tab.rows.map(r => ({ ...r, a: cut(r.a) })) };
    }
    const one = readStep('read1', vals => ({
      name: 'Читаем опорное решение', after: `Опорное решение: (${vals.map(num).join('; ')}). Это ответ на задание 3.1.` }));
    const tab1 = tab;

    /* Второй этап */
    phase = 2;
    const zEq = `${Z} ${p.c.map((c, j) => T.term(-c, X(j + 1), false)).join(' ')} = 0`;
    const fromC = k => ({ note: `Цель переписали так: ${zEq}. ${k === 'b' ? 'Справа от «=» стоит 0.' : k < n ? `Перед ${X(k + 1)} стоит ${num(-p.c[k])}.` : `Переменной ${VH(tab.cols[k])} в цели нет, поэтому 0.`}` });
    let raw = { name: `${Z} − …`, a: tab.cols.map((_, k) => F(k < n ? -p.c[k] : 0)), b: F(0), from: fromC };
    const need = tab.rows.map((r, i) => i).filter(i => !isZ(raw.a[tab.cols.indexOf(tab.rows[i].base)]));
    need.forEach((r, q) => {
      const k = tab.cols.indexOf(tab.rows[r].base), f = raw.a[k], bv = VH(tab.rows[r].base);
      fixIdx('zrow', Z, raw, r, {
        name: q ? `Строка ${Z}: убираем и под ${bv}` : `Возвращаем настоящую цель ${Z}`,
        say: [q ? 'Под второй базисной переменной тоже нужен ноль. Делаем то же самое ещё раз, начиная с того, что получилось.'
          : `Настоящая цель: ${Z} = ${T.linear(p.c, p.c.map((_, j) => X(j + 1)))}. Переносим всё влево, знаки меняются: ${zEq}. Это серая строка таблицы.`,
        `Под базисной ${bv} должен стоять 0, а там ${num(f)}. Поэтому ${f.n < 0 ? 'прибавляем' : 'вычитаем'} строку ${bv}${eq(T.abs(f), 1) ? '' : `, умноженную на ${num(T.abs(f))}`}.`],
        after: q === need.length - 1 ? `Справа в строке ${Z} стоит ${num(T.row(raw.b, f, tab.rows[r].b).v)} — это значение цели прямо сейчас.` : undefined,
      });
      raw = { name: Z, a: tab.idx.a, b: tab.idx.b, from: k => ({ was: `*:z:${k}` }) };
    });
    if (!need.length) {
      tab = { ...tab, idx: { ...raw, name: Z } };
      push('zrow', { name: `Возвращаем настоящую цель ${Z}`, go: { type: 'read' }, boards: [table('t', tab, { cell: (key, c) => (key === 'z' ? fromC(c) : null) })],
        say: [`Настоящая цель: ${Z} = ${T.linear(p.c, p.c.map((_, j) => X(j + 1)))}. Переносим всё влево: ${zEq}. Под базисными переменными уже нули, менять ничего не нужно.`] });
    }
    const tab2 = tab;
    if (tab.idx.a.some(x => x.n < 0)) while (!iterate(Z)) { if (steps.length > 90) return null; path.push([0, 1].map(j => valueOf('x' + (j + 1))[1])); }
    const two = readStep('read2', (vals, z) => ({
      name: 'Читаем ответ', after: `Ответ: ${vals.slice(0, n).map((x, j) => `${X(j + 1)} = ${num(x)}`).join(', ')}, ${Z}<sub>max</sub> = ${num(z)}.` }));
    push('check', {
      name: 'Проверка', go: { type: 'read' }, figure: { type: 'lp', p, path: path.slice() },
      say: ['Подставляем ответ в исходные условия: все должны выполняться.', 'На рисунке закрашены все разрешённые точки. Симплекс-метод прошёл по углам этой фигуры и остановился в лучшем.'],
      boards: [lines('k', p.cons.map((c, i) => {
        const d = T.dot(c.a.map((a, j) => [a, two.vals[j]]), '');
        return [`${i + 1}-е условие: ${d.parts.map((x, q) => (q ? x : T.unmark(x))).join(' = ')} ${REL[c.op]} ${num(c.b)} <b class="ok">верно</b>`];
      }))],
    });
    return { steps, tab1, tab2, tab, one, two, path };
  }

  /* ---------- Генератор ---------- */
  const dens = tabs => Math.max(...tabs.flatMap(s => s.boards.filter(b => b.kind === 'simplex').flatMap(b => b.rows.flatMap(r => [...r.cells, r.b].map(c => c.v.d)))));
  function makeLP(r, lvl) {
    return T.search(r, () => {
      const hi = lvl ? 5 : 4;
      const p = { c: [r.int(1, hi), r.int(1, hi)], cons: [{ a: [r.int(1, hi), r.int(1, hi)], op: 'le', b: r.int(6, lvl ? 15 : 12) }, { a: [r.int(1, hi), r.int(1, hi)], op: 'ge', b: r.int(2, 8) }] };
      if (lvl === 2 && r.next() < 0.5) p.cons.reverse();
      return p;
    }, p => {
      if (p.c[0] === p.c[1]) return false;
      const ge = p.cons.find(c => c.op === 'ge'), le = p.cons.find(c => c.op === 'le');
      if (ge.a[0] === ge.a[1] || !p.cons.every(c => c.a.length)) return false;
      if (![0, 1].some(j => ge.b * le.a[j] < le.b * ge.a[j])) return false; // есть допустимые точки
      const s = quiet(() => solve(p));
      if (!s) return false;
      const it1 = s.steps.filter(x => x.tag === 'in' && x.phase === 1).length, it2 = s.steps.filter(x => x.tag === 'in' && x.phase === 2).length, D = dens(s.steps);
      if (!clean(s.steps)) return false;
      if (lvl === 0) return it1 === 1 && it2 === 1 && D <= 4;
      if (lvl === 1) return it1 === 1 && it2 >= 1 && it2 <= 2 && D <= 7;
      return (it1 === 2 || it2 >= 2 || p.cons[0].op === 'ge') && it1 <= 2 && it2 >= 1 && it2 <= 2 && D <= 12;
    });
  }
  const quiet = f => { try { return f(); } catch (e) { return null; } };
  /* Без спорных мест: один самый отрицательный, одно наименьшее отношение, нет нулей справа, ответ единственный */
  function clean(steps) {
    for (const s of steps) {
      const t = s.boards.find(b => b.kind === 'simplex');
      if (!t) continue;
      const z = t.rows.find(r => r.key === 'z');
      if (s.tag === 'in') {
        const neg = z.cells.map(c => c.v).sort(cmp);
        if (eq(neg[0], neg[1])) return false;
      }
      if (s.tag === 'out') {
        const q = t.rows.filter(r => r.q && !r.q.dash).map(r => r.q.v).sort(cmp);
        if (q.length > 1 && eq(q[0], q[1])) return false;
      }
      if (t.rows.some(r => r.key !== 'z' && r.key !== 'r' && r.b.v.n <= 0)) return false;
      if (s.tag === 'stop' && s.phase === 2 && !z.cells.some(c => c.v.n < 0) && z.cells.filter(c => isZ(c.v)).length !== t.rows.length - 1) return false;
    }
    return true;
  }

  /* ---------- Задачи ---------- */
  const askLP = (p, text) => ({ ask: `<p>${text}</p>`, given: [given(p)] });
  const LP = { solve, table, given, VH };
  T.lp = LP;
  const checkPoint = (p, x) => {
    for (let j = 0; j < x.length; j++) if (x[j].n < 0) return `${X(j + 1)} = ${num(x[j])} — отрицательное число, а по условию ${X(j + 1)} ≥ 0.`;
    for (let i = 0; i < p.cons.length; i++) {
      const c = p.cons[i], s = T.sum(c.a.map((a, j) => T.mul(a, x[j])));
      if (c.op === 'le' ? cmp(s, c.b) > 0 : cmp(s, c.b) < 0) return `Точка не подходит: в ${i + 1}-м условии слева выходит ${num(s)}, а нужно ${REL[c.op]} ${num(c.b)}.`;
    }
    return null;
  };
  /* В каком уроке учат каждому шагу: на него ссылаются числа, посчитанные до упражнения */
  const LESSONS = { table: 'lp-4', w: 'lp-4', ratio: 'lp-5', prow: 'lp-6', rows: 'lp-6', read1: 'lp-3', zrow: 'lp-8' };
  const solveFrom = p => { const s = solve(p); T.early(s.steps, 'lp2', LESSONS); return s; };
  task('lp1', {
    name: 'Задание 3.1: опорное решение', levels: LV3, need: 1, exam: 1, make: makeLP,
    build(p) {
      const s = solve(p), xs = s.one.vals;
      const g = get => xs.map((_, i) => get(`f:${i}:0`));
      const wrong = get => {
        const x = g(get), pt = checkPoint(p, x.slice(0, 2));
        if (pt) return pt;
        for (let i = 0; i < p.cons.length; i++) {
          const c = p.cons[i], left = T.sum(c.a.map((a, j) => T.mul(a, x[j]))), slack = c.op === 'le' ? T.sub(c.b, left) : T.sub(left, c.b);
          if (!eq(slack, x[2 + i])) return `${X(3 + i)} не сходится: в ${i + 1}-м условии слева выходит ${num(left)}, справа ${num(c.b)}. Разница ${num(slack)}, она и должна быть ${X(3 + i)}.`;
        }
        if (x.filter(q => q.n).length > p.cons.length) return `Точка подходит под условия, но это не опорное решение: в базисе ${p.cons.length} переменные, значит, остальные должны быть нулями.`;
        return null;
      };
      return {
        ...askLP(p, 'Найди опорное решение методом искусственного базиса.'), steps: s.steps.filter(q => q.phase === 1),
        final: { boards: [lines('f', xs.map((x, i) => [`${X(i + 1)} = `, { v: x, ask: true }]))], wrong, accept: get => !wrong(get),
          note: 'Опорных решений у задачи несколько. Засчитывается любое правильное, даже если в базис вводилась другая переменная.' },
      };
    },
  });
  task('lp2', {
    name: 'Задание 3.2: симплекс-метод', levels: LV3, need: 1, exam: 1, make: makeLP,
    build(p) {
      const s = solveFrom(p), { vals, z } = s.two;
      return {
        ...askLP(p, 'Опорное решение уже найдено. Дойди симплекс-методом до максимума.'),
        given: [given(p), table('g2', s.tab1, { title: 'Таблица после задания 3.1' })],
        givenSolo: [given(p)], askSolo: '<p>Реши задачу симплекс-методом.</p>',
        steps: s.steps.filter(q => q.phase === 2),
        final: {
          boards: [lines('f', [[`${X(1)} = `, { v: vals[0], ask: true }], [`${X(2)} = `, { v: vals[1], ask: true }], [`${Z}<sub>max</sub> = `, { v: z, ask: true }]])],
          wrong(get) {
            const x = [get('f:0:0'), get('f:1:0')], zz = get('f:2:0'), real = T.sum(x.map((q, j) => T.mul(p.c[j], q)));
            return checkPoint(p, x) || (!eq(real, zz) ? `При твоих ${X(1)} и ${X(2)} цель равна ${num(real)}, а у тебя ${num(zz)}.` : cmp(real, z) < 0 ? `Точка подходит под все условия, но ${Z} = ${num(real)} — ещё не максимум. Проверь, не осталось ли минусов в строке ${Z}.` : null);
          },
        },
      };
    },
  });

  const part = (id, name, need, text, pick, lv = LV2) => task(id, {
    name, levels: lv, need, make: (r, lvl) => makeLP(r, lvl ? 1 : 0),
    build: p => ({ ask: `<p>${text}</p>`, steps: pick(solveFrom(p)) }),
  });
  part('canon', 'Неравенства → равенства', 2, 'Преврати неравенства в равенства.', s => s.steps.filter(q => q.tag === 'canon'), null);
  part('wrow', 'Первая таблица и строка W', 2, 'Составь первую таблицу для метода искусственного базиса.', s => s.steps.filter(q => ['art', 'table', 'w'].includes(q.tag)));
  part('zrow', 'Строка z', 2, 'Опорное решение уже нашли, от него осталась таблица. Составь для неё строку настоящей цели.', s => s.steps.filter(q => q.tag === 'zrow'));
  const firstRun = (s, tags) => { const from = s.steps.findIndex(q => q.phase === 2 && q.tag === 'in'); return s.steps.slice(from, from + 6).filter(q => tags.includes(q.tag)); };
  part('choose', 'Выбор столбца и строки', 3, 'Это таблица из середины решения, её уже посчитали. Выбери, кого вводить в базис и кого выводить.', s => firstRun(s, ['in', 'ratio', 'out']));
  part('pivot', 'Пересчёт таблицы', 2, 'Это таблица из середины решения. Столбец и строку в ней уже выбрали. Пересчитай её.', s => firstRun(s, ['prow', 'rows']));
  task('readplan', {
    name: 'Читаем решение из таблицы', levels: null, need: 3, make: r => makeLP(r, r.int(0, 1)),
    build(p) {
      const st = solveFrom(p).steps.find(q => q.tag === 'read1'), t = st.boards[0];
      const l = { ...st.boards[1], rows: st.boards[1].rows.slice(0, -1) };
      return { ask: '<p>Эту таблицу уже посчитали. Запиши решение, которое она показывает.</p>', steps: [step({ name: 'Кто в базисе и чему равен', say: [st.say[0]], boards: [t, l] })] };
    },
  });

  /* Подходит ли точка */
  task('point', {
    name: 'Подходит ли точка', levels: null, need: 2,
    make(r) {
      const want = r.next() < 0.5;
      return T.search(r, () => ({ ...makeLP(r, 1), x: [r.int(0, 4), r.int(0, 4)] }), q => (!checkPoint(q, q.x.map(k => F(k)))) === want && q.x[0] + q.x[1] > 0);
    },
    build(p) {
      const how = `${ma('число перед буквой')} × ${mc('значение буквы')}, всё сложить`;
      const left = p.cons.map(c => T.dot(c.a.map((a, j) => [a, p.x[j]]), how, { names: [X(1), X(2)] }));
      const fine = p.cons.map((c, i) => (c.op === 'le' ? cmp(left[i].v, c.b) <= 0 : cmp(left[i].v, c.b) >= 0)), ok = fine.every(Boolean), bad = fine.indexOf(false);
      const z = T.dot(p.c.map((a, j) => [a, p.x[j]]), `${ma('число перед буквой в цели')} × ${mc('значение буквы')}, всё сложить`, { names: [X(1), X(2)] });
      return { ask: `<p>Дана точка: ${T.trial(p.x)}. Эти числа придумал тренажёр, вычислять их не нужно. Проверь, разрешают ли её условия.</p>`, steps: [step({
        name: 'Подставляем точку в условия',
        say: [`Подставить — значит написать число вместо буквы. Между числом и буквой спрятано умножение, поэтому ${T.linear(p.cons[0].a, [X(1), X(2)])} превращается в ${left[0].parts[0]}.`,
          'Так считаем левую часть каждого условия, а заодно и цель.'],
        rule: `слева = ${how}`,
        boards: [given(p, 's'), T.trialBoard(p.x, 'Точка для проверки', 'в условии'),
          lines('k', [...left.map((c, i) => [`${i + 1}-е условие, слева: `, cell(c.v, c, [0, 1].flatMap(j => [[`s:${i}:${j}`, 'a'], [`x:${j}:0`, 'c']]), { tag: `L${i}` })]), [`цель ${Z} = `, cell(z.v, z, [0, 1].map(j => [`x:${j}:0`, 'c']))]])],
      }), step({
        name: 'Разрешена ли точка', figure: { type: 'point', p, pt: p.x },
        say: ['Точка разрешена, если выполнены <b>все</b> условия сразу.', `Строка ${X(1)} ≥ 0, ${X(2)} ≥ 0 выполнена: отрицательных чисел в точке нет. Остались два условия. Слева в них теперь стоит то, что посчитали на прошлом шаге.`],
        boards: [given(p, 's'), lines('k', left.map((c, i) => [`${i + 1}-е условие: `, auto(c.v, null, [], { was: `#L${i}` }), ` ${REL[p.cons[i].op]} ${num(p.cons[i].b)} `, T.verdict(fine[i])]))],
        go: { type: 'choice', q: 'Точка подходит?', options: [{ t: 'Подходит', ok }, { t: 'Не подходит', ok: !ok }],
          tell: ok ? `Все условия выполнены. Цель в этой точке равна ${num(z.v)}.` : `${bad + 1}-е условие нарушено: ${num(left[bad].v)} ${REL[p.cons[bad].op]} ${num(p.cons[bad].b)} — неверно. Поэтому и цель ${num(z.v)} здесь не считается.` },
        after: 'На экзамене точку не дают: её находят симплекс-методом. Откуда там берутся числа, покажут следующие уроки.',
      })] };
    },
  });
})(window.T);
