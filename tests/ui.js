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
  const txt = v => (v.d === 1 ? String(v.n) : `${v.n}/${v.d}`).replace('-', '−');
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
  return { $, $$, T, bad, fail, tick, saved, to, stage, wide, tiny, small, spill, clip, junk, taps, built, put, txt, work, early: () => early };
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
          const at = `${l.id}/${l.tasks[i].task} шаг ${k + 1}${round ? '' : ' (вариант 6)'}`, step = built(l, i, 'see')[1].steps[k];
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
  if (!$('.score').textContent.includes('31 из 40')) fail(`Прогресс: на билете ${$('.score').textContent}, ждали 31 из 40`);
  return { bad, note: `решено ${done} задач, нажатий до ответа ${early()}, на листе ${$('.score').textContent}` };
};

/* Путь ученика: от первой кнопки до пройденного урока, потом прогресс, повторение и порядок «Мало времени» */
const journey = async () => {
  const { $, $$, T, bad, fail, tick, to, wide, tiny, small, junk, saved, work } = (window.L = window.L || (0, eval)('(' + window.LIB + ')')());
  const G = T.progress, here = () => location.hash.slice(1), clean = s => s.replace(/\s+/g, ' ').trim(), text = q => { const n = $(q); return n ? clean(n.textContent) : ''; };
  const is = (what, got, want) => { if (want instanceof RegExp ? !want.test(got) : got !== want) fail(`${what}: «${got}», ждали «${want}»`); };
  const click = async (what, q, hash) => { const n = $(q); if (!n) return fail(`${what}: на #${here()} нет ${q}`); n.click(); await tick(); await tick(); if (hash) is(what, here(), hash); };
  const look = where => { wide(where); tiny(where); small(where); junk(where); };
  const lesson = id => T.lessonById[id], step = () => text('.steps [aria-current="step"] b'), marks = () => $$('.steps .no').map(n => n.textContent).join('');

  /* Новичок: большая обложка, три пункта «как учиться», одна кнопка */
  await to('start');
  is('Новичок, пунктов «как учиться»', $$('.how li').length, 3); is('Новичок, пометка', text('.here .pen'), 'начни здесь'); is('Новичок, полоска', $('#bar').children.length, 0);
  await click('Первая кнопка', '#go a', 'base-1'); is('Ступень', step(), 'Объяснение'); is('Ступени', marks(), '123'); look('объяснение');
  await click('Из объяснения', '.end .b1', 'base-1-see'); is('Ступень', step(), 'Разбор'); is('Ступени', marks(), '✓✓3'); look('разбор');
  await click('Из разбора', '.pl .nav a.b1', 'base-1-do'); is('Ступень', step(), 'Примеры'); is('Цель', text('.goal'), 'Реши 3 примера без подсказок0 из 3');
  /* С подсказкой пример не идёт в зачёт, и об этом сказано сразу */
  $('[data-act="hint"]').click(); is('Первая подсказка', text('.msg'), /В зачёт этот пример уже не пойдёт/);
  work(lesson('base-1'), 0); is('Итог с подсказкой', text('.done .big'), 'Решено с помощью'); is('Зачёт с подсказкой', G.sum(lesson('base-1'))[0], 0); look('решено с помощью');
  for (let k = 1; k <= 3; k++) {
    $('[data-act="again"]').click(); work(lesson('base-1'), 0);
    is(`Итог ${k}`, text('.done'), k < 3 ? new RegExp(`Засчитано ${k} из 3`) : /Урок пройден!.*Разминка: 1 урок из 3/); is(`Цель ${k}`, text('.goal'), k < 3 ? new RegExp(`${k} из 3$`) : /^Урок пройден/);
  }
  is('Ступени', marks(), '✓✓✓'); look('урок пройден');
  await click('Следующий урок', '.done a.b1', 'base-2');
  /* Вернулся: короткая обложка, видно место и сколько пройдено; заглянуть вперёд можно, не потеряв места */
  for (const peek of ['', 'tr-3']) {
    if (peek) await to(peek);
    await to('start');
    is('Приветствие', text('#say'), 'С возвращением! Пройден 1 урок из 34.'); is('Место', text('.here'), 'Дроби без калькулятораты здесь'); is('Как учиться', $$('.how').length, 0);
    is('Закрашено уроков', $$('.stops details .cell.done').length, 1); is('Закрашено в полоске', $$('#bar .on').length, 1); is('Кнопка', $('#go a').hash, '#base-2');
  }
  look('главная');
  /* Бросил посреди примеров — кнопка ведёт обратно к примерам, и числа те же */
  await to('base-2-see'); await to('base-2-do'); const seed = saved().W['base-2/0'].seed; await to('start'); is('Кнопка посреди примеров', $('#go a').hash, '#base-2-do');
  await click('Продолжить', '#go a', 'base-2-do'); is('Те же числа', saved().W['base-2/0'].seed, seed);

  /* Урок с двумя задачами: из первой сразу во вторую */
  await to('inv-4-do-1'); is('Вкладок', $$('.tabs a').length, 2);
  for (let k = 0; k < 3; k++) { if (k) $('[data-act="again"]').click(); work(lesson('inv-4'), 0); }
  is('Первая задача зачтена', text('.done'), /В уроке осталась ещё одна/); await click('Вторая задача', '.done a.b1', 'inv-4-see-2'); look('вторая задача');

  /* Остальное засчитываем сразу и решаем задание целиком: баллы, билет, полоски */
  const give = ids => { ids.forEach(id => { const l = lesson(id); if (l.tasks.length) l.tasks.forEach(x => { G.P.solved[G.keyOf(x)] = G.need(x); }); else G.pass(id); }); G.save(); };
  give(['base-2', 'base-3', 'gauss-1', 'gauss-2', 'gauss-3', 'gauss-4']);
  await to('gauss-5-do'); work(lesson('gauss-5'), 0); is('Задание целиком', text('.done'), /Плюс 6 баллов!.*Теперь у тебя 6 из 40/);
  await to('progress'); look('прогресс');
  is('Полоски', text('.bars'), /^Уроки8 из 34 ?Баллы6 из 40$/); is('Билет', text('.score'), '6 из 40'); is('Отметок на билете', $$('.sheet .item .pen').length, 1); is('Клеток с баллами', $$('.bars > div:last-child .on').length, 6);
  is('Сегодня', $('.day.now').querySelector('[aria-hidden]').textContent, String(G.P.days[G.day(new Date())])); is('Повторить нечего', $$('.again li').length, 0);
  /* Понадобилась подсказка в пройденном уроке — он просится на повторение; решился чисто — уходит */
  await to('gauss-5-do'); $('[data-act="again"]').click(); $('[data-act="hint"]').click(); work(lesson('gauss-5'), 0);
  await to('progress'); is('Что повторить', text('.again'), 'Задание 2 целикомв последний раз понадобилась подсказка'); look('повторение');
  await click('Повторяем', '.again a', 'gauss-5-do'); $('[data-act="again"]').click(); work(lesson('gauss-5'), 0); await to('progress'); is('После повторения', $$('.again li').length, 0);

  /* Мало времени: темы переставлены, «дальше» ведёт к самой выгодной нетронутой */
  const order = () => $$('.stops h3').map(n => n.textContent).join(', ');
  await to('start'); const usual = order(); is('Дальше по порядку', G.nextOf(lesson('gauss-5')).id, 'gauss-6');
  await click('Мало времени', '[data-fast="1"]'); is('Порядок тем', order(), 'Разминка, Транспортная задача, Метод Гаусса, Обратная матрица, Симплекс-метод, Пробный экзамен'); look('мало времени');
  is('Дальше, когда мало времени', G.nextOf(lesson('gauss-5')).id, 'tr-1'); is('Запомнилось', saved().P.fast.on, 1);
  give(T.lessons.filter(l => !l.extra).map(l => l.id)); await to('progress'); await to('start'); is('Главное пройдено', text('#go'), 'Пробный экзамен'); is('Баллы', text('#say'), /40 баллов из 40/);
  await click('По порядку', '[data-fast="0"]'); is('Порядок тем', order(), usual); is('Дополнительные уроки', text('#go'), /^Продолжить: /);
  give(T.lessons.map(l => l.id)); await to('progress'); await to('start'); is('Всё пройдено', text('#say'), 'Пройдены все 34 урока. Осталось проверить себя!'); is('Выбор порядка не нужен', $$('[data-fast]').length, 0); look('всё пройдено');
  return { bad, note: 'путь новичка, прогресс, повторение, порядок тем' };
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
  await to('lp-2-see');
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
  const grew = ['', 'В прошлый раз было столько же.', 'В прошлый раз было 40.'];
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
    if (round !== 1 && $('[data-was]').textContent !== grew[round]) fail(`Экзамен ${round + 1}, сравнение с прошлым: «${$('[data-was]').textContent}»`);
    $$('[data-tick]').forEach(c => c.click());
    if (parseInt($('.result .pen').textContent, 10) !== want + 9) fail(`Экзамен с теорией: ${$('.result .pen').textContent}`);
    if (round === 1 && $('[data-was]').textContent !== grew[1]) fail(`Экзамен 2, сравнение с прошлым: «${$('[data-was]').textContent}»`);
    for (const q of T.exam.parts) { $(`[data-show="${q.id}"]`).click(); if (!$('[data-walk] h4')) fail(`Экзамен: разбор ${q.id} не открылся`); wide(`экзамен, разбор ${q.id}`); }
  }
  /* Все попытки видны на странице прогресса, новые сверху; пустые номера ошибкой не считаются */
  await to('progress'); wide('история экзаменов'); junk('история экзаменов');
  const log = $$('.exams li').map(n => [n.querySelector('b').textContent, n.querySelector('small').textContent].join(', ')).join(' | ');
  if (log !== '13 из 40, верно: 4.1, теория 9 из 9 | 40 из 40, верно: 2, 3.1, 3.2, 4.1, 4.2, теория 9 из 9 | 40 из 40, верно: 2, 3.1, 3.2, 4.1, 4.2, теория 9 из 9') fail(`История экзаменов: ${log}`);
  if ($$('.again li').length) fail('Пустые номера экзамена попали в «Что повторить»');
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
  const go = async (id, i, solo) => {
    await p.evaluate(([l, k]) => { const L = window.L = window.L || (0, eval)('(' + window.LIB + ')')(); location.hash = '#' + L.stage(window.T.lessonById[l], 'do', k); }, [id, i]);
    await p.waitForFunction(l => document.querySelector('.pl') && window.T.progress.W[l], `${id}/${i}`);
    if (solo) await p.locator('.pl [data-mode="solo"]').tap();
    if (await p.locator('.pad').isVisible()) fail(`${id}: клавиатура открылась сама`);
    await p.locator('.pl input[data-in]').first().tap();
    if (!await p.locator('.pad').isVisible()) return fail(`${id}: клавиатура не появилась`);
    await type('−12/7'); if (await value() !== '−12/7') fail(`${id}: набрано «${await value()}» вместо −12/7`);
    for (let k = 0; k < 5; k++) await key('⌫');
    if (await value() !== '') fail(`${id}: стирание не работает, осталось «${await value()}»`);
    const list = await answers(id, i, solo);
    for (let k = 0; k < list.length; k++) { await seen(`${id}, поле ${k + 1}`); await type(list[k]); cells++; if (k < list.length - 1) await key('→'); }
    await key('✓');
    if (!/Верно!|без единой ошибки/.test(await p.locator('.pl').innerText())) fail(`${id}: верный ответ не принят: ${await p.locator('.msg').innerText()}`);
    if (await p.locator('.pad').isVisible()) fail(`${id}: клавиатура осталась после ответа`);
  };
  await go('gauss-2', 0, false); await go('inv-4', 1, true); await go('gauss-5', 0, true); await go('tr-6', 0, true); await go('lp-7', 0, true);
  /* Кнопка под открытой клавиатурой срабатывает с первого касания */
  await p.evaluate(() => { location.hash = '#exam'; }); await p.waitForSelector('[data-exam] input'); await p.locator('[data-exam] input').first().tap(); await type('5');
  await p.locator('[data-act="send"]').tap(); await p.waitForTimeout(200);
  if (!/Пустые номера/.test(await p.locator('[data-exam]').innerText())) fail('Экзамен: «Сдать работу» не сработала с первого касания');
  return { bad, note: `клавиатура, заполнено полей ${cells}` };
};

