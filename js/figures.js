/* Живые рисунки к урокам: у каждого есть ручка, за которую можно покрутить */
(T => {
  'use strict';
  const { F, num, v, X } = T;
  const dec = x => String(Math.round(x * 100) / 100).replace('.', ',').replace('-', '−');
  const int = x => String(x).replace('-', '−');
  const observers = new WeakMap();
  /* Перерисовать при смене ширины */
  const live = (box, draw) => {
    draw();
    let w = box.clientWidth;
    const ro = new ResizeObserver(() => { if (box.clientWidth !== w) { w = box.clientWidth; draw(); } });
    ro.observe(box); observers.set(box, ro);
  };
  const range = (id, label, min, max, step, val) => `<label class="rg" for="${id}"><span>${label}</span><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}"></label>`;
  const stepper = (id, label, val) => `<div class="stp"><span id="${id}-l">${label}</span><button type="button" data-d="-1" aria-label="Меньше">−</button><output id="${id}" aria-labelledby="${id}-l">${val}</output><button type="button" data-d="1" aria-label="Больше">+</button></div>`;
  const bindStep = (el, id, get, set) => el.querySelector('#' + id).parentNode.addEventListener('click', e => { const b = e.target.closest('[data-d]'); if (b) set(get() + +b.dataset.d); });
  const fig = {};

  /* Числовая прямая: a + b */
  fig.numline = el => {
    let a = -9, b = 12;
    el.innerHTML = `<div class="ctl">${stepper('nl-a', 'Стоим на', a)}${stepper('nl-b', 'Прибавляем', b)}</div><svg role="img" aria-label="Числовая прямая со стрелкой от первого числа к ответу"></svg><p class="out" role="status"></p>`;
    const svg = el.querySelector('svg'), out = el.querySelector('.out');
    const draw = () => {
      const W = svg.clientWidth || 320, H = 118, L = 20, x = n => 16 + (n + L) * (W - 32) / (2 * L), y = 82, r = a + b;
      let s = `<line x1="4" x2="${W - 4}" y1="${y}" y2="${y}" class="ax"/>`;
      for (let n = -L; n <= L; n++) {
        const big = n % 5 === 0;
        s += `<line x1="${x(n)}" x2="${x(n)}" y1="${y - (big ? 7 : 3)}" y2="${y + (big ? 7 : 3)}" class="ax"/>`;
        if (big) s += `<text x="${x(n)}" y="${y + 25}" text-anchor="middle">${int(n)}</text>`;
      }
      const top = 26, dir = Math.sign(b);
      if (b) s += `<path d="M${x(a)} ${y - 10}C${x(a)} ${top} ${x(r)} ${top} ${x(r)} ${y - 14}" class="hop"/><path d="M${x(r) - 6} ${y - 20}L${x(r)} ${y - 10}L${x(r) + 6} ${y - 20}" class="hop"/>
        <text x="${(x(a) + x(r)) / 2}" y="${top + 6}" text-anchor="middle" class="big">${dir > 0 ? '+' : '−'}${Math.abs(b)}</text>`;
      s += `<circle cx="${x(a)}" cy="${y}" r="6" class="from"/><circle cx="${x(r)}" cy="${y}" r="7" class="to"/>`;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('height', H); svg.innerHTML = s;
      el.querySelector('#nl-a').textContent = int(a); el.querySelector('#nl-b').textContent = int(b);
      out.innerHTML = T.tidy(`<b>${int(a)} ${b < 0 ? '−' : '+'} ${Math.abs(b)} = ${int(r)}</b>. ${b ? `От ${int(a)} идём на ${Math.abs(b)} ${dir > 0 ? 'вправо' : 'влево'}. ` : ''}${T.sayAddInt(a, b)}`);
    };
    const lim = n => Math.max(-10, Math.min(10, n)), limB = n => Math.max(-12, Math.min(12, n));
    bindStep(el, 'nl-a', () => a, n => { a = lim(n); if (Math.abs(a + b) > 20) b = limB(20 * Math.sign(a + b) - a); draw(); });
    bindStep(el, 'nl-b', () => b, n => { b = limB(n); if (Math.abs(a + b) > 20) b = 20 * Math.sign(a + b) - a; draw(); });
    live(svg, draw);
  };

  /* Подбор множителя: II − k·I */
  fig.mult = el => {
    const top = [1, -2, 3, -9], old = [6, -9, 9, 2];
    let k = 2;
    el.innerHTML = `<div class="ctl">${stepper('mu-k', 'Множитель', k)}</div><div class="boards"></div><p class="out" role="status"></p>`;
    const draw = () => {
      const now = old.map((x, i) => x - k * top[i]), z = now[0] === 0;
      el.querySelector('#mu-k').textContent = k;
      el.querySelector('.boards').innerHTML = T.show([
        T.matrix('mu', [top, old], { side: ['I', 'II'], bar: 3 }),
        T.matrix('mn', [now], { side: [k ? `II − ${k === 1 ? '' : k + '·'}I` : 'II'], bar: 3 })]);
      el.querySelector('[data-k="mn:0:0"]').classList.add(z ? 'zero' : 'sel');
      el.querySelector('[data-k="mu:1:0"]').classList.add('sa'); el.querySelector('[data-k="mu:0:0"]').classList.add('sc');
      el.querySelector('.out').innerHTML = T.tidy(z ? `<b>6 − 6 · 1 = 0.</b> Вот он, ноль. Множитель 6, потому что 6 : 1 = 6.` : `Первое число: 6 − ${k} · 1 = ${int(now[0])}. ${now[0] > 0 ? 'Ещё не ноль, прибавь множитель.' : 'Перелёт, убавь множитель.'}`);
    };
    bindStep(el, 'mu-k', () => k, n => { k = Math.max(0, Math.min(9, n)); draw(); });
    draw();
  };

  /* Минор: закрываем строку и столбец */
  fig.cross = el => {
    const M = [[1, -2, 3], [6, -9, 9], [2, -4, 3]];
    let i = 0, j = 1;
    el.innerHTML = '<div class="boards"></div><p class="out" role="status"></p>';
    const draw = () => {
      const m = T.minorOf(M, i, j), d = T.det(m), odd = (i + j) % 2;
      el.querySelector('.boards').innerHTML = `<div class="tapm">${T.show([T.matrix('cr', M, { title: 'Нажми на любое число' })])}</div>` + T.show([T.matrix('cs', m, { title: 'Осталось' })]);
      el.querySelectorAll('[data-k^="cr:"]').forEach(td => {
        const [, r, c] = td.dataset.k.split(':').map(Number);
        td.tabIndex = 0; td.setAttribute('role', 'button');
        if (r === i || c === j) td.classList.add('cut');
        if (r === i && c === j) td.classList.add('sel');
      });
      const s = c => (c < 0 ? `(${int(c)})` : c);
      el.querySelector('.out').innerHTML = T.tidy(`<b>${T.el('M', i, j)} = ${int(m[0][0])} · ${s(m[1][1])} − ${s(m[0][1])} · ${s(m[1][0])} = ${num(d)}.</b> Номера ${i + 1} + ${j + 1} = ${i + j + 2} — ${odd ? 'нечётное, меняем знак' : 'чётное, знак тот же'}: ${T.el('A', i, j)} = ${num(odd ? T.neg(d) : d)}.`);
    };
    const hit = e => { const td = e.target.closest('[data-k^="cr:"]'); if (td) { [, i, j] = td.dataset.k.split(':').map(Number); draw(); el.querySelector(`[data-k="cr:${i}:${j}"]`).focus(); } };
    el.addEventListener('click', hit);
    el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); hit(e); } });
    draw();
  };

  const REL = { le: '≤', ge: '≥' };
  const hull = (p, box) => { // разрешённая область: отсекаем полуплоскости
    let poly = [[0, 0], [box, 0], [box, box], [0, box]];
    for (const c of p.cons) {
      const f = q => (c.a[0] * q[0] + c.a[1] * q[1] - c.b) * (c.op === 'le' ? -1 : 1), out = [];
      poly.forEach((q, i) => {
        const w = poly[(i + 1) % poly.length], a = f(q), b = f(w);
        if (a >= -1e-9) out.push(q);
        if ((a > 1e-9 && b < -1e-9) || (a < -1e-9 && b > 1e-9)) { const t = a / (a - b); out.push([q[0] + t * (w[0] - q[0]), q[1] + t * (w[1] - q[1])]); }
      });
      poly = out;
    }
    return poly.filter((q, i) => { const w = poly[(i + 1) % poly.length]; return Math.hypot(q[0] - w[0], q[1] - w[1]) > 1e-6; });
  };
  /* Общая основа рисунков ЛП: оси, закрашенные разрешённые точки, границы с подписями. far — сколько места нужно по осям */
  const plane = (p, far = [0, 0]) => {
    const [lim, limY] = [1.18, 1.25].map((k, j) => Math.max(Math.max(...p.cons.map(c => c.b / c.a[j])) * k, far[j]));
    const poly = hull(p, Math.max(...p.cons.flatMap(c => [c.b / c.a[0], c.b / c.a[1]])) * 3), sub = s => s.replace(/x1/g, 'x₁').replace(/x2/g, 'x₂');
    const lin = c => sub(`${c[0] === 1 ? '' : c[0]}x1 + ${c[1] === 1 ? '' : c[1]}x2`), st = a => (a > 12 ? 5 : a > 6 ? 2 : 1);
    return { poly, lim, limY, draw(svg, over) {
      const W = svg.clientWidth || 320, H = Math.max(230, Math.min(360, W * 0.62)), l = 34, b = 34, sx = (W - l - 18) / lim, sy = (H - b - 16) / limY;
      const x = a => l + a * sx, y = a => H - b - a * sy, P = q => `${x(q[0]).toFixed(1)},${y(q[1]).toFixed(1)}`;
      let s = `<polygon points="${poly.map(P).join(' ')}" class="area"/>`, names = '';
      for (let i = 0; i <= lim; i += st(lim)) s += `<line x1="${x(i)}" x2="${x(i)}" y1="${y(0)}" y2="${y(0) + 5}" class="ax"/><text x="${x(i)}" y="${y(0) + 21}" text-anchor="middle">${i}</text>`;
      for (let i = st(limY); i <= limY; i += st(limY)) s += `<line x1="${x(0) - 5}" x2="${x(0)}" y1="${y(i)}" y2="${y(i)}" class="ax"/><text x="${x(0) - 9}" y="${y(i) + 5}" text-anchor="end">${i}</text>`;
      s += `<path d="M${x(0)} 6V${y(0)}H${W - 6}" class="ax"/><text x="${W - 8}" y="${y(0) - 8}" text-anchor="end" class="it">x₁</text><text x="${x(0) + 8}" y="16" class="it">x₂</text>`;
      p.cons.forEach(c => {
        const A = [0, c.b / c.a[1]], B = [c.b / c.a[0], 0], t = 0.62, m = [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t];
        s += `<line x1="${x(A[0])}" y1="${y(A[1])}" x2="${x(B[0])}" y2="${y(B[1])}" class="con"/>`;
        names += `<text x="${x(m[0]) + 8}" y="${y(m[1]) - 7}" class="lb">${lin(c.a)} ${REL[c.op]} ${c.b}</text>`;
      });
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('height', H); svg.innerHTML = s + over(x, y, W) + names;
    } };
  };

  /* Рисунок задачи ЛП. o: { p, path, slider } */
  fig.lp = (el, o) => {
    const p = o.p, { poly, lim, limY, draw: base } = plane(p), zAt = q => p.c[0] * q[0] + p.c[1] * q[1], best = Math.max(...poly.map(zAt)), path = (o.path || []).map(q => q.map(T.val));
    let z = o.slider ? 2 : best;
    el.innerHTML = `${o.slider ? `<div class="ctl">${range('lp-z', `${v('z')} = <b data-z></b>`, 0, Math.ceil(best * 1.25 * 10) / 10, 0.1, z)}</div>` : ''}<svg role="img" aria-label="Область разрешённых точек и линия цели"></svg><p class="out" role="status"></p>`;
    const svg = el.querySelector('svg');
    const over = (x, y) => {
      const zx = z / p.c[0], zy = z / p.c[1];
      let s = '';
      if (z > 0) {
        const A = zy > limY ? [(z - p.c[1] * limY) / p.c[0], limY] : [0, zy], B = zx > lim ? [lim, (z - p.c[0] * lim) / p.c[1]] : [zx, 0];
        s += `<line x1="${x(A[0])}" y1="${y(A[1])}" x2="${x(B[0])}" y2="${y(B[1])}" class="goal"/>`;
      }
      path.forEach((q, i) => { if (i) { const a = path[i - 1]; s += `<line x1="${x(a[0])}" y1="${y(a[1])}" x2="${x(q[0])}" y2="${y(q[1])}" class="walk"/>`; } });
      path.forEach((q, i) => { s += `<circle cx="${x(q[0])}" cy="${y(q[1])}" r="${i === path.length - 1 ? 7 : 5}" class="${i === path.length - 1 ? 'to' : 'from'}"/>`; });
      return s;
    };
    const draw = () => {
      base(svg, over);
      const out = el.querySelector('.out');
      if (o.slider) {
        el.querySelector('[data-z]').textContent = dec(z);
        const low = Math.min(...poly.map(zAt));
        out.innerHTML = T.tidy(z > best + 0.02 ? `<b>${v('z')} = ${dec(z)}.</b> Линия уже не задевает закрашенную фигуру: такой прибыли не получить.`
          : z < low - 0.02 ? `<b>${v('z')} = ${dec(z)}.</b> Линия ещё не дошла до закрашенной фигуры: столько мало, договор не выполнен.`
          : z > best - 0.06 ? `<b>${v('z')} ≈ ${dec(z)}.</b> Линия касается фигуры в одном углу. Дальше некуда — это максимум.` : `<b>${v('z')} = ${dec(z)}.</b> Линия пересекает фигуру: такая прибыль возможна. Попробуй больше.`);
      } else {
        const pt = q => `(${q.map(t => num(t)).join('; ')})`;
        out.innerHTML = T.tidy(`Путь по углам ${o.path.map(pt).join(' → ')}. Пунктир — точки, где ${v('z')} самая большая.`);
      }
    };
    if (o.slider) el.querySelector('#lp-z').addEventListener('input', e => { z = +e.target.value; draw(); });
    live(svg, draw);
  };

  /* Точка — это два числа: сколько вправо и сколько вверх. o: { p, pt, move }, move — числа выбирает ученик (задача про пекарню) */
  fig.point = (el, o) => {
    const p = o.p, pt = o.pt.slice(), most = o.move ? [5, 4] : pt, { draw: base } = plane(p, most.map(x => x + 0.6)), box = n => T.plural(n, 'ящик', 'ящика', 'ящиков');
    el.innerHTML = `${o.move ? `<div class="ctl">${stepper('pt-0', `Печенье ${X(1)}`, pt[0])}${stepper('pt-1', `Вафли ${X(2)}`, pt[1])}</div>` : ''}<svg role="img" aria-label="Выбранная точка и область разрешённых точек"></svg><div class="out" role="status"></div>`;
    const svg = el.querySelector('svg'), out = el.querySelector('.out');
    const draw = () => {
      const [a, b] = pt, left = p.cons.map(c => c.a[0] * a + c.a[1] * b), fine = p.cons.map((c, i) => (c.op === 'le' ? left[i] <= c.b : left[i] >= c.b)), ok = fine.every(Boolean);
      const put = c => `${T.ma(c[0])} · ${T.mc(a)} + ${T.ma(c[1])} · ${T.mc(b)}`;
      base(svg, (x, y, W) => `<path d="M${x(a)} ${y(0)}V${y(b)}H${x(0)}" class="guide"/><circle cx="${x(a)}" cy="${y(b)}" r="8" class="${ok ? 'yes' : 'to'}"/><text x="${x(a) + (x(a) > W - 90 ? -14 : 14)}" y="${y(b) + (b ? 6 : -12)}" text-anchor="${x(a) > W - 90 ? 'end' : 'start'}" class="lb big">(${a}; ${b})</text>`);
      out.innerHTML = (o.move ? [
        `<b>Точка (${a}; ${b})</b> — это ${a} ${box(a)} печенья и ${b} ${box(b)} вафель.`,
        `Мука: ${put(p.cons[0].a)} = ${left[0]} кг, а есть ${p.cons[0].b}. ${fine[0] ? 'Хватает.' : '<b>Не хватает.</b>'}`,
        `Договор: ${put(p.cons[1].a)} = ${left[1]}, а нужно не меньше ${p.cons[1].b}. ${fine[1] ? 'Выполнен.' : '<b>Не выполнен.</b>'}`,
        ok ? `<b>Точка разрешена.</b> Прибыль ${v('z')} = ${put(p.c)} = ${p.c[0] * a + p.c[1] * b}.` : '<b>Точка запрещена.</b> Прибыль считать незачем: такой план не выполнить.',
      ] : [`Точка (${a}; ${b}): от угла ${a} вправо и ${b} вверх. ${!ok ? 'Она за пределами закрашенной фигуры, значит, запрещена.'
        : !a || !b || left.some((s, i) => s === p.cons[i].b) ? 'Она на самом краю закрашенной фигуры. Край тоже разрешён.' : 'Она внутри закрашенной фигуры, значит, разрешена.'}`]).map(t => `<p>${T.tidy(t)}</p>`).join('');
    };
    if (o.move) pt.forEach((_, j) => bindStep(el, `pt-${j}`, () => pt[j], n => { pt[j] = Math.max(0, Math.min(most[j], n)); el.querySelector(`#pt-${j}`).textContent = pt[j]; draw(); }));
    live(svg, draw);
  };

  /* Две полоски: что вышло слева и что стоит справа. Разница между ними и есть новая переменная.
     o: { p, i, x } — одно условие и готовые числа; { p, move } — оба условия, числа выбирает ученик (задача про пекарню) */
  fig.slack = (el, o) => {
    const p = o.p, x = o.move ? [2, 1] : o.x, most = [4, 3], h = 30, left = (c, q) => c.a.reduce((s, a, j) => s + a * q[j], 0);
    const rows = (o.move ? [0, 1] : [o.i]).map(i => {
      const c = p.cons[i], le = c.op === 'le', n = x.length + i + 1;
      return { c, le, name: X(n), flat: 'x' + '₀₁₂₃₄'[n], far: Math.max(c.b, left(c, o.move ? most : x)), who: !o.move ? ['слева', 'справа'] : le ? ['потратили', 'есть'] : ['отдали на', 'обещали'] };
    });
    el.innerHTML = `${o.move ? `<div class="ctl">${stepper('sl-0', `Печенье ${X(1)}`, x[0])}${stepper('sl-1', `Вафли ${X(2)}`, x[1])}</div>` : ''}${rows.map(() => '<div class="slk"><p></p><svg role="img"></svg><p></p></div>').join('')}${o.move ? '<p class="out" role="status"></p>' : ''}`;
    const boxes = [...el.querySelectorAll('.slk')];
    const draw = () => {
      let fine = true;
      rows.forEach(({ c, le, name, flat, far, who }, k) => {
        const L = left(c, x), b = c.b, d = le ? b - L : L - b, lo = Math.min(L, b), hi = Math.max(L, b), [head, svg, foot] = boxes[k].children;
        const W = svg.clientWidth || 320, u = (W - 80) / far, y2 = h + 8, yd = L < b ? 1 : y2;
        const bar = (y, from, to, cls, ...names) => {
          const w = (to - from) * u, t = names.find(s => s.length * 8.4 + 14 < w);
          return (w ? `<rect x="${1 + from * u}" y="${y}" width="${w}" height="${h}" class="${cls}"/>` : '') + (t ? `<text x="${9 + from * u}" y="${y + 20}">${t}</text>` : '');
        };
        let s = bar(1, 0, L, 'br-a', `${who[0]} ${L}`, String(L)) + bar(y2, 0, b, 'br-r', `${who[1]} ${b}`, String(b)) + bar(yd, lo, hi, d > 0 ? 'br-b' : 'br-n');
        if (u > 6) for (let n = 1; n < hi; n++) s += `<path d="M${1 + n * u} ${h + 1}v-5M${1 + n * u} ${y2 + h}v-5" class="br-t"/>`;
        s += `<text x="${hi * u + 11}" y="${yd + 21}" class="big${d < 0 ? ' low' : ''}">${flat} = ${int(d)}</text>`;
        svg.setAttribute('viewBox', `0 0 ${W} ${y2 + h + 2}`); svg.setAttribute('height', y2 + h + 2); svg.innerHTML = s;
        svg.setAttribute('aria-label', `Слева ${L}, справа ${b}, ${flat} = ${int(d)}`);
        if (d < 0) fine = false;
        const put = c.a.map((a, j) => `${T.ma(a)} · ${T.mc(x[j])}`).join(' + ');
        head.innerHTML = T.tidy(!o.move ? 'Сравним то, что вышло слева, и число справа:' : le ? `<b>Мука.</b> Потратили ${put} = ${L} кг, а есть ${b}.` : `<b>Договор.</b> Отдали на ${put} = ${L}, а обещали ${b}.`);
        foot.innerHTML = T.tidy(!o.move ? (le ? `Верхняя полоска короче на ${d}. Поэтому ${d} прибавляем: ${L} + ${d} = ${b}.` : `Верхняя полоска длиннее на ${d}. Поэтому ${d} отнимаем: ${L} − ${d} = ${b}.`)
          : `${L} ${le ? '+' : '−'} ${name} = ${b}, поэтому ${name} = ${int(d)}. ` + (le ? (d > 0 ? 'Столько муки осталось.' : d ? '<b>Минус: муки не хватило.</b>' : 'Муку потратили всю.')
            : d > 0 ? 'Столько отдали сверх договора.' : d ? '<b>Минус: отдали меньше, чем обещали.</b>' : 'Отдали ровно столько, сколько обещали.'));
      });
      if (o.move) el.querySelector('.out').innerHTML = fine ? '<b>План разрешён:</b> обе новые переменные не меньше нуля.' : '<b>План запрещён:</b> новая переменная ушла в минус.';
    };
    if (o.move) x.forEach((_, j) => bindStep(el, `sl-${j}`, () => x[j], n => { x[j] = Math.max(0, Math.min(most[j], n)); el.querySelector(`#sl-${j}`).textContent = x[j]; draw(); }));
    live(el, draw);
  };

  /* Почему берём наименьшее отношение */
  fig.ceil = el => {
    let x = 0.4;
    el.innerHTML = `<div class="ctl">${range('ce-x', `${X(2)} = <b data-x></b>`, 0, 3, 0.1, x)}</div><div class="bars"></div><p class="out" role="status"></p>`;
    const draw = () => {
      const a = 8 - 3 * x, y = 4 - 5 * x, bar = (n, f, val, max) => `<div class="gauge"><span>${n} = ${f}</span><div><i class="${val < -0.001 ? 'neg' : ''}" style="width:${Math.min(100, Math.abs(val) / max * 100)}%"></i></div><b>${dec(val)}</b></div>`;
      el.querySelector('[data-x]').textContent = dec(x);
      el.querySelector('.bars').innerHTML = bar(X(3), `8 − 3${X(2)}`, a, 11) + bar(v('y'), `4 − 5${X(2)}`, y, 11);
      el.querySelector('.out').innerHTML = T.tidy(y > 0.001 ? `Обе переменные ещё не меньше нуля, ${X(2)} можно увеличивать дальше.`
        : y > -0.001 ? `<b>Стоп: ${v('y')} дошла до нуля.</b> Это случилось при ${X(2)} = 4 : 5 = ${num(F(4, 5))} — меньшее из двух отношений. Поэтому из базиса уходит именно ${v('y')}.`
        : a > -0.001 ? `<b>${v('y')} стала отрицательной, так нельзя.</b> Остановиться нужно было раньше, при ${X(2)} = ${num(F(4, 5))}. Второй потолок, 8 : 3 = ${num(F(8, 3))}, уже не важен.`
        : `Теперь отрицательные обе. Прошли оба потолка: ${num(F(4, 5))} и ${num(F(8, 3))}.`);
    };
    el.querySelector('#ce-x').addEventListener('input', e => { x = +e.target.value; draw(); });
    draw();
  };

  /* Сдвиг по циклу: суммы не меняются, стоимость падает */
  fig.flow = el => {
    const p = T.variant6.tr, base = [[0, 2, 1], [2, 0, 1], [0, 0, 4]], sg = { '0:0': 1, '0:2': -1, '1:2': 1, '1:0': -1 };
    let t = 0;
    el.innerHTML = `<div class="ctl">${stepper('fl-t', 'Перевезли по циклу', t)}</div><div class="boards"></div><p class="out" role="status"></p>`;
    const draw = () => {
      const Y = base.map((row, r) => row.map((x, c) => x + (sg[`${r}:${c}`] || 0) * t)), cost = Y.reduce((s, row, r) => s + row.reduce((q, x, c) => q + x * p.cost[r][c], 0), 0), bad = Y.flat().some(x => x < 0);
      const b = T.tr.board('fl', p, Y.map((row, r) => row.map((x, c) => (x || sg[`${r}:${c}`] ? x : null))), { path: [[0, 0], [0, 2], [1, 2], [1, 0]], sign: (r, c) => ({ 1: '+', '-1': '−' }[sg[`${r}:${c}`]] || null) });
      el.querySelector('#fl-t').textContent = t;
      el.querySelector('.boards').innerHTML = T.show([b], { done: true });
      Y.forEach((row, r) => row.forEach((x, c) => { if (x < 0) el.querySelector(`[data-k="fl:${r}:${c}"]`).classList.add('wrong'); }));
      T.drawPaths(el);
      el.querySelector('.out').innerHTML = T.tidy(`Со складов уезжает ${Y.map(row => row.map(int).join(' + ')).map((s, r) => `${s} = ${p.s[r]}`).join('; ')} — суммы не меняются. Стоимость <b>${cost}</b>. ` +
        (bad ? '<b>В одной клетке груз стал отрицательным</b>, столько перевезти нельзя.' : t === 1 ? 'Стало дешевле на 1. Больше взять нельзя: в клетке с «−» остался ноль.' : t ? '' : 'Прибавь единицу и посмотри, что изменится.'));
    };
    bindStep(el, 'fl-t', () => t, n => { t = Math.max(0, Math.min(3, n)); draw(); });
    draw();
    const ro = new ResizeObserver(() => T.drawPaths(el)); ro.observe(el); observers.set(el, ro);
  };

  T.figures = fig;

  /* Задачи варианта 6 — ими начинаются разборы */
  T.variant6 = {
    gauss: { A: [[1, -2, 3], [6, -9, 9], [2, -4, 3]], b: [-9, 2, 5] },
    lp: { c: [1, 2], cons: [{ a: [2, 3], op: 'le', b: 8 }, { a: [3, 5], op: 'ge', b: 4 }] },
    tr: { s: [3, 3, 4], d: [2, 2, 6], cost: [[7, 3, 9], [1, 6, 2], [7, 6, 8]] },
  };
})(window.T);
