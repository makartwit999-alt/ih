/* Ядро тренажёра: точные дроби, случайные числа и «расчёты» —
   значения, которые сами умеют объяснить, откуда они взялись. */
window.T = window.T || {};
(T => {
  'use strict';

  /* ---------- Дроби ---------- */
  const gcd = (a, b) => {
    a = Math.abs(a); b = Math.abs(b);
    while (b) [a, b] = [b, a % b];
    return a;
  };
  const lcm = (a, b) => a / gcd(a, b) * b;

  function F(n, d = 1) {
    if (typeof n === 'object') return n;
    if (d < 0) { n = -n; d = -d; }
    const g = gcd(n, d) || 1;
    return Object.freeze({ n: n / g || 0, d: d / g }); // «|| 0» убирает −0
  }
  const add = (a, b) => { a = F(a); b = F(b); return F(a.n * b.d + b.n * a.d, a.d * b.d); };
  const neg = a => { a = F(a); return F(-a.n, a.d); };
  const sub = (a, b) => add(a, neg(b));
  const mul = (a, b) => { a = F(a); b = F(b); return F(a.n * b.n, a.d * b.d); };
  const div = (a, b) => { a = F(a); b = F(b); return F(a.n * b.d, a.d * b.n); };
  const abs = a => { a = F(a); return F(Math.abs(a.n), a.d); };
  const cmp = (a, b) => { a = F(a); b = F(b); return a.n * b.d - b.n * a.d; };
  const eq = (a, b) => cmp(a, b) === 0;
  const isZ = a => F(a).n === 0;
  const isInt = a => F(a).d === 1;
  const val = a => { a = F(a); return a.n / a.d; };
  const sum = list => list.reduce((s, x) => add(s, x), F(0));

  /* Что ввёл человек → { v, n, d, dec } или null. Понимает −5, 16/3, 1 1/2, 0,5. */
  function parse(s) {
    s = String(s).replace(/[−–—]/g, '-').replace(/[()]/g, '').replace(/,/g, '.')
      .replace(/\s+/g, ' ').trim().replace(/^\+ ?/, '').replace(/^- /, '-');
    let m;
    if ((m = s.match(/^(-?)(\d+) (\d+) ?\/ ?(\d+)$/))) {
      const d = +m[4]; if (!d) return null;
      const n = (+m[2] * d + +m[3]) * (m[1] ? -1 : 1);
      return { v: F(n, d), n, d };
    }
    if ((m = s.match(/^(-?)(\d+) ?[/:] ?(-?)(\d+)$/))) {
      const d = +m[4]; if (!d) return null;
      const n = +m[2] * (m[1] ? -1 : 1) * (m[3] ? -1 : 1);
      return { v: F(n, d), n, d };
    }
    if ((m = s.match(/^(-?)(\d+)$/))) {
      const n = +m[2] * (m[1] ? -1 : 1);
      return { v: F(n), n, d: 1 };
    }
    if ((m = s.match(/^(-?)(\d*)\.(\d{1,6})$/))) {
      const d = 10 ** m[3].length, n = +((m[2] || '0') + m[3]) * (m[1] ? -1 : 1);
      return { v: F(n, d), n, d, dec: true };
    }
    return null;
  }

  /* ---------- Запись чисел ---------- */
  const fr = (n, d) => `<span class="fr" role="img" aria-label="${n}/${d}"><span>${n}</span><span>${d}</span></span>`;
  const raw = (n, d) => (n < 0 ? '−' : '') + (d === 1 ? Math.abs(n) : fr(Math.abs(n), d));
  /* Предмет может попросить писать дроби через запятую (T.comma): 1/2 → 0,5. Бесконечные дроби, вроде 1/3, остаются «этажами» */
  const dec = x => `${x.n < 0 ? '−' : ''}${String(Math.abs(x.n) / x.d).replace('.', ',')}`, short = x => T.comma && x.d > 1 && 1000 % x.d === 0;
  const num = x => { x = F(x); return short(x) ? dec(x) : raw(x.n, x.d); };
  const par = x => (F(x).n < 0 ? `(${num(x)})` : num(x));
  /* 8/3 → «≈ 2,67», 4/5 → «= 0,8» */
  const approx = x => {
    const q = val(x), r = Math.round(q * 100) / 100;
    return (Math.abs(q - r) < 1e-9 ? '= ' : '≈ ') + String(Math.abs(r)).replace('.', ',').replace(/^/, r < 0 ? '−' : '');
  };
  const txt = x => { x = F(x); return short(x) ? dec(x) : (x.n < 0 ? '−' : '') + Math.abs(x.n) + (x.d === 1 ? '' : '/' + x.d); };
  const plain = h => String(h)
    .replace(/<span class="fr"[^>]*><span>(\d+)<\/span><span>(\d+)<\/span><\/span>/g, '$1/$2')
    .replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/\u2060/g, '');

  const mk = c => h => `<mark class="${c}">${typeof h === 'string' ? h : num(h)}</mark>`;
  const ma = mk('a'), mb = mk('b'), mc = mk('c');

  const v = (name, i) => `<i class="v">${name}${i === undefined ? '' : `<sub>${i}</sub>`}</i>`;
  const ROM = ['I', 'II', 'III', 'IV', 'V'];
  const plural = (n, one, few, many) => {
    const a = Math.abs(n) % 100, b = a % 10;
    return a > 10 && a < 20 ? many : b === 1 ? one : b > 1 && b < 5 ? few : many;
  };

  /* Цепочка равенств без повторов */
  const chain = (...parts) => {
    const out = [];
    for (const p of parts.flat()) if (!out.length || plain(out[out.length - 1]) !== plain(p)) out.push(p);
    return out;
  };
  const eqs = parts => parts.map((p, i) => `<span class="pt">${i ? '= ' : ''}${p}</span>`).join(' ');

  /* Чтобы «10 − 6 = 4» не рвалось на две строки: короткое равенство держим вместе,
     длинное переносим только перед «=» или перед знаком действия. «2-й» тоже не рвём.
     Минус и скобка перед дробью, точка и запятая после неё стоят с ней на одной строке. Строка не начинается с тире. */
  const tidy = (() => {
    const SP = '(?: |&nbsp;)', till = end => `(?:(?!${end}).)*${end}`, NAME = `<i class="v">${till('</i>')}(?:<sup>[^<]*</sup>)?`, FR = `<span class="fr"${till('</span></span>')}`;
    const GLUE = new RegExp(`(<mark[^>]*>)?([(−«]*${FR}[)»]*)(</mark>)?([).,;:!?»]*)`, 'g'), nw = s => `<span class="nw">${s}</span>`;
    const INTO = new RegExp(`(${FR}\\)*)</span>([.,;:!?»]+)`, 'g'); // «…= 9/5</span>.» → точку внутрь
    const ONE = `(?:${FR}|${NAME}|\\d+(?:,\\d+)?(?!\\d)|det${SP}${NAME}|[IV]{1,3}(?![A-Za-z]))`;
    const ATOM = `(?:<mark[^>]*>|[(−])*${ONE}+(?:\\)|</mark>)*`, RUN = new RegExp(`${ATOM}(?:${SP}[=+−·:×≠≤≥≈]${SP}${ATOM})+[.,;:!?»]*`, 'g');
    const even = s => { let d = 0; for (const t of s.match(/<\/?mark/g) || []) { d += t[1] === '/' ? -1 : 1; if (d < 0) return false; } return !d; };
    const hold = s => {
      if (even(s)) return plain(s).length <= 25 ? nw(s) : s;
      let [, x, tail] = s.match(/^([^]*?)([.,;:!?»]*)$/);
      while (!even(x) && x.endsWith('</mark>')) { x = x.slice(0, -7); tail = '</mark>' + tail; }
      return (even(x) && plain(x).length <= 25 ? nw(x) : x) + tail;
    };
    return html => String(html).replace(RUN, run => (plain(run).length <= 25 ? hold(run)
      : run.split(/(?: |&nbsp;)=(?: |&nbsp;)/).map((p, i) => hold((i ? '=&nbsp;' : '') + p)).join(' ')))
      .replace(/ ([=+−·:×≠≤≥≈]) (?=\S)/g, ' $1&nbsp;').replace(/([\d>])-(?=[а-яё]{1,3}(?![а-яё]))/g, '$1-\u2060').replace(/([\d>]) (?=кг|₽|шт\.|%)/g, '$1&nbsp;').replace(/ — /g, '&nbsp;— ')
      .replace(INTO, '$1$2</span>').replace(GLUE, (all, open = '', x, close = '', end) => (!open === !close ? (open || end || !x.startsWith('<') || !x.endsWith('>') ? nw(all) : all) : open + nw(x) + close + end));
  })();

  /* 5, −3, 1/2 → «5 − 3 + 1/2» */
  const signedRaw = (ns, d) => ns.map((n, i) =>
    (i ? (n < 0 ? ' − ' : ' + ') : n < 0 ? '−' : '') + raw(Math.abs(n), d)).join('');
  const signed = list => list.map((x, i) => {
    x = F(x);
    return (i ? (x.n < 0 ? ' − ' : ' + ') : x.n < 0 ? '−' : '') + num(abs(x));
  }).join('');

  /* ---------- Арифметика словами ---------- */
  const sayMul = (a, b) => {
    a = F(a).n; b = F(b).n;
    if (!a || !b) return 'Умножаем на ноль — получается ноль.';
    if (a < 0 && b < 0) return 'Минус на минус даёт плюс.';
    return a < 0 || b < 0 ? 'Знаки разные, поэтому минус.' : '';
  };
  const sayAddInt = (a, b) => {
    const A = Math.abs(a), B = Math.abs(b);
    if (!b) return 'Ноль ничего не меняет.';
    if (!a || (a > 0 && b > 0)) return '';
    if (a < 0 && b < 0) return `Оба числа с минусом: складываем ${A} + ${B} = ${A + B} и ставим минус.`;
    if (A === B) return 'Одинаковые числа с разными знаками дают ноль.';
    if (a > 0) return A > B ? '' : `Отнимаем больше, чем есть: ${B} − ${A} = ${B - A}, и ставим минус.`;
    return A > B
      ? `Знаки разные: из большего вычитаем меньшее, ${A} − ${B} = ${A - B}. Больше было число с минусом, поэтому минус.`
      : `Знаки разные: из большего вычитаем меньшее, ${B} − ${A} = ${B - A}. Больше было число с плюсом, поэтому плюс.`;
  };

  function mulParts(a, b) {
    a = F(a); b = F(b);
    const t = mul(a, b), n = a.n * b.n, d = a.d * b.d;
    return chain(`${num(a)} · ${par(b)}`, d > 1 && n ? raw(n, d) : [], num(t));
  }
  function mulLines(a, b) {
    a = F(a); b = F(b);
    const out = [`${eqs(mulParts(a, b))}.`];
    if (sayMul(a, b)) out[0] += ' ' + sayMul(a, b);
    if ((a.d > 1 || b.d > 1) && a.n && b.n)
      out[0] += ' Дробь умножаем так: верх на верх, низ на низ' + (isInt(a) || isInt(b) ? ' (у целого числа внизу 1).' : '.');
    return out;
  }

  function sumParts(list) {
    list = list.map(x => F(x));
    const total = sum(list), parts = [signed(list)];
    list = list.filter(x => x.n);
    const D = list.reduce((d, x) => lcm(d, x.d), 1);
    if (D > 1 && list.length > 1) {
      const ns = list.map(x => x.n * (D / x.d));
      if (list.some(x => x.d !== D)) parts.push(signedRaw(ns, D));
      parts.push(raw(ns.reduce((s, n) => s + n, 0), D));
    }
    parts.push(num(total));
    return chain(parts);
  }
  /* Подробно: сложить список чисел */
  function sumLines(list) {
    list = list.map(x => F(x));
    const total = sum(list), out = [], live = list.filter(x => x.n);
    if (list.length === 1) return out;
    if (live.length < 2) return [`${signed(list)} = ${num(total)}. Ноль ничего не меняет.`];
    if (live.length < list.length) { out.push('Нули ничего не меняют, их пропускаем.'); list = live; }
    const D = list.reduce((d, x) => lcm(d, x.d), 1);
    if (D === 1) {
      if (list.length === 2) {
        out.push(`${signed(list)} = ${num(total)}. ${sayAddInt(list[0].n, list[1].n)}`.trim());
      } else {
        let s = list[0].n;
        for (let i = 1; i < list.length; i++) {
          const x = list[i].n;
          out.push(`${signed([s, x])} = ${num(s + x)}. ${sayAddInt(s, x)}`.trim());
          s += x;
        }
      }
      return out;
    }
    const ns = list.map(x => x.n * (D / x.d));
    const conv = list.filter(x => x.d !== D).map(x => `${num(abs(x))} = ${fr(Math.abs(x.n) * (D / x.d), D)}`);
    if (conv.length)
      out.push(`Складывать можно только дроби с одинаковым низом. Общий низ — ${D}, поэтому ${[...new Set(conv)].join(', ')}.`);
    let s = ns[0];
    const tops = [];
    for (let i = 1; i < ns.length; i++) { tops.push(`${signedRaw([s, ns[i]], 1)} = ${raw(s + ns[i], 1)}`); s += ns[i]; }
    out.push(`Считаем верх: ${tops.join(', ')}. Низ остаётся ${D}, выходит ${raw(s, D)}.` +
      (list.length === 2 && sayAddInt(ns[0], ns[1]) ? ' ' + sayAddInt(ns[0], ns[1]) : ''));
    const g = gcd(s, D);
    if (s && g > 1) out.push(`Сокращаем: верх и низ делим на ${g}, получаем ${num(total)}.`);
    else if (!s) out.push(`Ноль, делённый на ${D}, — это просто 0.`);
    return out;
  }

  /* Последнее действие: вступление + сложение, без повторов */
  function finish(intro, list) {
    const lines = sumLines(list), short = list.length === 2 && (list.every(isInt) || list.some(isZ));
    return short ? [intro + lines[0]] : [`${intro}${signed(list)}.`, ...lines];
  }

  /* ---------- Расчёты: { v, parts, ask, more, traps } ----------
     parts — цепочка равенств, ask — правило словами (без чисел),
     more — подробные шаги, traps — типичные ошибки и что о них сказать. */
  const calc = (value, parts, ask, more = [], traps = []) =>
    ({ v: F(value), parts, ask, more, traps: traps.filter(t => t && !eq(t[0], value)) });

  /* новое = старое − k·p. При k < 0 пишем «плюс |k|·p». */
  function row(old, k, p, where = 'В верхней строке в том же столбце стоит', whereK = '') {
    old = F(old); k = F(k); p = F(p);
    const plus = k.n < 0, K = abs(k), t = mul(K, p), s = plus ? t : neg(t), one = eq(K, 1);
    const value = add(old, s), op = plus ? '+' : '−';
    const first = `${ma(old)} ${op} ${one ? '' : mb(K) + ' · '}${mc(par(p))}`;
    const more = [`В этой клетке стояло ${ma(old)}.`];
    if (whereK && (!one || plus)) more.push(`${whereK} ${mb(k)}.` + (plus ? ' Он отрицательный, а вычесть отрицательное — всё равно что прибавить. Поэтому дальше плюс.' : ''));
    if (one) more.push(`${where} ${mc(p)}. Множитель 1, поэтому берём это число как есть.`);
    else more.push(`${where} ${mc(p)}. Умножаем его на ${mb(K)}: ${mulLines(K, p).join(' ')}`);
    const act = plus ? 'Прибавляем это к старому' : 'Вычитаем это из старого';
    if (isZ(t)) more.push(`${plus ? 'Прибавляем' : 'Вычитаем'} ноль — число не меняется: ${num(old)}.`);
    else more.push(...finish(t.n < 0
      ? `${act}: ${num(old)} ${op} (${num(t)}). ${plus ? 'Плюс и минус рядом превращаются в минус' : 'Два минуса рядом превращаются в плюс'}: `
      : `${act}: `, [old, s]));
    return calc(value, chain(first, isZ(t) ? num(value) : sumParts([old, s])),
      `${ma('старое число')} ${op} ${one ? '' : mb('множитель') + ' × '}${mc('число из верхней строки')}`, more, [
        [add(old, neg(s)), t.n < 0
          ? `Минус потерялся. ${plus ? 'Плюс' : 'Минус'} и минус рядом: ${num(old)} ${op} (${num(t)}) = ${signed([old, s])}.`
          : `Здесь нужно ${plus ? 'прибавить' : 'вычесть'}, а у тебя получилось наоборот.`],
        !one && [plus ? add(old, p) : sub(old, p), `Забыт множитель: сначала умножь ${num(p)} на ${num(K)}.`],
        [t, `${num(t)} — это только произведение. Его ещё нужно ${plus ? 'прибавить к старому числу' : 'вычесть из старого числа'} ${num(old)}.`],
        [neg(value), 'Число верное, а знак — нет.'],
      ]);
  }

  function product(a, b, ask = `${ma('первое')} × ${mc('второе')}`, pen = [ma, mc]) {
    a = F(a); b = F(b);
    const t = mul(a, b), ps = mulParts(a, b);
    ps[0] = `${pen[0](a)} · ${pen[1](par(b))}`;
    return calc(t, ps, ask, mulLines(a, b), [[neg(t), 'Число верное, а знак — нет. ' + sayMul(a, b)], [add(a, b), 'Это сумма, а нужно умножить.']]);
  }

  function quotient(a, b, ask = `${ma('что делим')} : ${mb('на что делим')}`) {
    a = F(a); b = F(b);
    const t = div(a, b), first = `${ma(a)} : ${mb(par(b))}`, more = [];
    let parts;
    if (isInt(a) && isInt(b)) {
      const s = a.n * b.n < 0 ? -1 : 1, A = Math.abs(a.n), B = Math.abs(b.n);
      parts = chain(first, isInt(t) ? [] : raw(s * A, B), num(t));
      if (!a.n) more.push('Ноль делим на любое число — получается ноль.');
      else if (B === 1) more.push('Делим на 1 — само число не меняется.');
      else if (A === B) more.push('Число делим на такое же — получается 1.');
      else if (isInt(t)) more.push(`${A} : ${B} = ${A / B}, потому что ${B} · ${A / B} = ${A}.`);
      else more.push(`${A} на ${B} нацело не делится, поэтому оставляем дробью: ${fr(A, B)}.` +
        (gcd(A, B) > 1 ? ` Сокращаем верх и низ на ${gcd(A, B)}: ${num(abs(t))}.` : ''));
    } else {
      const n = a.n * b.d, d = a.d * b.n, s = n * d < 0 ? -1 : 1;
      const flip = F(b.d * Math.sign(b.n), Math.abs(b.n));
      parts = chain(first, a.n ? `${num(a)} · ${par(flip)}` : [], a.n ? raw(s * Math.abs(n), Math.abs(d)) : [], num(t));
      if (!a.n) more.push('Ноль делим на любое число — получается ноль.');
      else {
        more.push(`Делить на ${num(b)} — то же самое, что умножать на перевёрнутую дробь ${num(flip)}.`);
        more.push(`Верх на верх, низ на низ: ${raw(s * Math.abs(n), Math.abs(d))}.` +
          (gcd(n, d) > 1 ? ` Сокращаем на ${gcd(n, d)}: ${num(t)}.` : ''));
      }
    }
    if (a.n) {
      if (a.n < 0 && b.n < 0) more.push('Минус делим на минус — получается плюс.');
      else if (a.n < 0 || b.n < 0) more.push('Знаки разные, поэтому ответ с минусом.');
    }
    return calc(t, parts, ask, more, [
      [neg(t), 'Число верное, а знак — нет.'],
      a.n && [div(b, a), 'Дробь перевёрнута: сверху то, что делим, снизу то, на что делим.'],
      !isZ(b) && [mul(a, b), 'Это умножение, а здесь нужно делить.'],
    ]);
  }

  /* a₁·b₁ + a₂·b₂ + … ; signs позволяют писать «−» перед произведением */
  function dot(pairs, ask, opt = {}) {
    pairs = pairs.map(([a, b]) => [F(a), F(b)]);
    const terms = pairs.map(([a, b]) => mul(a, b));
    const first = pairs.map(([a, b], i) => `${i ? ' + ' : ''}${ma(i ? par(a) : num(a))} · ${mc(par(b))}`).join('');
    const value = sum(terms);
    const more = pairs.map(([a, b], i) => `${opt.names ? opt.names[i] + ': ' : ''}${mulLines(a, b).join(' ')}`);
    if (terms.length > 1) more.push(...finish('Складываем: ', terms));
    return calc(value, chain(first, terms.length > 1 ? sumParts(terms) : num(value)), ask, more, [
      [neg(value), 'Число верное, а знак — нет.'],
      [sum(terms.map(abs)), 'Похоже, потерялся минус у одного из произведений.'],
      ...terms.map((t, i) => terms.length > 1 && [t, `Это только ${i ? 'одно' : 'первое'} произведение. Нужна сумма всех.`]),
    ]);
  }

  /* a·d − b·c */
  function det2(a, b, c, d) {
    [a, b, c, d] = [a, b, c, d].map(x => F(x));
    const p = mul(a, d), q = mul(b, c), value = sub(p, q);
    const more = [
      `Главная диагональ (вниз вправо): ${mulLines(a, d).join(' ')}`,
      `Вторая диагональ (вниз влево): ${mulLines(b, c).join(' ')}`,
      ...finish(q.n < 0
        ? `Из первого вычитаем второе: ${num(p)} − (${num(q)}). Два минуса рядом — это плюс: `
        : 'Из первого вычитаем второе: ', [p, neg(q)]),
    ];
    return calc(value, chain(`${ma(a)} · ${ma(par(d))} − ${mc(par(b))} · ${mc(par(c))}`, sumParts([p, neg(q)])),
      `${ma('главная диагональ')} − ${mc('вторая диагональ')}`, more, [
        [add(p, q), q.n < 0 ? 'Второе произведение отрицательное. Вычитаем минус — получается плюс.' : 'Произведения нужно вычесть, а не сложить.'],
        [neg(value), 'Вычтено наоборот: сначала главная диагональ, потом вторая.'],
        [p, 'Это только первое произведение. Вычти из него второе.'],
      ]);
  }

  /* Хвост цепочки «a − b»: вычитание нуля не превращаем в «+ 0» */
  const minus = (a, b) => (isZ(b) ? [num(a)] : sumParts([a, neg(b)]));

  /* ---------- Случайные числа ---------- */
  function rng(seed) {
    let a = seed >>> 0;
    const next = () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const r = {
      next,
      int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
      nz: (lo, hi) => { let x; do x = r.int(lo, hi); while (!x); return x; },
      pick: arr => arr[Math.floor(next() * arr.length)],
      shuffle: arr => {
        const a2 = arr.slice();
        for (let i = a2.length - 1; i > 0; i--) { const j = r.int(0, i); [a2[i], a2[j]] = [a2[j], a2[i]]; }
        return a2;
      },
    };
    return r;
  }
  const seed = () => Math.floor(Math.random() * 2 ** 31);

  /* Перебирать, пока не получится подходящая задача */
  function search(r, make, ok, limit = 20000) {
    for (let i = 0; i < limit; i++) { const p = make(r); if (p && ok(p)) return p; }
    throw new Error('Не удалось подобрать задачу');
  }

  /* ---------- Реестр задач ---------- */
  const tasks = {};
  const task = (id, def) => { tasks[id] = { id, levels: null, ...def }; };

  Object.assign(T, {
    gcd, lcm, F, add, neg, sub, mul, div, abs, cmp, eq, isZ, isInt, val, sum, parse,
    fr, raw, num, par, txt, approx, plain, ma, mb, mc, v, ROM, plural, chain, eqs, tidy, signed, signedRaw,
    sayMul, sayAddInt, mulParts, mulLines, sumParts, sumLines, finish,
    calc, row, product, quotient, dot, det2, minus, rng, seed, search, task, tasks,
  });
})(window.T);
