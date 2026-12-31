/* Проверка страницы в настоящем браузере: node tests/ui.js math|micro [часть,часть]
   Нужен Playwright с Chromium. Без названий идут все части сразу, в разных вкладках.
   Здесь: просмотреть и решить все уроки. Путь ученика, экзамен, рисунки, клавиатура и сохранение — в ui-parts.js,
   чем тренажёры отличаются — в ui-math.js и ui-micro.js */
'use strict';
const path = require('path');
const { chromium } = require('playwright');
const course = process.argv[2], file = { math: 'index.html', micro: 'micro.html' }[course];
if (!file) { console.error('Какой тренажёр: math или micro?'); process.exit(2); }
const URL = 'file://' + path.resolve(__dirname, '..', file), own = require(`./ui-${course}.js`), { journey, rest, turn, taps, store } = require('./ui-parts.js')(URL);
const only = (process.argv[3] || '').split(',').filter(Boolean);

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
  const KEY = T.course.key, saved = () => JSON.parse(localStorage.getItem(KEY));
  const to = async id => { location.hash = '#' + id; await tick(); await tick(); };
  /* Адрес ступени урока: see — разбор, do — примеры; у урока с несколькими задачами в конце номер задачи */
  const stage = (l, at, i = 0) => `${l.id}-${at}${l.tasks.length > 1 ? `-${i + 1}` : ''}`;
  /* Страница обрезает лишнее по бокам, поэтому мало сравнить ширину: ищем всё, что вылезло за край */
  const wide = where => {
    const w = document.documentElement.scrollWidth;
    if (w > innerWidth) fail(`${where}: страница шире экрана, ${w} > ${innerWidth}`);
    for (const n of $$('.top *, .hello *, #page *')) {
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
  /* Кнопки и ссылки, на которые нажимают пальцем, не ниже 44px; ссылка внутри фразы не в счёт */
  const small = where => {
    for (const n of $$('.top a, #go a, .steps a, .tabs a, .stops a, .stops summary, .seg button, .b1, .b2, .pl-set select, .end a')) {
      const r = n.getBoundingClientRect();
      if (r.width && r.height < 43.5) { fail(`${where}: мелкая кнопка «${n.textContent.trim().slice(0, 30)}», ${Math.round(r.height)}px`); break; }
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
  /* Рисунки: подписи и точки не вылезают за край, подписи не ложатся друг на друга */
  const drawn = (where, root) => root.querySelectorAll('svg.mk').forEach(svg => {
    const box = svg.getBoundingClientRect(), out = r => r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1;
    if (!box.width || !svg.children.length) return fail(`${where}: пустой рисунок`);
    const all = [...svg.querySelectorAll('text')].filter(t => t.textContent.trim()).map(t => [t.textContent.trim(), t.getBoundingClientRect()]);
    for (const c of svg.querySelectorAll('circle')) if (out(c.getBoundingClientRect())) fail(`${where}: точка за краем рисунка`);
    all.forEach(([s, r], i) => {
      if (out(r)) fail(`${where}: подпись «${s}» вылезла за рисунок`);
      all.slice(i + 1).forEach(([z, q]) => { if (Math.min(r.right, q.right) - Math.max(r.left, q.left) > 2 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 5) fail(`${where}: подписи «${s}» и «${z}» легли друг на друга`); });
    });
    const path = q => [...svg.querySelectorAll(q)].map(p => p.getAttribute('d').match(/-?[\d.]+/g).map(Number)), line = path('.mk-d, .mk-s'), all2 = [...line, ...path('.arrow')]; // буква D или S стоит рядом с линией и стрелкой, а не на них, «дефицит» — между линиями
    for (const t of svg.querySelectorAll('text')) {
      const word = /^(дефицит|избыток)/.test(t.textContent), ink = word ? line : all2;
      if (!word && !/^[DS]( |$)/.test(t.textContent)) continue;
      const b = t.getBBox(), y = +t.getAttribute('y'), on = ([x1, y1, x2, y2]) => { for (let k = 0; k <= 1; k += 0.004) { const x = x1 + (x2 - x1) * k, z = y1 + (y2 - y1) * k; if (x > b.x && x < b.x + b.width && z > y - 11 && z < y + 1) return true; } return false; };
      if (ink.some(on)) fail(`${where}: подпись «${t.textContent}» легла на линию`);
      if (word && y > +svg.getAttribute('height') - 46 - 5) fail(`${where}: подпись «${t.textContent}» легла на ось`);
    }
  });
  const junk = where => { const m = document.body.innerText.match(/undefined|NaN|\[object|\$|@|null/); if (m) fail(`${where}: в тексте «${m[0]}»`); };
  /* Любое число на листе можно нажать, и оно скажет, откуда взялось. all — и те, что считают на этом шаге */
  const taps = (where, step, all) => {
    const signs = new Set(step.boards.filter(b => b.signs).flatMap(T.cellsOf).map(q => q[0])); // плюсы и минусы шахматной доски — не числа
    const list = step.boards.filter(b => all || !b.reveal).flatMap(T.cellsOf).filter(([k, c]) => !c.hide && !signs.has(k) && (all || !c.ask));
    list.forEach(([k]) => { if (!$(`.paper button[data-cell="${k}"]`)) fail(`${where}: на число ${k} нельзя нажать`); });
    return list.map(q => q[0]);
  };
  /* Задача, которая сейчас на экране: её состояние и пошаговое решение. at — ступень урока */
  const built = (l, i, at = 'do') => { const x = l.tasks[i], S = saved().W[`${l.id}/${i}${at === 'see' ? '/see' : ''}`], t = T.tasks[x.task]; return [S, t.build(S.fixed && x.fixed ? x.fixed : t.make(T.rng(S.seed), S.lvl))]; };
  const put = (inp, v) => { inp.focus(); inp.value = v; inp.dispatchEvent(new Event('input', { bubbles: true })); clip('Пишем ответ'); inp.blur(); clip('Ответ записан'); };
  const txt = T.txt; // как показывает сам тренажёр: 16/3 или 2,5
  /* Решить по шагам задачу, которая открыта. dirty — на каждом шаге ошибка, подсказки и нажатия на все числа */
  let early = 0;
  const work = (l, i, dirty) => {
    const at = `${l.id}/${l.tasks[i].task}`;
    for (let guard = 0; guard < 60; guard++) {
      const [S, B] = built(l, i), step = B.steps[S.i], g = step.go;
      if (S.done) return;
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
  return { $, $$, T, bad, fail, tick, saved, to, stage, wide, tiny, small, spill, clip, drawn, junk, taps, built, put, txt, work, early: () => early };
};

/* Разбор: все уроки, все шаги, каждое число; ширина и подсветка */
const watch = async () => {
  const { $, $$, T, bad, fail, to, stage, wide, tiny, small, spill, junk, taps, built } = (window.L = window.L || (0, eval)('(' + window.LIB + ')')());
  let numbers = 0, steps = 0, clicks = 0, links = 0;
  for (const id of ['start', 'progress', 'exam', 'notes']) { await to(id); wide(id); tiny(id); small(id); junk(id); }
  for (const l of T.lessons) {
    await to(l.id); wide(l.id); junk(l.id); small(l.id);
    for (let i = 0; i < l.tasks.length; i++) {
      await to(stage(l, 'see', i));
      for (const round of [0, 1, 2]) {
        if (round) $('.pl [data-act="new"]').click(); // «ещё один пример» стоит на последнем шаге
        const n = built(l, i, 'see')[1].steps.length;
        for (let k = 0; k < n; k++) {
          if (k) $(`.rail [data-go="${k}"]`).click();
          const at = `${l.id}/${l.tasks[i].task} шаг ${k + 1}${round ? '' : ' (числа из урока)'}`, step = built(l, i, 'see')[1].steps[k];
          steps++; wide(at); spill(at); junk(at); taps(at, step, true); if (!round) { tiny(at); small(at); }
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
        const on = $('.pl .nav a.b1');
        if (!on || on.hash !== '#' + stage(l, 'do', i)) fail(`${l.id}: с последнего шага разбора нет дороги к примерам`);
      }
    }
    if (l.tasks.length && !$('.steps a:nth-child(2) .no').textContent.includes('✓')) fail(`${l.id}: разбор просмотрен, а ступень не отмечена`);
  }
  return { bad, note: `шагов ${steps}, чисел ${numbers}, нажатий в таблицах ${clicks}, переходов ${links}` };
};

/* Решаем всё по шагам: сначала ошибка и подсказка, потом чистое решение; то же без помощи */
const solve = async () => {
  const { $, T, bad, fail, to, stage, wide, small, spill, junk, saved, built, put, txt, work, early } = (window.L = window.L || (0, eval)('(' + window.LIB + ')')());
  let done = 0;
  const count = k => saved().P.solved[k] || 0;
  for (const l of T.lessons) {
    for (let i = 0; i < l.tasks.length; i++) {
      const x = l.tasks[i], key = x.key || x.task, t = T.tasks[x.task];
      await to(stage(l, 'do', i)); wide(`${l.id} примеры`); small(`${l.id} примеры`); junk(`${l.id} примеры`);
      let was = count(key); work(l, i, true);
      const used = built(l, i)[0].hints > 0;
      if (count(key) - was !== (used || (x.lvl && built(l, i)[0].lvl < x.lvl) ? 0 : 1)) fail(`${l.id}/${key}: после решения с ошибками${used ? ' и подсказками' : ''} зачёт +${count(key) - was}`);
      const lvls = t.levels ? t.levels.length : 1;
      for (let q = 0; q < lvls; q++) {
        if (t.levels) { const s = $('.pl [data-lvl]'); s.value = q; s.dispatchEvent(new Event('change', { bubbles: true })); } else $('.pl [data-act="again"]').click();
        was = count(key); work(l, i); done++;
        if (!/без единой ошибки/.test($('.pl .done').textContent)) fail(`${l.id}/${key} ур. ${q}: чистое решение названо иначе — ${$('.pl .done').textContent.trim().slice(0, 60)}`);
        const must = q >= (x.lvl || 0) ? 1 : 0;
        if (count(key) - was !== must) fail(`${l.id}/${key} ур. ${q}: зачёт +${count(key) - was}, ждали +${must}`);
        wide(`${l.id} итог`); small(`${l.id} итог`); junk(`${l.id} итог`);
      }
      if ($('.pl [data-mode="solo"]')) {
        $('.pl [data-mode="solo"]').click();
        const B = built(l, i)[1], cells = B.final.boards.flatMap(T.cellsOf).filter(([, c]) => c.ask);
        wide(`${l.id} без помощи`); spill(`${l.id} без помощи`);
        cells.forEach(([k]) => put($(`.pl input[data-in="${k}"]`), '777')); $('[data-act="check"]').click();
        if (!$('.msg .no')) fail(`${l.id} без помощи: ошибка не замечена`);
        was = count(key);
        cells.forEach(([k, c]) => put($(`.pl input[data-in="${k}"]`), txt(c.v))); $('[data-act="check"]').click(); done++;
        if (!$('.pl .done') || count(key) !== was + 1) fail(`${l.id} без помощи: верный ответ не принят. ${$('.msg').textContent}`);
        $('[data-act="solution"]').click();
        if (built(l, i)[0].mode !== 'watch') fail(`${l.id}: разбор после решения не открылся`);
      }
      /* Дорешиваем до зачёта: число примеров у каждой задачи своё */
      for (let q = 0; q < 8 && count(key) < t.need; q++) { await to('start'); await to(stage(l, 'do', i)); const s = $('.pl [data-lvl]'); if (s && x.lvl) { s.value = x.lvl; s.dispatchEvent(new Event('change', { bubbles: true })); } else $('.pl [data-act="new"]').click(); work(l, i); done++; }
      if (count(key) < t.need) fail(`${l.id}/${key}: зачёт так и не набрался`);
    }
    if (l.tasks.length && !T.progress.isDone(l)) fail(`${l.id}: всё решено, а урок не пройден`);
  }
  await to('start');
  const say = $('#say').textContent, n = document.querySelectorAll('.stops details .cell.done').length, need = T.lessons.filter(l => l.tasks.length).length;
  if (n !== need || !say.includes(` ${n} урок`)) fail(`Приветствие считает уроки неверно: «${say}», а закрашено ${n} из ${need}`);
  await to('progress'); wide('прогресс'); junk('прогресс');
  const most = T.lessons.reduce((n, l) => n + (l.tasks.length && l.exam || 0), 0); // за теорию баллов ещё нет
  if (!$('.score').textContent.includes(`${most} из ${T.course.full}`)) fail(`Прогресс: на билете ${$('.score').textContent}, ждали ${most} из ${T.course.full}`);
  return { bad, note: `решено ${done} задач, нажатий до ответа ${early()}, на листе ${$('.score').textContent}` };
};

(async () => {
  const browser = await chromium.launch();
  const jobs = {}, inPage = new Set([watch, solve, journey, rest, turn, own.figures]);
  for (const [w, h] of [[360, 740], [400, 860], [720, 1000], [1280, 900]]) jobs['watch' + w] = [w, h, watch];
  jobs.solve360 = [360, 740, solve]; jobs.solve1280 = [1280, 900, solve];
  for (const w of [360, 390, 640, 721, 1280]) jobs['journey' + w] = [w, 800, journey];
  jobs.rest390 = [390, 844, rest]; jobs.rest1280 = [1280, 900, rest]; jobs.figs390 = [390, 844, own.figures];
  for (const w of [320, 360, 720, 1280]) jobs['turn' + w] = [w, 800, turn];
  jobs.pad390 = [390, 844, taps]; jobs.store390 = [390, 844, store];
  let failed = 0;
  const run = async (name, [width, height, fn]) => {
    const t = Date.now(), phone = width < 500;
    const c = await browser.newContext({ viewport: { width, height }, isMobile: phone, hasTouch: phone }), p = await c.newPage(), errs = [];
    c.setDefaultTimeout(8000);
    p.on('pageerror', e => errs.push(`${e.message} ${(e.stack || '').split('\n')[1] || ''}`));
    p.on('console', m => m.type() === 'error' && !/ERR_|Failed to load/.test(m.text()) && errs.push(m.text()));
    await p.goto(URL); await p.evaluate(s => { window.LIB = s; }, lib.toString());
    const res = inPage.has(fn) ? await p.evaluate(`(${fn.toString()})(${JSON.stringify(own.D)})`) : await fn(p, { ...own.D, old: own.old });
    const lines = [...new Set([...errs.map(e => 'Ошибка в консоли: ' + e), ...res.bad])];
    if (fn === rest || fn === solve) { // после перезагрузки прогресс на месте
      const before = await p.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem(window.T.course.key)).P));
      await p.reload(); await p.waitForTimeout(100);
      if (before !== await p.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem(window.T.course.key)).P))) lines.push('После перезагрузки прогресс изменился');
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
