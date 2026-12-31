/* Проверка страницы в настоящем браузере: node tests/ui.js [часть,часть]
   Нужен Playwright с Chromium. Без аргументов идут все части сразу, в разных вкладках. */
'use strict';
const path = require('path');
const { chromium } = require('playwright');
const URL = 'file://' + path.resolve(__dirname, '../index.html');
const only = (process.argv[2] || '').split(',').filter(Boolean);

/* Выполняется внутри страницы */
const lib = () => {
  const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
  const T = window.T, bad = [];
  const fail = m => { if (bad.length < 25) bad.push(m); };
  /* Склейка коротких равенств не должна путать вложенность тегов: браузер такое молча «чинит» */
  const glue = T.tidy;
  T.tidy = h => {
    const t = glue(h), open = [];
    for (const [, close, name] of t.matchAll(/<(\/?)([a-z]+)[^>]*>/g)) if (!close) open.push(name); else if (open.pop() !== name) { fail('Перепутаны теги: ' + t.slice(0, 200)); break; }
    return t;
  };
  const tick = () => new Promise(r => setTimeout(r, 0));
  const saved = () => JSON.parse(localStorage.getItem('variant6'));
  const to = async id => { location.hash = '#' + id; await tick(); await tick(); };
  /* Страница обрезает лишнее по бокам, поэтому мало сравнить ширину: ищем всё, что вылезло за край */
  const wide = where => {
    const w = document.documentElement.scrollWidth;
    if (w > innerWidth) fail(`${where}: страница шире экрана, ${w} > ${innerWidth}`);
    for (const n of $$('.hello *, #page *')) {
      const r = n.getBoundingClientRect();
      if (r.width && (r.right > innerWidth + 1 || r.left < -1) && !n.closest('.paper, svg')) { fail(`${where}: за краем экрана «${n.textContent.trim().slice(0, 30)}» (${n.tagName}.${n.className}, ${Math.round(r.left)}…${Math.round(r.right)})`); break; }
    }
  };
  /* Мелкий текст: меньше 13px бывают только индексы и числа в дробях */
  const tiny = where => {
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n; (n = walk.nextNode());) {
      const p = n.parentElement;
      if (!n.data.trim() || p.closest('sub, sup, .fr, .vh, option, script') || !p.getClientRects().length) continue;
      const f = parseFloat(getComputedStyle(p).fontSize);
      if (f < 13) { fail(`${where}: мелкий текст ${f}px «${n.data.trim().slice(0, 30)}»`); break; }
    }
  };
  /* Обрезанный текст: содержимое клетки не должно вылезать за неё */
  const spill = where => $$('.pl td, .pl th, .fig td').forEach(td => { if (td.scrollWidth > td.clientWidth + 3) fail(`${where}: не помещается «${td.textContent.trim().slice(0, 30)}» (${td.scrollWidth} > ${td.clientWidth})`); });
  /* Ответ в поле виден целиком: и пока пишут, и потом */
  const clip = where => $$('input[data-in]').forEach(i => {
    const s = i.nextElementSibling, a = i.getBoundingClientRect(), b = s && s.getBoundingClientRect();
    if (/\/\d/.test(i.value) && i !== document.activeElement && !s) fail(`${where}: «${i.value}» не стала дробью`);
    if (s ? b.left < a.left + 1 || b.right > a.right - 1 || b.top < a.top || b.bottom > a.bottom : i.scrollWidth > i.clientWidth + 1) fail(`${where}: в поле не помещается «${i.value}» (${s ? `${Math.round(b.width)}×${Math.round(b.height)} в ${Math.round(a.width)}×${Math.round(a.height)}` : `${i.scrollWidth} > ${i.clientWidth}`})`);
  });
  const junk = where => { const m = document.body.innerText.match(/undefined|NaN|\[object|\$|@|null/); if (m) fail(`${where}: в тексте «${m[0]}»`); };
  /* Любое число на листе можно нажать, и оно скажет, откуда взялось. all — и те, что считают на этом шаге */
  const taps = (where, step, all) => {
    const signs = new Set(step.boards.filter(b => b.signs).flatMap(T.cellsOf).map(q => q[0])); // плюсы и минусы шахматной доски — не числа
    const list = step.boards.filter(b => all || !b.reveal).flatMap(T.cellsOf).filter(([k, c]) => !c.hide && !signs.has(k) && (all || !c.ask));
    list.forEach(([k]) => { if (!$(`.paper button[data-cell="${k}"]`)) fail(`${where}: на число ${k} нельзя нажать`); });
    return list.map(q => q[0]);
  };
  const state = (l, i) => saved().W[`${l.id}/${i}`];
  const built = (l, i) => { const x = l.tasks[i], S = state(l, i), t = T.tasks[x.task]; return [S, t.build(S.fixed && x.fixed ? x.fixed : t.make(T.rng(S.seed), S.lvl))]; };
  const put = (inp, v) => { inp.focus(); inp.value = v; inp.dispatchEvent(new Event('input', { bubbles: true })); clip('Пишем ответ'); inp.blur(); clip('Ответ записан'); };
  const txt = v => (v.d === 1 ? String(v.n) : `${v.n}/${v.d}`).replace('-', '−');
  return { $, $$, T, bad, fail, tick, saved, to, wide, tiny, spill, clip, junk, taps, state, built, put, txt };
};

