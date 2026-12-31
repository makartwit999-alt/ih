/* Микроэкономика в браузере: чем её проверка отличается от общей из ui-parts.js */
'use strict';
module.exports = {
  D: {
    peek: 'gov-2', // урок далеко впереди
    before: ['base-2', 'base-3', 'mkt-1', 'mkt-2', 'mkt-3', 'mkt-4'], whole: 'eq-1', // уроки темы и тот, что закрывает задание
    next: { from: 'el-4', usual: 'el-5', quick: 'eq-2' }, // куда ведёт «дальше» по порядку и когда мало времени
    order: 'Разминка, Спрос и предложение, Рыночное равновесие, Эластичность и выручка, Теория, Налоги и дотации, Излишки и потери, Пробный экзамен',
    learn: ['th-1', 10], // урок с определениями и сколько в нём блоков
    one: 'equil', // единственный номер, решённый в третьей попытке экзамена
    type: '−12,75', pad: [['mkt-1', 0, false], ['eq-1', 0, true], ['el-1', 0, false], ['el-4', 0, true], ['gov-3', 0, true], ['sur-3', 0, true]], // что набирать и где
    keys: ['subst', 'solve', 'perc'], // задачи первых трёх уроков
  },

  /* Живые рисунки: на каждой картинке двигаем ручку и сверяем слова под ней с числами, посчитанными здесь отдельно */
  figures: async () => {
    const { $, $$, bad, fail, to } = (window.L = window.L || (0, eval)('(' + window.LIB + ')')());
    let seen = 0;
    const clean = s => s.replace(/\s+/g, ' ').trim(), dec = x => String(Math.round(x * 100) / 100).replace('.', ',').replace('-', '−');
    const open = async (id, name) => {
      await to(id);
      const f = $(`[data-figure="${name}"]`), x = f.querySelector('input[type="range"]');
      const set = v => { x.value = v; x.dispatchEvent(new Event('input', { bubbles: true })); };
      const each = fn => { for (let v = +x.min; v <= +x.max; v += +x.step) { set(v); fn(v); } };
      /* Под рисунком есть все эти слова */
      const has = (at, ...want) => { const s = clean(f.innerText); want.forEach(w => { seen++; if (!s.includes(w)) fail(`Рисунок ${name}, ${at}: нет «${w}» в «${s}»`); }); };
      return { f, set, each, has, press: k => f.querySelectorAll('.opts button, .seg button')[k].click(), step: n => { for (let i = 0; i < Math.abs(n); i++) f.querySelector(`[data-d="${n > 0 ? 1 : -1}"]`).click(); } };
    };
    const D = p => 120 - 2 * p, S = p => Math.max(0, 4 * p - 60);
    let g = await open('base-1', 'machine');
    g.has('в начале', '120 − 2 · 10 = 120 − 20 = 100'); g.step(4); g.has('цена 30', '120 − 2 · 30 = 120 − 60 = 60'); g.step(20); g.has('до упора', '120 − 2 · 60 = 120 − 120 = 0');
    g = await open('mkt-1', 'buy'); g.each(p => g.has(p, `= ${D(p)}`, `${D(p)}`)); g.set(60); g.has(60, 'не купит никто'); g.set(0); g.has(0, 'Даром');
    g = await open('mkt-2', 'sell'); g.each(p => g.has(p, `= ${dec(4 * p - 60)}`)); g.set(5); g.has(5, 'Вышел минус'); g.set(15); g.has(15, 'Ровно ноль');
    g = await open('mkt-3', 'read'); g.each(p => g.has(p, `Внизу стоит ${D(p)}`));
    g = await open('eq-1', 'both'); g.each(p => g.has(p, p === 30 ? 'Поровну: 60 и 60' : p < 30 ? `${D(p) - S(p)} шт. не хватает. Подними` : `${S(p) - D(p)} шт. останется. Опусти`));
    g = await open('eq-2', 'balance'); g.each(p => g.has(p, p === 30 ? 'Равновесие.' : p < 30 ? `Дефицит ${D(p)} − ${S(p)} = ${D(p) - S(p)} шт.` : `Избыток ${S(p)} − ${D(p)} = ${S(p) - D(p)} шт.`));
    g = await open('eq-3', 'limit');
    for (const top of [true, false]) { g.press(top ? 0 : 1); g.each(p => g.has(`${top ? 'потолок' : 'пол'} ${p}`, ...(top ? p < 30 : p > 30) ? ['Запрет мешает.', `Хотят купить ${D(p)}, хотят продать ${S(p)}.`, `${top ? 'Дефицит' : 'Избыток'} ${Math.abs(D(p) - S(p))} шт., продадут только ${Math.min(D(p), S(p))}.`] : ['Ничего не изменилось.', 'Продадут 60'])); }
    g = await open('eq-4', 'turn'); ['Цена выросла, количество выросло', 'Цена упала, количество упало', 'Цена упала, количество выросло', 'Цена выросла, количество упало'].forEach((w, k) => { g.press(k); g.has(`случай ${k + 1}`, w); });
    g = await open('eq-5', 'push'); g.each(n => g.has(n, ...(n ? [`Новое равновесие: ${(180 + n) / 6} ₽ и ${120 + n - 2 * (180 + n) / 6} шт.`] : ['Ничего не изменилось: 30 ₽ и 60 шт.'])));
    g = await open('el-2', 'point'); g.each(p => { const e = 2 * p / D(p); g.has(p, `= −${dec(e)}.`, e === 1 ? 'Ровно 1 без минуса' : e > 1 ? 'Эластичный:' : 'Неэластичный:'); });
    g = await open('el-3', 'money'); g.each(p => g.has(p, `${p} · ${D(p)} = ${p * D(p)} ₽`, p === 30 ? 'Больше выручки не бывает' : p < 30 ? 'поднять' : 'снизить'));
    /* Налог: цену ищем подбором, чтобы купили ровно столько, сколько выставят за вычетом налога */
    const tax = t => { for (let p = 0; p < 60; p += 0.5) if (Math.abs(D(p) - (4 * (p - t) - 60)) < 1e-9) return [p, p - t, D(p)]; return null; };
    for (const [id, name] of [['gov-1', 'tax'], ['sur-3', 'loss']]) {
      g = await open(id, name); g.step(-10);
      for (let t = 0; t <= 18; t += 3) {
        const [pd, ps, q] = tax(t), cs = (60 - pd) * q / 2, ss = (ps - 15) * q / 2;
        if (name === 'tax') g.has(`налог ${t}`, ...(t ? [`Покупатель платит ${pd} ₽, продавцу остаётся ${ps} ₽`, `Продают ${q} шт. вместо 60`, `${t} · ${q} = ${t * q} ₽`] : ['Налога нет']));
        else g.has(`налог ${t}`, ...(t ? [`${cs} + ${ss} + ${t * q} = ${cs + ss + t * q}`, `Не хватает ${1350 - cs - ss - t * q}`] : ['900 + 450 = 1350']));
        g.step(1);
      }
    }
    g = await open('gov-2', 'burden'); [1, 2, 4, 8].forEach((b, k) => { g.set(k); const x = 9 * 4 / (b + 4); g.has(`отзывчивость ${b}`, `покупатели платят ${dec(x)} ₽, продавцы — ${dec(9 - x)} ₽`); });
    g = await open('sur-1', 'cs'); g.each(p => g.has(p, `${60 - p} · ${D(p)} : 2 = ${dec((60 - p) * D(p) / 2)} ₽`));
    g = await open('sur-2', 'ps'); g.each(p => g.has(p, `${p - 15} · ${S(p)} : 2 = ${dec((p - 15) * S(p) / 2)} ₽`));
    /* Новости: каждая двигает свою линию в свою сторону, а подешевевший пирожок — никакую */
    g = await open('mkt-4', 'events'); ['Спрос вырос.', 'Спрос упал.', 'Предложение упало.', 'Предложение выросло.', 'Линии стоят на месте.'].forEach((w, k) => { g.press(k); g.has(`новость ${k + 1}`, w); });
    return { bad, note: `подписей под рисунками сверено ${seen}` };
  },
};
