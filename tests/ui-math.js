/* Вышмат в браузере: чем его проверка отличается от общей из ui-parts.js */
'use strict';
module.exports = {
  D: {
    peek: 'tr-3', // урок далеко впереди
    before: ['base-2', 'base-3', 'gauss-1', 'gauss-2', 'gauss-3', 'gauss-4'], whole: 'gauss-5', // уроки темы и тот, что закрывает задание
    next: { from: 'gauss-5', usual: 'gauss-6', quick: 'tr-1' }, // куда ведёт «дальше» по порядку и когда мало времени
    order: 'Разминка, Транспортная задача, Метод Гаусса, Обратная матрица, Симплекс-метод, Пробный экзамен',
    learn: ['inv-8', 10], // урок с ответом на теорию и сколько в нём блоков
    one: 'tr1', // единственный номер, решённый в третьей попытке экзамена
    type: '−12/7', pad: [['gauss-2', 0, false], ['inv-4', 1, true], ['gauss-5', 0, true], ['tr-6', 0, true], ['lp-7', 0, true]], // что набирать и где
    keys: ['neg', 'frac', 'rowop'], // задачи первых трёх уроков
  },

  /* Живые рисунки: числа, расчёт и вывод верны */
  figures: async () => {
    const { $, bad, fail, to, wide } = (window.L = window.L || (0, eval)('(' + window.LIB + ')')());
    /* Точку выбирают руками: числа, расчёт и вывод меняются вместе */
    await to('lp-1');
    const fig = $('[data-figure="point"]'), says = () => fig.querySelector('.out').textContent.replace(/\s+/g, ' ');
    const step = (j, n) => { for (let i = 0; i < Math.abs(n); i++) fig.querySelector(`#pt-${j}`).parentElement.querySelector(`[data-d="${n > 0 ? 1 : -1}"]`).click(); };
    const seen = (what, ...want) => want.forEach(w => { if (!says().includes(w)) fail(`Рисунок точки, ${what}: нет «${w}» в «${says()}»`); });
    seen('в начале', 'Точка (1; 2)', '2 · 1 + 3 · 2 = 8', 'Точка разрешена.', '= 5');
    step(1, 1); seen('вафель стало 3', 'Точка (1; 3)', '2 · 1 + 3 · 3 = 11', 'Не хватает.', 'Точка запрещена.');
    step(1, -9); step(0, -9); seen('ноль', 'Точка (0; 0)', '3 · 0 + 5 · 0 = 0', 'Не выполнен.', 'Точка запрещена.');
    step(0, 4); seen('край', 'Точка (4; 0)', '2 · 4 + 3 · 0 = 8', 'Точка разрешена.', '= 4');
    /* Полоски «сколько не хватает» и «сколько лишнего»: минус у новой переменной — план запрещён */
    await to('lp-2');
    const bars = $('[data-figure="slack"]'), move = (j, n) => { for (let i = 0; i < Math.abs(n); i++) bars.querySelector(`#sl-${j}`).parentElement.querySelector(`[data-d="${n > 0 ? 1 : -1}"]`).click(); };
    const told = (what, ...want) => { const now = bars.textContent.replace(/\s+/g, ' '); want.forEach(w => { if (!now.includes(w)) fail(`Рисунок с полосками, ${what}: нет «${w}» в «${now}»`); }); };
    told('в начале', '2 · 2 + 3 · 1 = 7 кг', '7 + x3 = 8, поэтому x3 = 1', '11 − x4 = 4, поэтому x4 = 7', 'План разрешён');
    move(1, 1); told('вафель стало 2', '10 + x3 = 8, поэтому x3 = −2', 'муки не хватило', 'План запрещён');
    move(0, -1); told('ровно вся мука', '8 + x3 = 8, поэтому x3 = 0', 'Муку потратили всю', 'План разрешён');
    move(1, -9); told('мало товара', '3 − x4 = 4, поэтому x4 = −1', 'меньше, чем обещали', 'План запрещён');
    move(0, 9); move(1, 9); wide('Рисунок с полосками, больше всего');
    /* Разбор говорит, почему подходит этот знак и почему не другой */
    await to('lp-2-see');
    for (const [k, ...want] of [[0, '7 + 1 = 8', 'Почему не вычесть?', '7 − (−1) = 7 + 1 = 8'], [1, '11 − 7 = 4', 'Почему не прибавить?', '11 + (−7) = 11 − 7 = 4']]) {
      $(`.rail [data-go="${k}"]`).click();
      const now = $('.quiz').textContent.replace(/\s+/g, ' ');
      want.forEach(w => { if (!now.includes(w)) fail(`Знак новой переменной, шаг ${k + 1}: нет «${w}» в «${now}»`); });
      if (!$('.pl [data-fig] svg rect')) fail(`Знак новой переменной, шаг ${k + 1}: нет рисунка`);
    }
    return { bad, note: 'точка, полоски и знак новой переменной' };
  },

  /* Запись прошлой версии открывается, как будто ничего не менялось */
  old: async ({ is, open, say, done }) => {
    /* Запись прошлой версии: счётчики, лучший результат и место. Режим «разбор» раньше жил в той же ячейке, что и решение */
    const old = { P: { solved: { neg: 3, frac: 5, rowop: 3, addr: 1 }, best: 13, exams: 1, last: 'inv-1', at: 5 }, W: { 'inv-1/0': { mode: 'watch', fixed: true, seed: 7, lvl: 0, i: 1, far: 1, vals: {}, ok: [], bad: [], picked: [], hint: {} } } };
    const q = await open(JSON.stringify(old));
    is('Старая запись, приветствие', await say(q), 'С возвращением! Пройдено 3 урока из 34.'); is('Старая запись, закрашено', await done(q), 3);
    is('Старая запись, экзамен', await q.locator('.last .sub').innerText(), 'Лучший результат: 13 из 40'); is('Старая запись, место', await q.locator('.here').getAttribute('href'), '#inv-1-do');
    await q.locator('#go a').click(); await q.waitForSelector('.pl input, .pl [data-opt], .pl td[role=button]'); is('Старая запись, решение', await q.evaluate(() => window.T.progress.W['inv-1/0'].mode), 'do'); await q.close();
  },
};