/* Разбор: все уроки, все шаги, каждое число; ширина и подсветка */
const watch = async () => {
  const { $, $$, T, bad, fail, to, wide, tiny, spill, junk, taps, built } = (window.L = window.L || (0, eval)('(' + window.LIB + ')')());
  let numbers = 0, steps = 0, clicks = 0, links = 0;
  for (const id of ['start', 'exam', 'notes']) { await to(id); wide(id); tiny(id); junk(id); }
  for (const l of T.lessons) {
    await to(l.id); wide(l.id); junk(l.id);
    for (let i = 0; i < l.tasks.length; i++) {
      if (l.tasks.length > 1) $(`[data-tab="${i}"]`).click();
      for (const round of [0, 1, 2]) {
        if (round) $('[data-act="new"]').click();
        const n = built(l, i)[1].steps.length;
        for (let k = 0; k < n; k++) {
          if (k) $(`.rail [data-go="${k}"]`).click();
          const at = `${l.id}/${l.tasks[i].task} шаг ${k + 1}${round ? '' : ' (вариант 6)'}`, step = built(l, i)[1].steps[k];
          steps++; wide(at); spill(at); junk(at); taps(at, step, true); if (!round) tiny(at);
          const cells = new Map(step.boards.flatMap(T.cellsOf));
          for (const b of $$('.cx')) {
            b.click(); numbers++;
            const c = cells.get(b.dataset.cell);
            if (!$('.why .eq').textContent) fail(`${at}: пустое объяснение ${b.dataset.cell}`);
            if (!$(`.paper [data-k="${b.dataset.cell}"].sel`)) fail(`${at}: клетка ${b.dataset.cell} не нашлась`);
            (c.refs || []).forEach(([r, m]) => { if (!$(`.paper [data-k="${r}"].s${m}`)) fail(`${at}: ${b.dataset.cell} ссылается на ${r}, а его нет на экране`); });
          }
          for (const b of $$('.paper button[data-cell]')) {
            b.click(); clicks++;
            if (!$('.why .wh') || $('.why').textContent.length < 25) fail(`${at}: у числа ${b.dataset.cell} нет объяснения`);
            for (const a of $$('.why a')) if (!T.lessonById[a.hash.slice(1)]) fail(`${at}: у числа ${b.dataset.cell} ссылка в никуда`);
          }
          const link = $('.why [data-see]');
          if (link) {
            const see = link.dataset.see, v = $('.why .wh b').textContent;
            link.click(); links++;
            if (!$(`.paper [data-k="${see}"].sel`) || $('.why .wh b').textContent !== v) fail(`${at}: переход к шагу с расчётом не показал число`);
            $(`.rail [data-go="${k}"]`).click();
          }
          wide(at + ' после нажатий');
        }
      }
    }
  }
  return { bad, note: `шагов ${steps}, чисел ${numbers}, нажатий в таблицах ${clicks}, переходов ${links}` };
};