/* Сохранение: старая запись, испорченная запись, две копии и личное хранилище страницы */
const store = async p => {
  const bad = [], is = (what, got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) bad.push(`${what}: ${JSON.stringify(got)}, ждали ${JSON.stringify(want)}`); };
  const open = async (text, hash = '', init) => {
    const q = await p.context().newPage(); q.on('pageerror', e => bad.push(`Ошибка в консоли: ${e.message}`));
    if (init) await q.addInitScript(init.fn, init.arg);
    await q.addInitScript(s => { if (!sessionStorage.getItem('set')) { sessionStorage.setItem('set', '1'); localStorage.setItem('variant6', s); } }, text);
    await q.goto(URL + hash); await q.waitForTimeout(100); return q;
  };
  const say = async q => (await q.locator('#say').innerText()).replace(/\s+/g, ' '), done = q => q.locator('.stops details .cell.done').count(), P = q => q.evaluate(() => JSON.parse(localStorage.getItem('variant6')).P);
  /* Запись прошлой версии: счётчики, лучший результат и место. Режим «разбор» раньше жил в той же ячейке, что и решение */
  const old = { P: { solved: { neg: 3, frac: 5, rowop: 3, addr: 1 }, best: 13, exams: 1, last: 'inv-1', at: 5 }, W: { 'inv-1/0': { mode: 'watch', fixed: true, seed: 7, lvl: 0, i: 1, far: 1, vals: {}, ok: [], bad: [], picked: [], hint: {} } } };
  let q = await open(JSON.stringify(old));
  is('Старая запись, приветствие', await say(q), 'С возвращением! Пройдено 3 урока из 34.'); is('Старая запись, закрашено', await done(q), 3);
  is('Старая запись, экзамен', await q.locator('.last .sub').innerText(), 'Лучший результат: 13 из 40'); is('Старая запись, место', await q.locator('.here').getAttribute('href'), '#inv-1-do');
  await q.locator('#go a').click(); await q.waitForSelector('.pl input, .pl [data-opt], .pl td[role=button]'); is('Старая запись, решение', await q.evaluate(() => window.T.progress.W['inv-1/0'].mode), 'do'); await q.close();
  /* Испорченная запись не мешает начать */
  for (const text of ['{"P":{"solved":{"__proto__":5,"neg":"x","frac":-2},"days":null,"log":{"frac":null},"tries":7,"last":"нет такого"},"W":null}', '{"P":null}', 'не запись', '[]']) { q = await open(text); is(`Испорченная запись ${text.slice(0, 20)}`, [await say(q), await done(q)], ['Привет! Разберём вариант 6 до последнего числа.', 0]); await q.close(); }
  /* Две копии с разных устройств: счётчики берут больший, у записей побеждает свежая, порядок склейки не важен */
  const a = { solved: { neg: 3, frac: 1 }, seen: { neg: 1 }, days: { '2026-01-01': 4, '2026-01-02': 1 }, log: { neg: { t: 10, e: 0, h: 1 } }, tries: { 100: { t: 100, s: 5, th: 0, ok: '' } }, fast: { t: 5, on: 1 }, best: 5, exams: 1, last: 'base-2', at: 20 };
  const b = { solved: { frac: 5, rowop: 2 }, seen: { frac: 1 }, days: { '2026-01-02': 6 }, log: { neg: { t: 11, e: 0, h: 0 } }, tries: { 100: { t: 120, s: 9, th: 4, ok: '' }, 200: { t: 200, s: 13, th: 9, ok: 'tr1' } }, fast: { t: 9, on: 0 }, best: 13, exams: 2, last: 'base-3', at: 30 };
  const want = { solved: { neg: 3, frac: 5, rowop: 2 }, seen: { neg: 1, frac: 1 }, days: { '2026-01-01': 4, '2026-01-02': 6 }, log: { neg: { t: 11, e: 0, h: 0 } }, tries: { 100: { t: 120, s: 9, th: 4, ok: '' }, 200: { t: 200, s: 13, th: 9, ok: 'tr1' } }, fast: { t: 9, on: 0 }, best: 13, exams: 2, last: 'base-3', at: 30 };
  const sort = o => (o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).sort(([x], [y]) => (x < y ? -1 : 1)).map(([k, v]) => [k, sort(v)])) : o);
  for (const [n, x, y] of [['Склейка', a, b], ['Склейка наоборот', b, a]]) is(n, sort(await p.evaluate(([u, v]) => { window.T.progress.open({ P: u }, { P: v }); return window.T.progress.P; }, [x, y])), sort(want));
  /* Две вкладки: ни одна не затирает другую, и открытая главная обновляется сама */
  q = await open('{}'); const two = await p.context().newPage(); await two.goto(URL); await two.waitForTimeout(100);
  const pass = (tab, id) => tab.evaluate(x => { const G = window.T.progress; G.at(window.T.lessonById[x]); G.pass(x); G.save(); }, id);
  await pass(q, 'inv-8'); await two.waitForTimeout(150); is('Две вкладки, вторая узнала о первой', await say(two), 'С возвращением! Пройден 1 урок из 34.');
  await two.evaluate(() => { window.T.progress.P.solved = {}; }); await pass(two, 'inv-9');
  is('Две вкладки, записано', (await P(q)).solved, { 'inv-9': 1, 'inv-8': 1 }); await two.close(); await q.close();
  /* Личное хранилище: копия с другого устройства появляется на странице, общая отправляется обратно */
  const fake = { arg: b, fn: other => {
    window.SENT = [];
    window.claude = { use: async n => (n === 'user' ? { id: async () => 'u1' } : { doc: where => ({ onSnapshot(cb) { setTimeout(() => cb({ exists: true, data: () => other, metadata: { fromCache: false } }), 0); }, set: async v => { window.SENT.push([where, v]); } }) }) };
  } };
  q = await open(JSON.stringify({ P: a, W: {} }), '', fake); await q.waitForFunction(() => window.SENT.length > 0);
  const sent = await q.evaluate(() => window.SENT[0]);
  is('Хранилище, куда', sent[0], 'data/users/u1/progress'); is('Хранилище, что', sort(sent[1]), sort(want)); is('Хранилище, в браузере', sort(await P(q)), sort(want));
  is('Хранилище, приветствие', await say(q), 'С возвращением! Пройдено 2 урока из 34.'); is('Хранилище, подпись', await q.locator('#saved').innerText(), 'Прогресс сохраняется в твоём аккаунте Claude, его видишь только ты.');
  is('Хранилище, порядок тем', await q.locator('[data-fast="0"]').getAttribute('aria-pressed'), 'true'); await q.close();
  return { bad, note: 'старая запись, испорченная, две копии, две вкладки, личное хранилище' };
};

