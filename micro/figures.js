/* Рисунки рынка: вверх отложена цена, вправо — количество. Одна функция рисует всё:
   и рисунки к шагам задач, и живые картинки уроков, у которых есть ручка */
(T => {
  'use strict';
  const { num, ma, mb, mc } = T, { dec, live, range, stepper, bindStep } = T.figkit, fig = T.figures;
  const { P, Q, QD, QS, E, TR, rub, pcs, qD, qS, top, low, eqP, taxed } = T.mk, M = T.pies;
  const f1 = n => n.toFixed(1);
  let ids = 0;

  /* Что умеет рисунок: show — одна линия вместо двух, old — каким рынок был, eq и oldEq — точки равновесия,
     pts — точки на линии, walk — переход по линии, at — цена и разрыв при ней, limit — запрет, tax и sub — налог и дотация,
     cs и ps — излишки, areas — кому что досталось после налога, box — выручка, rev — выручка при двух ценах,
     half — середина спроса, blank — без чисел, view — сколько цены и количества помещается */
  function paint(svg, o) {
    const { m, blank } = o, D = o.show !== 'S', S = o.show !== 'D', t = o.tax || -(o.sub || 0), moved = t ? { ...m, c: m.c + m.d * t } : null;
    const all = o.old ? [m, o.old] : [m], pts = [...(o.pts || []), ...(o.walk || [])], [vp, vq] = o.view || [];
    const P1 = vp || (D ? 1.12 * Math.max(...all.map(top)) : 1.3 * Math.max(o.ps || 0, ...pts.map(q => q[1])));
    /* Спрос часто тянется далеко вправо. Когда важна точка пересечения, дальний конец линии не нужен */
    const must = Math.max(0, ...pts.map(q => q[0]), ...(o.at === undefined ? [] : [qD(m, o.at), qS(m, o.at)])); // самая правая отмеченная точка
    const far = 1.14 * Math.max(...all.map(k => k.a)), near = Math.max(1.15 * must, ...all.map(k => 2.3 * qD(k, eqP(k))));
    const Q1 = vq || (!D ? 1.05 * Math.max(...all.map(k => qS(k, P1))) : S ? Math.max(1.08 * must, Math.min(far, near)) : far);
    const W = svg.clientWidth || 320, H = Math.round(Math.max(250, Math.min(350, W * 0.6))), l = blank ? 14 : 42, b = blank ? 28 : 46, h = 26;
    const X = q => l + q * (W - l - 8) / Q1, Y = p => H - b - p * (H - b - h) / P1;
    const L = { area: '', guide: '', line: '', mark: '', name: '' };
    const poly = (cls, ...q) => { L.area += `<polygon points="${q.map(([a, z]) => `${f1(X(a))},${f1(Y(z))}`).join(' ')}" class="${cls}"/>`; };
    const path = (layer, cls, ...q) => { L[layer] += `<path d="M${q.map(([a, z]) => `${f1(X(a))} ${f1(Y(z))}`).join('L')}" class="${cls}"/>`; };
    const ink = []; // что уже нарисовано: линии, стрелки, точки и подписи. Новая подпись их обходит
    const dot = (q, p, old) => { const x = X(q), y = Y(p); L.mark += `<circle cx="${f1(x)}" cy="${f1(y)}" r="6" class="dot${old ? ' past' : ''}"/>`; for (const n of [-4, 4]) ink.push([x - 6, y + n, x + 6, y + n]); };
    const name = (x, y, s, a = 'start', cls = '') => { L.name += `<text x="${f1(x)}" y="${f1(y)}" text-anchor="${a}"${cls ? ` class="${cls}"` : ''}>${s}</text>`; };
    const ps = [], qs = [], tick = (p, q) => { if (p) ps.push(p); if (q) qs.push(q); }; // числа на осях: первые важнее, остальные встают, если хватает места
    const spot = (q, p, cls = 'guide') => { if (q && p) path('guide', cls, [0, p], [q, p], [q, 0]); dot(q, p); tick(p, q); }; // точка и пунктир от неё к осям
    const arrow = (a, z, off = 0) => { // off — насколько стрелка отступает от линии вбок
      const [x1, y1, x2, y2] = [X(a[0]), Y(a[1]), X(z[0]), Y(z[1])], len = Math.hypot(x2 - x1, y2 - y1) || 1, u = (x2 - x1) / len, w = (y2 - y1) / len, side = u < 0 ? -off : off;
      const at = (k, n = 0) => `${f1(x1 + u * k + w * (side + n))} ${f1(y1 + w * k - u * (side + n))}`, e = len - 5;
      if (len > 14) { L.mark += `<path d="M${at(5)}L${at(e)}M${at(e - 7, 5)}L${at(e)}L${at(e - 7, -5)}" class="arrow"/>`; for (const n of [-5, 5]) ink.push([...at(0, n).split(' '), ...at(len, n).split(' ')].map(Number)); }
    };

    /* Сами линии: спрос идёт вниз, предложение вверх, пока помещаются */
    const ends = k => { const p = Math.min(P1 * 0.97, (Q1 * 0.98 + k.c) / k.d); return [qS(k, p), p]; };
    /* Подпись встаёт на первое место из списка, где она помещается и ничего не задевает. w — её ширина, up и low — сколько она занимает над строкой и под ней.
       Если места нет, встаёт на первое из списка, а при extra: true не встаёт совсем и отвечает false */
    const put = (s, w, cls, spots, extra, up = 13, low = 2) => {
      const box = ([x, y, a]) => { const xa = a === 'end' ? x - w : a === 'middle' ? x - w / 2 : x; return [xa - 2, y - up, xa + w + 2, y + low]; };
      const free = q => {
        const [xa, ya, xb, yb] = box(q);
        return xa > l && xb < W + 1 && ya > (xa < 80 ? 18 : 1) && q[1] + 6 < H - b && !ink.some(([x1, y1, x2, y2]) => {
          const p = Math.max(xa, Math.min(x1, x2)), q = Math.min(xb, Math.max(x1, x2)), at = v => y1 + (y2 - y1) * (v - x1) / (x2 - x1 || 1);
          return p <= q && Math.max(at(p), at(q)) > ya && Math.min(at(p), at(q)) < yb;
        });
      };
      const q = spots.find(free) || (extra ? null : spots[0]);
      if (!q) return false;
      const [xa, ya, xb, yb] = box(q);
      name(q[0], q[1], s, q[2], cls); for (const y of [ya, (ya + yb) / 2, yb]) ink.push([xa, y, xb, y]);
      return true;
    };
    const late = []; // подписи, которые встают, когда все точки уже на месте
    const draw = (cls, a, z) => { path('line', cls, a, z); ink.push([X(a[0]), Y(a[1]), X(z[0]), Y(z[1])]); };
    const drawD = (k, cls) => { const a = Math.max(0, qD(k, P1)), z = Math.min(k.a, Q1); draw(`mk-d${cls}`, [a, (k.a - a) / k.b], [z, (k.a - z) / k.b]); };
    const drawS = (k, cls) => draw(`mk-s${cls}`, k.c >= 0 ? [0, low(k)] : [-k.c, 0], ends(k));
    const nameD = left => {
      const at = (k, up) => { const q = Math.min(m.a, Q1) * k, x = X(q), y = Y((m.a - q) / m.b); return up ? [x + 8, y - 7, 'start'] : [x - 8, y + 16, 'end']; }, K = [0.86, 0.8, 0.92, 0.72, 0.62, 0.5, 0.4];
      put('D', 10, 'it', [...(left ? [0.72, 0.8, 0.62] : K).map(k => at(k, !left)), ...K.map(k => at(k, left))]);
    };
    const nameS = (k, s, right) => { // у верхнего конца линии: справа от неё или слева, длинная подпись — над концом
      const [q, p] = ends(k), x = X(q), y = Y(p), up = p > P1 * 0.96, w = s.length * 7.4;
      if (s.length > 1) { const e = up ? Math.max(l + 26 + w / 2, Math.min(W - 4 - w / 2, x)) + w / 2 : x; put(s, w, '', [0, 6, 12, 18, 24].flatMap(z => [0, 12, 24, 36, 48].map(n => [e - n, y - 9 - z, 'end']))); return; }
      const [q0, p0] = k.c >= 0 ? [0, low(k)] : [-k.c, 0], after = [[x + 9, y + 12, 'start'], [W - 4, y + 24, 'end'], [x - 4, y + 34, 'end']], before = [[x - 10, y + 12, 'end'], [x, y - 9, 'end'], [x - 22, y - 5, 'end']];
      const along = [0.9, 0.8, 0.7, 0.6, 0.5].map(f => [X(q0 + (q - q0) * f), Y(p0 + (p - p0) * f)]), A = along.map(([u, v]) => [u + 8, v + 15, 'start']), B = along.map(([u, v]) => [u - 8, v - 6, 'end']);
      put(s, 10, 'it', right ? [...after, ...A, ...before, ...B] : [...before, ...B, ...after, ...A]);
    };
    if (D) { if (o.old && o.old.a !== m.a) drawD(o.old, ' faint'); drawD(m, ''); }
    if (S) { if (o.old && o.old.c !== m.c) drawS(o.old, ' faint'); drawS(m, moved ? ' thin' : ''); if (moved) drawS(moved, ''); }
    if (o.old) { // стрелка от старой линии к новой
      const was = o.old;
      if (was.a !== m.a) { const p = 0.72 * Math.min(top(m), top(was)); arrow([qD(was, p), p], [qD(m, p), p]); }
      if (was.c !== m.c) { const from = Math.max(0, low(m), low(was)), p = from + 0.82 * (Math.min(ends(m)[1], ends(was)[1]) - from); arrow([qS(was, p), p], [qS(m, p), p]); }
    }

    /* Что отмечено на этом рисунке */
    if (o.limit) {
      const [kind, x] = o.limit, up = kind === 'top', z = up ? P1 : 0;
      poly('ban', [0, x], [Q1, x], [Q1, z], [0, z]); path('mark', 'wall', [0, x], [Q1, x]); tick(x); ink.push([l, Y(x), W, Y(x)]);
      put('нельзя', 56, 'strong', [up ? [X(Q1 * 0.5), h + 17, 'middle'] : [l + 12, H - b - 11, 'start']]);
    }
    if (o.at !== undefined) {
      const p = o.at, d = Math.max(0, qD(m, p)), s = Math.max(0, qS(m, p)), a = Math.min(d, s), z = Math.max(d, s);
      path('guide', 'guide', [0, p], [z, p], [z, 0]); if (a) path('guide', 'guide', [a, p], [a, 0]);
      tick(p, z); tick(0, a);
      if (z > a) {
        path('mark', 'gap', [a, p], [z, p]); dot(s, p);
        /* «Дефицит 60» — между линиями под отрезком или над ним. Если слово не помещается, остаётся само число */
        const less = d > s, n = dec(z - a), x = (X(a) + X(z)) / 2, y = Y(p), aside = [0, 6, -6, 12, -12, 18, -18, 24, -24];
        const row = from => Array.from({ length: 11 }, (_, i) => aside.map(k => [x + k, y + from + 3 * i * Math.sign(from), 'middle'])).flat(), near = less ? [...row(21), ...row(-9)] : [...row(-11), ...row(21)];
        for (const n of [-6, 6]) ink.push([X(a) - 6, y + n, X(z) + 6, y + n]);
        late.push(() => [`${less ? 'дефицит' : 'избыток'} ${n}`, n].some(w => put(w, w.length * 8.8, 'strong', near, true)));
      }
      dot(d, p);
    }
    if (o.box !== undefined) { const p = o.box, q = qD(m, p); poly('ar-d', [0, 0], [0, p], [q, p], [q, 0]); spot(q, p); }
    if (o.rev) {
      const [p0, p1] = o.rev, q0 = qD(m, p0), q1 = qD(m, p1), up = p1 > p0, p = Math.min(p0, p1), z = Math.max(p0, p1), q = Math.min(q0, q1), e = Math.max(q0, q1);
      const part = (more, a, c, d, f) => { const s = (c - a) * (f - d); poly(more ? 'ar-d' : 'ar-s', [a, d], [a, f], [c, f], [c, d]); if (X(c) - X(a) > 52 && Y(d) - Y(f) > 20) name((X(a) + X(c)) / 2, (Y(d) + Y(f)) / 2 + 5, `${more ? '+' : '−'}${dec(s)}`, 'middle', 'inside'); };
      part(up, 0, q, p, z); part(!up, q, e, 0, p);
      path('guide', 'guide', [0, p0], [q0, p0], [q0, 0]); dot(q0, p0, true); spot(q1, p1); tick(p0, q0); arrow([q0, p0], [q1, p1], 13);
    }
    if (o.cs !== undefined) { const p = o.cs, q = qD(m, p); poly('ar-d', [0, top(m)], [0, p], [q, p]); spot(q, p); tick(top(m)); }
    if (o.ps !== undefined) { const p = o.ps, q = qS(m, p); poly('ar-s', [0, p], [0, low(m)], [q, p]); spot(q, p); tick(low(m)); }
    if (t) {
      const z = taxed(m, t), hi = Math.max(z.pd, z.ps), lo = Math.min(z.pd, z.ps);
      if (o.areas) {
        const id = `hatch${++ids}`;
        L.area += `<defs><pattern id="${id}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V6" class="hatch"/></pattern></defs>`;
        poly('ar-d', [0, top(m)], [0, z.pd], [z.q, z.pd]); poly('ar-s', [0, z.ps], [0, low(m)], [z.q, z.ps]);
        L.area += `<polygon points="${[[z.q, z.pd], [z.q0, z.p], [z.q, z.ps]].map(([a, c]) => `${f1(X(a))},${f1(Y(c))}`).join(' ')}" fill="url(#${id})"/>`;
      }
      poly('ar-g', [0, hi], [z.q, hi], [z.q, lo], [0, lo]);
      path('guide', 'guide', [0, hi], [z.q, hi]); path('guide', 'guide', [0, lo], [z.q, lo], [z.q, 0]);
      path('mark', 'gap', [z.q, lo], [z.q, hi]);
      if (!o.areas) dot(z.q0, z.p, true);
      dot(z.q, hi); dot(z.q, lo);
      tick(z.pd, z.q); tick(z.ps); tick(z.p, z.q0);
      const s = `${t > 0 ? 'налог' : 'дотация'} ${dec(Math.abs(t))}`;
      /* Подпись стоит внутри жёлтой полосы, там, где её не пересекают линии. Если такого места нет, хватит слов под рисунком */
      const w = s.length * 7.2, mid = (Y(hi) + Y(lo)) / 2 + 5, rows = [mid], places = [];
      for (let y = Y(hi) + 11; y <= Y(lo) - 2; y++) rows.push(y);
      rows.sort((i, j) => Math.abs(i - mid) - Math.abs(j - mid));
      if (Y(lo) - Y(hi) > 12) for (let x = l + 6; x + w < X(z.q) - 9; x += 4) places.push(...rows.map(y => [x, y, 'start']));
      put(s, w, 'inside on-g', places, true, 10, 1);
    }
    if (o.half) {
      const q = m.a / 2, p = top(m) / 2;
      const by = (k, s) => { const z = Math.min(m.a * k, (W - 13 - s.length * 8.3 - l) * Q1 / (W - l - 8)); put(s, s.length * 8.3, '', [[X(z) + 11, Y((m.a - z) / m.b) - 3, 'start']]); }; // справа от линии; на узком экране чуть выше, чтобы поместилось
      if (!pts.some(k => k[0] === q)) dot(q, p, true);
      if (W < 270) name(X(q) - 10, Y(p) + 20, 'E = −1', 'end'); else name(X(q) + 11, Y(p) - 7, 'E = −1');
      by(0.17, 'эластичный'); by(0.6, 'неэластичный');
    }
    (o.pts || []).forEach(([q, p]) => spot(q, p, o.pts.length < 3 ? 'guide' : 'hair'));
    if (o.walk) { const [a, z] = o.walk; dot(...a, true); dot(...z); arrow(a, z, 13); }
    if (o.eq) { const p = eqP(m), q = qD(m, p); if (o.at !== undefined) { if (o.at !== p) dot(q, p, true); tick(p); } else spot(q, p); }
    if (o.oldEq) { const p = eqP(o.old), q = qD(o.old, p); path('guide', 'hair', [0, p], [q, p], [q, 0]); dot(q, p, true); tick(p, q); }

    /* Подписи — последними: они обходят всё, что уже стоит на рисунке */
    late.forEach(f => f());
    if (S && moved) { nameS(t > 0 ? m : moved, 'S', true); nameS(t > 0 ? moved : m, t > 0 ? 'S с налогом' : 'S без дотации'); } else if (S) nameS(m, 'S', o.old ? m.c < o.old.c : ends(m)[1] > P1 * 0.96);
    if (D) nameD(o.old && m.a < o.old.a);

    /* Оси и числа на них: каждое число только один раз и не вплотную к соседнему */
    const apart = (list, pos, gap) => list.reduce((ok, v) => (ok.every(w => Math.abs(pos(w) - pos(v)) >= gap(v, w)) ? [...ok, v] : ok), []), wide = n => dec(n).length * 7.6;
    if (!blank) {
      apart(ps, Y, () => 15).forEach(p => name(l - 9, Y(p) + 5, dec(p), 'end'));
      apart(qs, X, (a, z) => (wide(a) + wide(z)) / 2 + 6).forEach(q => name(X(q), H - b + 18, dec(q), 'middle'));
      name(l - 9, H - b + 18, '0', 'end');
    }
    name(2, 14, blank ? 'цена' : 'цена P, ₽', 'start', 'axis'); name(W - 2, H - 5, blank ? 'количество' : 'количество Q, шт.', 'end', 'axis');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('height', H);
    svg.innerHTML = `${L.area}${L.guide}<path d="M${l} ${h - 4}V${H - b}H${W - 4}" class="ax"/>${L.line}${L.mark}${L.name}`;
  }

  /* Кому что досталось после налога */
  const shares = (m, t) => {
    const z = taxed(m, t), row = (cls, s, x) => `<li><i class="${cls}"></i>${s} <b>${rub(x)}</b></li>`;
    return `<ul class="key">${row('ar-d', 'излишек покупателей', z.cs)}${row('ar-s', 'излишек продавцов', z.ss)}${row('ar-g', 'сбор государства', z.sum)}${row('ar-x', 'потери', z.loss)}</ul>`;
  };
  /* Одна строка под рисунком: на что смотреть */
  const words = o => {
    const { m } = o, mark = c => `<i class="mark-k ${c}"></i>`;
    if (o.areas) return '';
    if (o.tax) { const z = taxed(m, o.tax); return `Верхняя точка: покупатель платит ${rub(z.pd)}. Нижняя: продавцу остаётся ${rub(z.ps)}. Жёлтое — сбор государства. Пустой кружок — рынок до налога.`; }
    if (o.sub) { const z = taxed(m, -o.sub); return `Верхняя точка: продавец получает ${rub(z.ps)}. Нижняя: покупатель платит ${rub(z.pd)}. Жёлтое — расход государства. Пустой кружок — рынок до дотации.`; }
    if (o.rev) {
      const [a, z] = o.rev, up = z > a, q0 = qD(m, a), q1 = qD(m, z), piece = Math.abs(z - a) * Math.min(q0, q1), count = Math.abs(q1 - q0) * Math.min(a, z);
      return up ? `${mark('ar-d')} Добавилось ${rub(piece)}: каждая штука стала дороже. ${mark('ar-s')} Пропало ${rub(count)}: купили на ${dec(q0 - q1)}&nbsp;шт. меньше.`
        : `${mark('ar-d')} Добавилось ${rub(count)}: купили на ${dec(q1 - q0)}&nbsp;шт. больше. ${mark('ar-s')} Пропало ${rub(piece)}: каждая штука стала дешевле.`;
    }
    if (o.cs !== undefined) return `Закрашено то, что покупатели выгадали: от цены ${rub(o.cs)} вверх до линии спроса.`;
    if (o.ps !== undefined) return `Закрашено то, что продавцы выгадали: от цены ${rub(o.ps)} вниз до линии предложения.`;
    if (o.limit) { const [kind, x] = o.limit, stops = kind === 'top' ? x < eqP(m) : x > eqP(m); return `Закрашены запрещённые цены. Точка равновесия ${stops ? 'попала прямо в них.' : 'в них не попала.'}`; }
    if (o.at !== undefined) return `Жирный отрезок — это и есть ${qD(m, o.at) > qS(m, o.at) ? 'дефицит' : 'избыток'}. Пустой кружок — равновесие.`;
    if (o.half) return 'Выше середины линии спрос эластичный, ниже — неэластичный.';
    if (o.walk) return 'Линия стоит на месте. Сдвинулась только точка на ней.';
    if (o.old) return `Бледная линия — как было, яркая — как стало.${o.eq ? ' Вместе с ней переехала и точка равновесия.' : ''}`;
    if (o.pts) return o.pts.length < 3 ? 'Точки соединяем — линия готова.' : 'Каждая точка — одна строка таблицы: вправо количество, вверх цена.';
    if (o.eq && !o.blank) return `Точка пересечения — равновесие: вверх ${rub(eqP(m))}, вправо ${pcs(qD(m, eqP(m)))}`;
    return '';
  };

  /* Рисунок к шагу задачи */
  fig.graph = (el, o) => {
    const s = words(o);
    el.innerHTML = `<svg class="mk" role="img" aria-label="График: ${T.esc(T.plain(s) || 'спрос и предложение')}"></svg>${s ? `<p class="out">${T.tidy(s)}</p>` : ''}${o.areas ? shares(o.m, o.tax) : ''}`;
    const svg = el.firstElementChild;
    live(svg, () => paint(svg, o));
  };

  /* ---------- Живые картинки уроков ---------- */
  /* Ручка сверху, рисунок, слова снизу. look() → [что рисовать, что сказать] */
  const play = (el, ctl, look) => {
    el.innerHTML = `<div class="ctl">${ctl}</div><svg class="mk" role="img" aria-label="График спроса и предложения, описание под ним"></svg><div class="out" role="status"></div>`;
    const svg = el.querySelector('svg'), out = el.querySelector('.out'), draw = () => { const [o, say] = look(); paint(svg, o); out.innerHTML = T.tidy(say); };
    live(svg, draw);
    return draw;
  };
  const price = (id, min, max, step, p, label = 'Цена') => range(id, `${label} <b data-v>${rub(p)}</b>`, min, max, step, p);
  /* Ползунок с ценой: при каждом движении показываем её рядом и рисуем заново */
  const slide = (el, get, set, say = rub) => el.querySelector('input').addEventListener('input', e => { set(+e.target.value); el.querySelector('[data-v]').innerHTML = say(get()); });
  const priced = (el, id, [min, max, step, start], look, label) => {
    let p = start;
    const draw = play(el, price(id, min, max, step, p, label), () => look(p));
    slide(el, () => p, x => { p = x; draw(); });
  };
  const bar = (s, x, max, cls = '') => `<div class="gauge"><span>${s}</span><div><i class="${cls}" style="width:${Math.max(0, x) / max * 100}%"></i></div><b>${dec(x)}</b></div>`;
  const buys = p => qD(M, p), sells = p => Math.max(0, qS(M, p)), pies = n => T.plural(n, `${n} пирожок`, `${n} пирожка`, `${n} пирожков`);

  /* Число вместо буквы */
  fig.machine = el => {
    let p = 10;
    el.innerHTML = `<div class="ctl">${stepper('mk-m', `Вместо ${P} ставим`, p)}</div><p class="big" role="status"></p>`;
    const draw = () => { el.querySelector('#mk-m').textContent = p; el.querySelector('.big').innerHTML = T.tidy(`${Q} = ${ma(120)} − ${mb(2)} · ${mc(p)} = 120 − ${2 * p} = ${120 - 2 * p}`); };
    bindStep(el, 'mk-m', () => p / 5, n => { p = 5 * Math.max(0, Math.min(12, n)); draw(); });
    draw();
  };

  /* Полоска вместо графика: сколько купят, сколько выставят */
  const bars = (el, id, [min, max, step, start], look) => {
    let p = start;
    el.innerHTML = `<div class="ctl">${price(id, min, max, step, p)}</div><div class="bars-k"></div><div class="out" role="status"></div>`;
    const draw = () => { const [rows, say] = look(p); el.querySelector('.bars-k').innerHTML = rows; el.querySelector('.out').innerHTML = T.tidy(say); };
    slide(el, () => p, x => { p = x; draw(); });
    draw();
  };
  fig.buy = el => bars(el, 'mk-b', [0, 60, 5, 20], p => [bar('Купят, шт.', buys(p), 120),
    `<p>${QD} = ${ma(120)} − ${mb(2)} · ${mc(p)} = 120 − ${2 * p} = ${buys(p)}</p><p>${p === 0 ? 'Даром разобрали бы 120 пирожков. Больше никому не нужно.' : p === 60 ? 'По 60&nbsp;₽ не купит никто: слишком дорого.' : `По ${rub(p)} купят ${pies(buys(p))}.`}</p>`]);
  fig.sell = el => bars(el, 'mk-s', [0, 60, 5, 20], p => { const q = qS(M, p); return [bar('Выставят, шт.', sells(p), 180, 'sell'),
    `<p>${QS} = ${mb(4)} · ${mc(p)} − ${ma(60)} = ${4 * p} − 60 = ${dec(q)}</p><p>${q < 0 ? `Вышел минус. Минус ${pies(-q)} не бывает, поэтому пишут 0: по ${rub(p)} печь невыгодно.` : q === 0 ? 'Ровно ноль. С этой цены продавцы только начинают выходить на рынок.' : `По ${rub(p)} выставят ${pies(q)}.`}</p>`]; });
  fig.both = el => bars(el, 'mk-2', [15, 50, 5, 20], p => { const d = buys(p), s = sells(p); return [bar('Хотят купить', d, 140) + bar('Хотят продать', s, 140, 'sell'),
    d === s ? `<p><b>Поровну: ${d} и ${s}.</b> Это равновесие. Цену 30&nbsp;₽ никому не нужно менять.</p>` : d > s ? `<p>Купить хотят больше, чем есть. ${d - s}&nbsp;шт. не хватает. Подними цену.</p>` : `<p>Товара больше, чем покупателей. ${s - d}&nbsp;шт. останется. Опусти цену.</p>`]; });

  /* Читаем график: от цены вправо до линии, потом вниз */
  fig.read = el => priced(el, 'mk-r', [5, 55, 5, 20], p => [{ m: M, show: 'D', pts: [[buys(p), p]] },
    `<p>Находим ${rub(p)} на левой оси. Идём вправо до линии, потом прямо вниз. Внизу стоит ${buys(p)}: столько пирожков купят по этой цене.</p>`]);

  /* Кнопки вместо ползунка: нажатая остаётся закрашенной, set получает её номер */
  const chips = list => `<div class="opts few">${list.map((s, k) => `<button type="button" data-n="${k}" aria-pressed="${!k}">${s}</button>`).join('')}</div>`;
  const onChip = (el, set) => el.querySelector('.opts').addEventListener('click', e => {
    const b = e.target.closest('[data-n]');
    if (!b) return;
    el.querySelectorAll('[data-n]').forEach(x => x.setAttribute('aria-pressed', x === b));
    set(+b.dataset.n);
  });

  /* Новость двигает линию, а цена самого товара — нет */
  fig.events = el => {
    const { EVENTS, after, right, BASE } = T.events, E = EVENTS.pie, NEWS = [['Подняли стипендию', 'D', 0], ['Обеды подешевели', 'D', 5], ['Мука подорожала', 'S', 1], ['Купили быстрые печи', 'S', 4], ['Пирожок подешевел']];
    let i = 0;
    const draw = play(el, chips(NEWS.map(n => n[0])), () => {
      const [, s, n] = NEWS[i];
      if (!s) return [{ m: BASE, blank: true, walk: [[36, 42], [60, 30]] }, '<p><b>Линии стоят на месте.</b> Изменилась цена самого пирожка. Мы просто перешли в другую точку той же линии спроса.</p>'];
      const [, d, why] = E[s][n];
      return [{ m: after(BASE, s, d), old: BASE, blank: true }, `<p><b>${right(s, d)}.</b> ${why} Линия уехала ${d > 0 ? 'вправо' : 'влево'}.</p>`];
    });
    onChip(el, k => { i = k; draw(); });
  };

  /* Четыре случая: одна линия уехала — куда ушла точка пересечения */
  fig.turn = el => {
    const { after, right, BASE } = T.events, FOUR = [['D', 1, 'выросла', 'выросло'], ['D', -1, 'упала', 'упало'], ['S', 1, 'упала', 'выросло'], ['S', -1, 'выросла', 'упало']];
    let i = 0;
    const draw = play(el, chips(FOUR.map(([s, d]) => right(s, d))), () => {
      const [s, d, p, q] = FOUR[i];
      return [{ m: after(BASE, s, d), old: BASE, blank: true, eq: true, oldEq: true }, `<p>Цена <b>${p}</b>, количество <b>${q}</b>. Пустой кружок — как было, закрашенный — как стало.</p>`];
    });
    onChip(el, k => { i = k; draw(); });
  };

  /* Спрос меняется на столько-то штук: формула, линия и равновесие сразу */
  fig.push = el => {
    let n = 30;
    const say = () => `${n > 0 ? '+' : ''}${dec(n)}&nbsp;шт.`;
    const draw = play(el, range('mk-n', `Спрос изменился на <b data-v>${say()}</b>`, -30, 60, 6, n), () => {
      const m = { ...M, a: M.a + n }, p = eqP(m), view = [72, 172];
      return [n ? { m, old: M, eq: true, oldEq: true, view } : { m, eq: true, view }, n ? `<p>${QD} = 120 ${n > 0 ? '+' : '−'} ${Math.abs(n)} − 2${P} = ${m.a} − 2${P}</p><p>Новое равновесие: <b>${rub(p)}</b> и <b>${pcs(qD(m, p))}</b></p>` : '<p>Ничего не изменилось: 30&nbsp;₽ и 60&nbsp;шт.</p>'];
    });
    slide(el, () => n, v => { n = v; draw(); }, say);
  };

  /* Цена не та — значит, кому-то не хватает */
  fig.balance = el => priced(el, 'mk-e', [15, 50, 5, 20], p => { const d = buys(p), s = sells(p); return [d === s ? { m: M, eq: true } : { m: M, at: p }, `<p>${
    d === s ? '<b>Равновесие.</b> Хотят купить 60 и хотят продать 60. Цена стоит на месте.'
    : d > s ? `Хотят купить ${d}, а продать — ${s}. <b>Дефицит ${d} − ${s} = ${d - s}&nbsp;шт.</b> Кому не досталось, готов доплатить, и цена пойдёт вверх.`
    : `Хотят продать ${s}, а купить — ${d}. <b>Избыток ${s} − ${d} = ${s - d}&nbsp;шт.</b> Чтобы не выбрасывать товар, продавцы сбавят цену.`}</p>`]; });

  /* Потолок и пол цены */
  fig.limit = el => {
    let x = 20, top1 = true;
    const draw = play(el, `<div class="seg" role="group" aria-label="Что запретили">${['Потолок', 'Пол'].map((s, i) => `<button type="button" data-k="${i}" aria-pressed="${!i}">${s}</button>`).join('')}</div>${price('mk-l', 15, 45, 5, x, 'Граница')}`, () => {
      const stops = top1 ? x < 30 : x > 30, d = buys(x), s = sells(x), o = { m: M, limit: [top1 ? 'top' : 'floor', x] };
      return [stops ? { ...o, at: x } : { ...o, eq: true }, `<p>${stops ? `<b>Запрет мешает.</b> Рынок хотел бы торговать по 30&nbsp;₽, а ${top1 ? 'дороже' : 'дешевле'} ${rub(x)} нельзя. Хотят купить ${d}, хотят продать ${s}. ${top1 ? 'Дефицит' : 'Избыток'} ${Math.abs(d - s)}&nbsp;шт., продадут только ${Math.min(d, s)}.`
        : `<b>Ничего не изменилось.</b> Рынок и так торгует по 30&nbsp;₽, а ${top1 ? `дороже ${rub(x)}` : `дешевле ${rub(x)}`} он и не собирался. Продадут 60, как раньше.`}</p>`];
    });
    slide(el, () => x, v => { x = v; draw(); });
    el.querySelector('.seg').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (!b) return; top1 = b.dataset.k === '0'; el.querySelectorAll('[data-k]').forEach(q => q.setAttribute('aria-pressed', q === b)); draw(); });
  };

  /* Эластичность в разных точках одной линии */
  fig.point = el => priced(el, 'mk-p', [10, 50, 10, 20], p => { const q = buys(p), e = -2 * p / q, a = Math.abs(e); return [{ m: M, show: 'D', pts: [[q, p]], half: true },
    `<p>${E} = −${mb(2)} · ${mc(p)} : ${ma(q)} = ${dec(e)}. ${a === 1 ? '<b>Ровно 1 без минуса</b> — это середина линии.' : a > 1 ? `<b>Эластичный:</b> ${dec(a)} больше 1.` : `<b>Неэластичный:</b> ${dec(a)} меньше 1.`}</p>`]; });

  /* Выручка — площадь прямоугольника «цена на количество» */
  fig.money = el => priced(el, 'mk-t', [5, 55, 5, 20], p => { const q = buys(p); return [{ m: M, show: 'D', box: p },
    `<p>${TR} = ${mc(p)} · ${ma(q)} = <b>${rub(p * q)}</b></p><p>${p === 30 ? 'Больше выручки не бывает.' : p < 30 ? 'Если поднять цену, выручка вырастет: уйдут немногие.' : 'Если снизить цену, выручка вырастет: придёт много новых покупателей.'}</p>`]; });

  /* Налог: две цены вместо одной */
  const taxes = (el, id, look) => {
    let t = 9;
    const draw = play(el, stepper(id, 'Налог с пирожка, ₽', t), () => look(t));
    bindStep(el, id, () => t / 3, n => { t = 3 * Math.max(0, Math.min(6, n)); el.querySelector('#' + id).textContent = t; draw(); });
  };
  fig.tax = el => taxes(el, 'mk-g', t => { const z = taxed(M, t); return [t ? { m: M, tax: t } : { m: M, eq: true }, `<p>${t ? `Покупатель платит ${rub(z.pd)}, продавцу остаётся ${rub(z.ps)}. Между ними ровно налог: ${z.pd} − ${z.ps} = ${t}. Продают ${z.q}&nbsp;шт. вместо 60. Государство получает ${t} · ${z.q} = ${rub(z.sum)}. Это жёлтая полоса: высота ${t}, длина ${z.q}.` : 'Налога нет. Цена одна на всех, 30&nbsp;₽: сколько заплатил покупатель, столько и получил продавец.'}</p>`]; });
  fig.loss = el => taxes(el, 'mk-w', t => { const z = taxed(M, t); return [t ? { m: M, tax: t, areas: true } : { m: M, cs: 30, ps: 30 }, `${shares(M, t)}<p>${t ? `Вместе с государством: ${z.cs} + ${z.ss} + ${z.sum} = ${z.cs + z.ss + z.sum}. Без налога было 1350. Не хватает ${1350 - z.cs - z.ss - z.sum} — это потери.` : 'Налога нет, потерь тоже. Вся выгода, 900 + 450 = 1350&nbsp;₽, у покупателей и продавцов.'}</p>`]; });

  /* Кто платит налог: чем слабее покупатели отзываются на цену, тем больше достаётся им */
  fig.burden = el => {
    const K = [1, 2, 4, 8];
    let i = 1;
    const say = () => ['слабо', 'как раньше', 'сильнее', 'очень сильно'][i];
    const draw = play(el, range('mk-k', `Отзываются на цену: <b data-v>${say()}</b>`, 0, 3, 1, i), () => {
      const b = K[i], m = { a: 60 + 30 * b, b, c: 60, d: 4 }, z = taxed(m, 9), x = z.pd - 30;
      return [{ m, tax: 9, view: [68, 140] }, `<p>Цена растёт на 1&nbsp;₽ — покупают на ${b}&nbsp;шт. меньше, а продают на 4&nbsp;шт. больше. Из 9&nbsp;₽ налога покупатели платят <b>${dec(x)}&nbsp;₽</b>, продавцы — <b>${dec(9 - x)}&nbsp;₽</b>.${b === 4 ? ' Отзываются одинаково — и налог пополам.' : ''}</p>`];
    });
    slide(el, () => i, v => { i = v; draw(); }, say);
  };

  /* Излишки: треугольники над ценой и под ценой */
  fig.cs = el => priced(el, 'mk-c', [15, 55, 5, 30], p => { const q = buys(p); return [{ m: M, show: 'D', cs: p },
    `<p>Высота 60 − ${p} = ${60 - p}, основание ${q}. Излишек покупателей: ${60 - p} · ${q} : 2 = <b>${rub((60 - p) * q / 2)}</b></p>${p === 30 ? '' : `<p>${p < 30 ? 'Цена ниже — выгода больше.' : 'Цена выше — выгода меньше.'}</p>`}`]; });
  fig.ps = el => priced(el, 'mk-o', [20, 45, 5, 30], p => { const q = sells(p); return [{ m: M, show: 'S', ps: p, view: [52, 150] },
    `<p>Высота ${p} − 15 = ${p - 15}, основание ${q}. Излишек продавцов: ${p - 15} · ${q} : 2 = <b>${rub((p - 15) * q / 2)}</b></p>${p === 30 ? '' : `<p>${p < 30 ? 'Цена ниже — выгода меньше.' : 'Цена выше — выгода больше.'}</p>`}`]; });

  T.market = { paint, words };
})(window.T);