/* Решаем всё по шагам: сначала ошибка и подсказка, потом чистое решение; то же без помощи */
const solve = async () => {
  const { $, $$, T, bad, fail, to, wide, spill, saved, taps, built, put, txt } = (window.L = window.L || (0, eval)('(' + window.LIB + ')')());
  let done = 0, early = 0;
  const one = (l, i, dirty) => {
    const key = l.tasks[i].key || l.tasks[i].task, at = `${l.id}/${l.tasks[i].task}`;
    for (let guard = 0; guard < 60; guard++) {
      const [S, B] = built(l, i), step = B.steps[S.i], g = step.go;
      if (S.done) return at;
      if (dirty) {
        spill(at);
        if (g.type !== 'pick' && !S.solved) for (const k of taps(`${at} шаг ${S.i + 1} до ответа`, step, g.type === 'read')) { // в «выбери клетку» нажатие — это ответ
          $(`.paper button[data-cell="${k}"]`).click(); early++;
          if (!$('.why .wh') || $('.why').textContent.length < 25) fail(`${at} шаг ${S.i + 1} до ответа: у числа ${k} нет объяснения`);
        }
      }
      if (S.solved || g.type === 'read') { $('.pl [data-act="next"]').click(); continue; }
      if (g.type === 'fill') {
        const cells = T.asks(step);
        if (dirty) {
          put($('.pl input[data-in]'), '777'); $('[data-act="check"]').click();
          if (!$('.msg .no') || !$('.pl input.bad')) fail(`${at} шаг ${S.i + 1}: ошибка не замечена`);
          for (let h = 0; h < 3; h++) $('[data-act="hint"]').click();
          if (!$('.msg .hm')) fail(`${at} шаг ${S.i + 1}: нет подсказки`);
          wide(`${at} шаг ${S.i + 1} с подсказкой`);
        }
        for (const [k, c] of cells) { const inp = $(`.pl input[data-in="${k}"]`); if (inp) put(inp, txt(c.v)); else if (!built(l, i)[0].ok.includes(k)) fail(`${at} шаг ${S.i + 1}: нет поля ${k}`); }
        $('[data-act="check"]').click();
      } else if (g.type === 'choice') {
        if (dirty) { const w = $$('.pl [data-opt]').find((_, q) => !g.options[q].ok); if (w) { w.click(); if (!$('.msg .no')) fail(`${at} шаг ${S.i + 1}: неверный выбор без пояснения`); } }
        $$('.pl [data-opt]').find((_, q) => g.options[q].ok).click();
      } else {
        if (dirty) {
          const w = $$(`.pl [data-b="${g.board}"] td[data-k]`).find(td => { const [, r, c] = td.dataset.k.split(':'); return !g.targets.some(t => String(t[0]) === r && (g.unit === 'row' || String(t[1]) === c)); });
          if (w) { w.click(); if (!$('.msg .no')) fail(`${at} шаг ${S.i + 1}: неверная клетка без пояснения`); }
          if (g.hint) $('[data-act="hint"]').click();
        }
        for (const t of g.targets) $(g.unit === 'row' ? `.pl td[data-k^="${g.board}:${t[0]}:"]` : `.pl td[data-k="${g.board}:${t.join(':')}"]`).click();
      }
      if (!built(l, i)[0].solved) { fail(`${at} шаг ${S.i + 1}: верный ответ не принят. ${$('.msg').textContent}`); $('[data-act="reveal"]').click(); }
    }
    fail(`${at}: решение не закончилось`);
  };
  const count = k => saved().P.solved[k] || 0;
  for (const l of T.lessons) {
    await to(l.id);
    for (let i = 0; i < l.tasks.length; i++) {
      const x = l.tasks[i], key = x.key || x.task, t = T.tasks[x.task];
      if (l.tasks.length > 1) $(`[data-tab="${i}"]`).click();
      $('.pl [data-mode="do"]').click();
      let was = count(key); one(l, i, true);
      const used = built(l, i)[0].hints > 0;
      if (count(key) - was !== (used || (x.lvl && built(l, i)[0].lvl < x.lvl) ? 0 : 1)) fail(`${l.id}/${key}: после решения с ошибками${used ? ' и подсказками' : ''} зачёт +${count(key) - was}`);
      const lvls = t.levels ? t.levels.length : 1;
      for (let q = 0; q < lvls; q++) {
        if (t.levels) { const s = $('.pl [data-lvl]'); s.value = q; s.dispatchEvent(new Event('change', { bubbles: true })); } else $('.pl [data-act="again"]').click();
        was = count(key); one(l, i); done++;
        if (!/без единой ошибки/.test($('.pl .done').textContent)) fail(`${l.id}/${key} ур. ${q}: чистое решение названо иначе — ${$('.pl .done').textContent.trim().slice(0, 60)}`);
        const must = q >= (x.lvl || 0) ? 1 : 0;
        if (count(key) - was !== must) fail(`${l.id}/${key} ур. ${q}: зачёт +${count(key) - was}, ждали +${must}`);
      }
      if ($('.pl [data-mode="solo"]')) {
        $('.pl [data-mode="solo"]').click();
        const [S, B] = built(l, i), cells = B.final.boards.flatMap(T.cellsOf).filter(([, c]) => c.ask);
        wide(`${l.id} без помощи`); spill(`${l.id} без помощи`);
        cells.forEach(([k]) => put($(`.pl input[data-in="${k}"]`), '777')); $('[data-act="check"]').click();
        if (!$('.msg .no')) fail(`${l.id} без помощи: ошибка не замечена`);
        was = count(key);
        cells.forEach(([k, c]) => put($(`.pl input[data-in="${k}"]`), txt(c.v))); $('[data-act="check"]').click(); done++;
        if (!$('.pl .done') || count(key) !== was + 1) fail(`${l.id} без помощи: верный ответ не принят. ${$('.msg').textContent}`);
        $('[data-act="solution"]').click();
        if (built(l, i)[0].mode !== 'watch') fail(`${l.id}: разбор после решения не открылся`);
      }
    }
    await to('start');
  }
  const say = $('#say').textContent, n = $$('.cell.done').length;
  if (!n || !say.includes(` ${n} урок`)) fail(`Приветствие считает уроки неверно: «${say}», а закрашено ${n}`);
  return { bad, note: `решено ${done} задач, нажатий до ответа ${early}, на листе ${$('.score').textContent}` };
};