(async () => {
  const browser = await chromium.launch();
  const jobs = {}, inPage = new Set([watch, solve, journey, rest]);
  for (const [w, h] of [[360, 740], [400, 860], [720, 1000], [1280, 900]]) jobs['watch' + w] = [w, h, watch];
  jobs.solve360 = [360, 740, solve]; jobs.solve1280 = [1280, 900, solve];
  for (const w of [360, 390, 640, 721, 1280]) jobs['journey' + w] = [w, 800, journey];
  jobs.rest390 = [390, 844, rest]; jobs.rest1280 = [1280, 900, rest]; jobs.pad390 = [390, 844, taps]; jobs.store390 = [390, 844, store];
  let failed = 0;
  const run = async (name, [width, height, fn]) => {
    const t = Date.now(), phone = width < 500;
    const c = await browser.newContext({ viewport: { width, height }, isMobile: phone, hasTouch: phone }), p = await c.newPage(), errs = [];
    c.setDefaultTimeout(8000);
    p.on('pageerror', e => errs.push(`${e.message} ${(e.stack || '').split('\n')[1] || ''}`));
    p.on('console', m => m.type() === 'error' && !/ERR_|Failed to load/.test(m.text()) && errs.push(m.text()));
    await p.goto(URL); await p.evaluate(s => { window.LIB = s; }, lib.toString());
    const res = inPage.has(fn) ? await p.evaluate(`(${fn.toString()})()`) : await fn(p);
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