/* Рисунки, теория, экзамен, сохранение */
const rest = async () => {
  const { $, $$, T, bad, fail, to, wide, clip, junk, saved, put, txt, tick } = (window.L = window.L || (0, eval)('(' + window.LIB + ')')());
  /* Приветствие: новичку одно, вернувшемуся другое, в уроках его нет */
  const hello = (when, say, btn, hash) => {
    const said = $('#say').textContent, a = $('#go a');
    if (!said.startsWith(say) || !a || !a.textContent.startsWith(btn) || a.hash !== hash) fail(`Приветствие, ${when}: «${said}», кнопка «${a && a.textContent}» ведёт на ${a && a.hash}`);
    if (!$('.hello .seal').getBoundingClientRect().width || !$('.hello .word').getBoundingClientRect().width) fail(`Приветствие, ${when}: логотипа не видно`);
  };
  await to('start'); hello('первый раз', 'Привет!', 'Начать с нуля', '#' + T.lessons[0].id);
  /* Точку выбирают руками: числа, расчёт и вывод меняются вместе */
  await to('lp-1');
  if ($('.hello').getClientRects().length) fail('Приветствие видно в уроке');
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
  for (const [k, ...want] of [[0, '7 + 1 = 8', 'Почему не вычесть?', '7 − (−1) = 7 + 1 = 8'], [1, '11 − 7 = 4', 'Почему не прибавить?', '11 + (−7) = 11 − 7 = 4']]) {
    $(`.rail [data-go="${k}"]`).click();
    const now = $('.quiz').textContent.replace(/\s+/g, ' ');
    want.forEach(w => { if (!now.includes(w)) fail(`Знак новой переменной, шаг ${k + 1}: нет «${w}» в «${now}»`); });
    if (!$('.pl [data-fig] svg rect')) fail(`Знак новой переменной, шаг ${k + 1}: нет рисунка`);
  }
  await to('inv-8');
  $('[data-hide]').click();
  if ($$('.wr.shut').length !== 10) fail(`Теория: спрятано блоков ${$$('.wr.shut').length}`);
  $('.wr > button').click();
  if ($$('.wr.shut').length !== 9) fail('Теория: блок не открылся');
  await to('inv-9');
  for (let pass = 0; pass < 2; pass++) {
    for (let q = 0; q < 10; q++) {
      for (let k = 0; k < 60 && !$('[data-next]'); k++) {
        const list = $$('[data-quiz] [data-o]:not(:disabled)');
        list[k % list.length].click();
      }
      if (!$('[data-next]')) { fail(`Теория: вопрос ${q + 1} не решается перебором`); break; }
      wide(`inv-9 вопрос ${q + 1}`); junk(`inv-9 вопрос ${q + 1}`);
      if (!$('.got') && !$('.not')) fail(`Теория: вопрос ${q + 1} не говорит, почему не остальные ответы`);
      $('[data-next]').click();
    }
    if (!$('.pl .done')) fail('Теория: нет итога');
    $('[data-again]').click();
  }
  for (let round = 0; round < 3; round++) {
    await to('exam'); await tick();
    if (round) $('[data-act="again"]').click();
    const S = saved().W.exam, r = T.rng(S.seed), g = T.tasks.gauss.make(r, 1), lp = T.tasks.lp1.make(r, 1), tr = T.tasks.tr1.make(r, 1), P = { gauss: g, lp1: lp, lp2: lp, tr1: tr, tr2: tr };
    for (const q of T.exam.parts) {
      if (round === 2 && q.id !== 'tr1') continue;
      T.tasks[q.task].build(P[q.id]).final.boards.flatMap(T.cellsOf).filter(([, c]) => c.ask).forEach(([k, c]) => put($(`[data-part="${q.id}"] input[data-in="${k}"]`), txt(c.v)));
    }
    wide('экзамен');
    $('[data-act="send"]').click();
    if (round === 2) { if (!/Пустые номера: 2, 3.1, 3.2, 4.2/.test($('[data-warn]').textContent)) fail('Экзамен: нет предупреждения о пустых номерах'); $('[data-act="send"]').click(); }
    const want = round === 2 ? 4 : 31;
    wide('экзамен после сдачи'); clip('экзамен после сдачи');
    if (parseInt($('.result .pen').textContent, 10) !== want) fail(`Экзамен: ${$('.result .pen').textContent}, ждали ${want}. ${$$('.ans-f .no').map(x => x.textContent).join(' / ')}`);
    $$('[data-tick]').forEach(c => c.click());
    if (parseInt($('.result .pen').textContent, 10) !== want + 9) fail(`Экзамен с теорией: ${$('.result .pen').textContent}`);
    for (const q of T.exam.parts) { $(`[data-show="${q.id}"]`).click(); if (!$('[data-walk] h4')) fail(`Экзамен: разбор ${q.id} не открылся`); wide(`экзамен, разбор ${q.id}`); }
  }
  await to('start');
  hello('после уроков', 'С возвращением! Продолжим', 'Продолжить: ', '#inv-9');
  if (!/Лучший результат: 40/.test(document.body.innerText)) fail('Главная: нет лучшего результата');
  return { bad, note: 'теория, экзамен и сохранение' };
};

/* Экранная клавиатура: решаем настоящими касаниями, как на телефоне */
const taps = async p => {
  const bad = [], fail = m => bad.push(m), key = k => p.locator(`.pad [data-p="${k}"]`).tap();
  const value = () => p.evaluate(() => (document.activeElement.dataset.in ? document.activeElement.value : null));
  const type = async s => { for (const ch of s) await key(ch); };
  /* Ответы в том порядке, в каком стоят поля */
  const answers = (id, i, solo) => p.evaluate(([l, k, s]) => {
    const L = window.L = window.L || (0, eval)('(' + window.LIB + ')')(), [S, B] = L.built(window.T.lessonById[l], k);
    const cells = new Map((s ? B.final : B.steps[S.i]).boards.flatMap(window.T.cellsOf));
    return L.$$('.pl input[data-in]').map(x => L.txt(cells.get(x.dataset.in).v));
  }, [id, i, solo]);
  /* Поле, в которое пишут, видно целиком и не спрятано под клавишами */
  const seen = async at => { if (!await p.evaluate(() => { const r = document.activeElement.getBoundingClientRect(), k = document.querySelector('.pad').getBoundingClientRect(); return r.top >= 0 && r.bottom <= k.top; })) fail(`${at}: поле закрыто клавиатурой`); };
  let cells = 0;
  const go = async (id, tab, solo) => {
    await p.evaluate(h => { location.hash = '#' + h; }, id); await p.waitForSelector('.pl');
    if (tab) await p.locator(`[data-tab="${tab}"]`).tap();
    await p.locator(`.pl [data-mode="${solo ? 'solo' : 'do'}"]`).tap();
    if (await p.locator('.pad').isVisible()) fail(`${id}: клавиатура открылась сама`);
    await p.locator('.pl input[data-in]').first().tap();
    if (!await p.locator('.pad').isVisible()) return fail(`${id}: клавиатура не появилась`);
    await type('−12/7'); if (await value() !== '−12/7') fail(`${id}: набрано «${await value()}» вместо −12/7`);
    for (let i = 0; i < 5; i++) await key('⌫');
    if (await value() !== '') fail(`${id}: стирание не работает, осталось «${await value()}»`);
    const list = await answers(id, tab, solo);
    for (let i = 0; i < list.length; i++) { await seen(`${id}, поле ${i + 1}`); await type(list[i]); cells++; if (i < list.length - 1) await key('→'); }
    await key('✓');
    if (!/Верно!|без единой ошибки/.test(await p.locator('.pl').innerText())) fail(`${id}: верный ответ не принят: ${await p.locator('.msg').innerText()}`);
    if (await p.locator('.pad').isVisible()) fail(`${id}: клавиатура осталась после ответа`);
  };
  await go('gauss-2', 0, false); await go('inv-4', 1, true); await go('gauss-5', 0, true); await go('tr-6', 0, true); await go('lp-7', 0, true);
  return { bad, note: `клавиатура, заполнено полей ${cells}` };
};

(async () => {
  const browser = await chromium.launch();
  const jobs = {};
  for (const [w, h] of [[360, 740], [400, 860], [720, 1000], [1280, 900]]) jobs['watch' + w] = [w, h, watch];
  jobs.solve360 = [360, 740, solve]; jobs.solve1280 = [1280, 900, solve]; jobs.rest390 = [390, 844, rest]; jobs.rest1280 = [1280, 900, rest]; jobs.pad390 = [390, 844, taps];
  let failed = 0;
  const run = async (name, [width, height, fn]) => {
    const t = Date.now(), phone = width < 500;
    const c = await browser.newContext({ viewport: { width, height }, isMobile: phone, hasTouch: phone }), p = await c.newPage(), errs = [];
    p.on('pageerror', e => errs.push(`${e.message} ${(e.stack || '').split('\n')[1] || ''}`));
    p.on('console', m => m.type() === 'error' && !/ERR_|Failed to load/.test(m.text()) && errs.push(m.text()));
    await p.goto(URL); await p.evaluate(s => { window.LIB = s; }, lib.toString());
    const res = fn === taps ? await taps(p) : await p.evaluate(`(${fn.toString()})()`);
    const lines = [...new Set([...errs.map(e => 'Ошибка в консоли: ' + e), ...res.bad])];
    if (fn === rest || fn === solve) { // после перезагрузки прогресс на месте
      const before = await p.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem('variant6')).P));
      await p.reload(); await p.waitForTimeout(100);
      if (before !== await p.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem('variant6')).P))) lines.push('После перезагрузки прогресс изменился');
    }
    failed += lines.length;
    console.log(`${lines.length ? 'ПЛОХО' : 'ок   '} ${name}: ${res.note}, ${((Date.now() - t) / 1000).toFixed(1)} с${lines.map(x => '\n   ' + x).join('')}`);
    await c.close();
  };
  const list = Object.entries(jobs).filter(([n]) => !only.length || only.some(o => n.startsWith(o)));
  await Promise.all(list.map(([n, j]) => run(n, j).catch(e => { failed++; console.log(`ПЛОХО ${n}: ${e.message}`); })));
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
