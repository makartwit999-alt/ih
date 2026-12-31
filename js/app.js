/* Страницы и переходы: путь по темам, урок из трёх ступеней, прогресс, экзамен, шпаргалка */
(T => {
  'use strict';
  const { tx, plural } = T, G = T.progress, page = document.getElementById('page'), put = (id, html) => { document.getElementById(id).innerHTML = html; };
  const name = l => tx(l.title), brief = l => tx(l.short || l.title), ofTopic = t => t.lessons.map(l => T.lessonById[l.id]);
  const balls = n => plural(n, `${n} балл`, `${n} балла`, `${n} баллов`), lessons = n => plural(n, `${n} урок`, `${n} урока`, `${n} уроков`);
  const FULL = 40;

  /* Полоска из клеток: одна клетка — один урок, один пример или один балл */
  const strip = groups => `<span class="strip" aria-hidden="true">${groups.map(g => `<span style="flex-grow:${g.length}">${g.map(c => `<i class="${c}"></i>`).join('')}</span>`).join('')}</span>`;
  const boxes = (c, n) => strip([Array.from({ length: n }, (_, i) => (i < c ? 'on' : ''))]);
  const lessonStrip = () => { const cur = G.here(); return strip(G.topics().map(t => ofTopic(t).map(l => (G.isDone(l) ? 'on' : l === cur ? 'now' : '')))); };
  const goOn = () => { const cur = G.here(); return !cur ? '<a class="b1" href="#exam">Пробный экзамен</a>' : `<a class="b1" href="${G.place(cur)}">${G.begun() ? `Продолжить: ${brief(cur)}` : 'Начать с нуля'}</a>`; };

  /* ---------- Главная: приветствие и один путь сверху вниз ---------- */
  const opened = new Set(); // раскрытые темы
  function hello() {
    const n = T.lessons.length, done = G.passed(), sum = G.total();
    put('say', !G.begun() ? 'Привет! Разберём вариант&nbsp;6 до последнего числа.'
      : !done ? 'С возвращением! Продолжим с того же места.'
      : done < n ? `С возвращением! ${plural(done, 'Пройден', 'Пройдено', 'Пройдено')} ${lessons(done)} из&nbsp;${n}${sum ? `, это уже ${balls(sum)} из&nbsp;${FULL}` : ''}.`
      : `${plural(n, 'Пройден', 'Пройдены', 'Пройдены')} все ${lessons(n)}. Осталось проверить себя!`);
    put('bar', G.begun() ? lessonStrip() : '');
    put('go', goOn());
  }
  const how = () => `<section class="wrap how"><h2>Как здесь учиться</h2><ol>${[
    ['Объяснение', 'Простыми словами, что это и зачем.'],
    ['Разбор', 'Твой вариант по шагам. Нажми на любое число, и увидишь, откуда оно.'],
    ['Примеры', 'Решаешь, а тренажёр проверяет каждый шаг. Получилось без подсказок — урок пройден.'],
  ].map(([t, x], i) => `<li><span class="cell">${i + 1}</span><div><h3>${t}</h3><p>${x}</p></div></li>`).join('')}</ol></section>`;
  function home() {
    hello();
    const cur = G.here(), fast = G.fast(), P = G.P;
    const row = l => {
      const [c, n] = G.sum(l), done = G.isDone(l), here = l === cur;
      const small = done ? '' : c ? `решено ${c} из ${n}` : P.seen[l.id] ? 'начато' : l.extra ? 'дополнительно' : '';
      return `<li><a href="${G.place(l)}"${here ? ' class="here"' : ''}><span class="cell${done ? ' done' : here ? ' now' : ''}">${done ? '✓' : ''}</span><span>${name(l)}${done ? '<span class="vh"> — пройдено</span>' : ''}${small ? `<small>${small}</small>` : ''}</span>${here ? `<span class="pen">${G.begun() ? 'ты здесь' : 'начни здесь'}</span>` : ''}</a></li>`;
    };
    const topic = t => {
      const list = ofTopic(t), c = list.filter(G.isDone).length, done = c === list.length, now = cur && cur.topic === t;
      return `<li class="${done ? 'past' : now ? 'cur' : ''}"><span class="cell${done ? ' done' : now ? ' now' : ''}" aria-hidden="true">${done ? '✓' : ''}</span>
        <details id="${t.id}"${opened.has(t.id) ? ' open' : ''}><summary><span><h3>${t.title}</h3><span class="sub">${t.sub}${t.points ? ` · ${balls(t.points)}` : ''}</span></span><span class="q">${c} из ${list.length}</span></summary><ol>${list.map(row).join('')}</ol></details></li>`;
    };
    page.innerHTML = `${G.begun() ? '' : how()}
      <section class="wrap road"><div class="road-h"><h2>Путь к экзамену</h2>
          <p class="lede">${G.passed() === T.lessons.length ? 'Всё закрашено. Любой урок можно открыть и порешать ещё.' : fast ? 'Сначала темы, где баллы даются быстрее. Транспортная задача и метод Гаусса — это уже 19 из 40.' : 'Иди сверху вниз. Квадратик закрасится, когда урок пройден.'}</p>
          ${G.passed() === T.lessons.length ? '' : `<div class="seg" role="group" aria-label="В каком порядке учиться">${['По порядку', 'Мало времени'].map((t, i) => `<button type="button" data-fast="${i}" aria-pressed="${!!i === fast}">${t}</button>`).join('')}</div>`}</div>
        <ol class="stops">${G.topics().map(topic).join('')}
          <li class="${!cur ? 'cur' : ''}"><span class="cell${!cur ? ' now' : ''}" aria-hidden="true"></span><a class="last" href="#exam"><span><h3>Пробный экзамен</h3><span class="sub">${P.exams ? `Лучший результат: ${P.best} из ${FULL}` : 'Такой же вариант с другими числами'}</span></span></a></li></ol>
      </section>`;
  }

  /* ---------- Урок ---------- */
  /* Заголовок и всё, что под ним, собираем в раздел: на широком экране заголовок встаёт на поля */
  const sections = html => {
    const parts = html.split('<h2>');
    return `<div class="open">${parts[0]}</div>` + parts.slice(1).map(x => { const i = x.indexOf('</h2>'); return `<section><h2>${x.slice(0, i)}</h2><div>${x.slice(i + 5)}</div></section>`; }).join('');
  };
  let live = null;
  /* at — ступень: '' объяснение, 'see' разбор, 'do' примеры; k — какая по счёту задача урока */
  function lesson(l, at, k) {
    const t = l.topic, list = ofTopic(t), many = l.tasks.length > 1, read = id => !!G.P.seen[id];
    const left = l.tasks.findIndex(x => G.count(x) < G.need(x)), i = l.tasks[k - 1] ? k - 1 : Math.max(0, left), x = l.tasks[i];
    const link = (to, j = i) => `#${l.id}${to && '-' + to}${to && many ? `-${j + 1}` : ''}`;
    const next = () => { const nx = G.nextOf(l); return nx ? { id: nx.id, title: T.plain(brief(nx)) } : { id: 'exam', title: 'Пробный экзамен' }; }; // уходит в сохранение, поэтому без лишнего
    if (at) { G.see(l.id); G.at(l); } else G.visit(l);
    page.innerHTML = `
      <header class="lead"><div class="wrap"><p class="crumb"><a href="#${t.id}">${t.title}</a><span>урок ${list.indexOf(l) + 1} из ${list.length}</span></p><h1 tabindex="-1">${name(l)}</h1>${x ? '<nav class="steps" aria-label="Ступени урока" data-steps></nav>' : ''}</div></header>
      <div class="wrap lesson">${!at ? `<article class="prose">${sections(l.body())}</article>${l.kind === 'quiz' ? '<section class="train"><div class="pl qz" data-quiz></div></section>' : ''}`
        : `<section class="train"><div class="goal" data-goal></div>${many ? '<div class="tabs" role="group" aria-label="Какая задача" data-tabs></div>' : ''}<div class="pl" data-pl></div></section>`}
        <nav class="end" data-end></nav></div>`;

    /* Всё, что меняется от решения: ступени, цель, вкладки и выход из урока */
    const paint = () => {
      const [c, n] = G.sum(l), done = G.isDone(l), nx = next(), $ = q => page.querySelector(q);
      if (x) {
        const st = [['', 'Объяснение', read(l.id)], ['see', 'Разбор', l.tasks.every(q => read(G.keyOf(q)))], ['do', 'Примеры', done]];
        $('[data-steps]').innerHTML = st.map(([id, title, ok], j) => `<a href="${link(id)}"${id === at ? ' aria-current="step"' : ''}><span class="no">${ok ? '✓' : j + 1}</span><b>${title}</b>${id === 'do' && !ok && n > 1 ? boxes(c, n) : ''}</a>`).join('');
      }
      if (at) {
        const cx = G.count(x), nd = G.need(x);
        $('[data-goal]').innerHTML = at === 'see' ? '<h2>Смотри, как это решается</h2><p>Нажми на любое число, и увидишь, откуда оно взялось.</p>'
          : cx >= nd ? `<h2>${done ? 'Урок пройден' : 'Эта задача зачтена'}</h2><p>Можно решать ещё, числа не кончатся.</p>`
          : `<h2>Реши ${nd > 1 ? `${nd} ${plural(nd, 'пример', 'примера', 'примеров')}` : 'задачу'} без подсказок</h2>${nd > 1 ? `<p class="tally">${boxes(cx, nd)}<span>${cx} из ${nd}</span></p>` : many ? '' : '<p>Получится — и урок пройден.</p>'}`;
        if (many) $('[data-tabs]').innerHTML = l.tasks.map((q, j) => `<a href="${link(at, j)}"${j === i ? ' aria-current="true"' : ''}>${T.tasks[q.task].name}<small>${G.count(q) >= G.need(q) ? '✓' : `${G.count(q)} из ${G.need(q)}`}</small></a>`).join('');
      }
      const go = `<a class="${done ? 'b2' : 'b3'}" href="#${nx.id}">${done ? `Дальше: ${T.esc(nx.title)}` : 'Пропустить урок'}</a>`;
      $('[data-end]').innerHTML = `${l.kind === 'answer' ? `<a class="b1" href="#${nx.id}" data-read>Дальше: ${T.esc(nx.title)}</a>` : !x ? go : !at ? `<a class="b1" href="${link('see')}">Дальше: разбор</a>` : at === 'see' ? (read(G.keyOf(x)) ? '' : `<a class="b3" href="${link('do')}">Сразу к примерам</a>`) : go}<a class="b3" href="#${t.id}">Все уроки</a>`;
    };
    paint();
    page.querySelectorAll('[data-figure]').forEach(f => T.figures[f.dataset.figure](f, { p: T.variant6.lp, slider: true, pt: [1, 2], move: true }));
    T.drawPaths(page);
    T.theory.bindAnswer(page);
    if (l.kind === 'answer') page.querySelector('[data-read]').addEventListener('click', () => { G.pass(l.id); });
    const qz = page.querySelector('[data-quiz]');
    if (qz) T.theory.quiz(qz, { onDone: ok => { G.at(l); if (ok) { G.pass(l.id); G.pass('inv-8'); } paint(); G.save(); return ok ? { next: next() } : null; } });

    if (at) {
      const key = `${l.id}/${i}${at === 'see' ? '/see' : ''}`, W = G.W;
      live = T.trainer(page.querySelector('[data-pl]'), { task: x.task, fixed: x.fixed, demo: x.demo, from: x.from, lvl: x.lvl, stage: at, go: link('do'), state: W[key], save: s => { W[key] = s; G.save(); },
        onSeen() { if (!read(G.keyOf(x))) { G.see(G.keyOf(x)); paint(); } },
        onSolve(info) {
          const was = G.isDone(l), low = x.lvl && info.lvl < x.lvl, counts = info.clean && !info.fixed && !low;
          G.at(l); G.solve(x, info, counts); paint();
          if (info.fixed) return { text: `Это были числа из ${x.demo ? 'объяснения' : 'твоего варианта'}. Теперь реши такую же с новыми числами, она пойдёт в зачёт.` };
          if (!info.clean) return {};
          if (low) return { text: `В зачёт идёт уровень «${T.tasks[x.task].levels[x.lvl]}». Он выбирается внизу, под задачей.` };
          const c = G.count(x), n = G.need(x), rest = l.tasks.findIndex(q => G.count(q) < G.need(q));
          if (c < n) return { text: `Засчитано ${c} из ${n}.` };
          if (rest >= 0) return { text: 'Эта задача зачтена. В уроке осталась ещё одна.', next: { id: link(read(G.keyOf(l.tasks[rest])) ? 'do' : 'see', rest).slice(1), title: T.plain(T.tasks[l.tasks[rest].task].name) } };
          if (was) return { text: 'Урок уже пройден, это сверх плана.', next: next() };
          const d = list.filter(G.isDone).length, all = d === list.length;
          return { big: l.exam ? `Плюс ${balls(l.exam)}!` : all ? 'Тема пройдена!' : 'Урок пройден!', next: next(),
            text: `${l.exam ? `Теперь у тебя ${G.total()} из ${FULL}. ` : ''}${t.title}: ${all ? 'все уроки пройдены' : `${lessons(d)} из ${list.length}`}.` };
        } });
      W[key] = live.state(); // чтобы после перезагрузки остались те же числа
    }
    G.save();
  }

  /* ---------- Прогресс ---------- */
  const JOBS = [['1', 9, 'inv-1', 'inv-9'], ['2', 6, 'gauss-1', 'gauss-5'], ['3.1', 6, 'lp-1', 'lp-7'], ['3.2', 6, 'lp-1', 'lp-9'], ['4.1', 4, 'tr-1', 'tr-2'], ['4.2', 9, 'tr-1', 'tr-6']]; // номер, баллы, первый и последний урок
  const penRing = '<svg viewBox="0 0 120 74" aria-hidden="true"><path d="M61 6C28 5 5 19 6 39c1 19 26 30 57 29 30-1 52-14 51-34C113 15 88 3 52 9"/></svg>';
  const MONTH = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'], date = d => `${d.getDate()} ${MONTH[d.getMonth()]}`;
  /* Билет с красными отметками: что уже решается, а до чего сколько уроков осталось */
  function ticket() {
    const V = T.variant6, sum = G.total();
    const job = Object.fromEntries(JOBS.map(([n, pts, a, b]) => {
      const last = T.lessonById[b], rest = T.lessons.slice(T.lessonById[a].i, last.i + 1).filter(l => !G.isDone(l)), ok = G.isDone(last);
      return [n, [G.place(ok ? last : rest[0]), ok ? `<span class="pen" role="img" aria-label="Засчитано ${balls(pts)}">+${pts}</span>` : `<small>${rest.length === 1 ? 'остался' : 'осталось'} ${lessons(rest.length)}</small>`, ok]];
    }));
    const item = (n, text, extra = '') => `<a class="item" href="${job[n][0]}"><p><b>${n}.</b> ${text}${job[n][2] ? ` ${job[n][1]}` : ''}</p>${extra}${job[n][2] ? '' : job[n][1]}</a>`, head = (n, text, bd) => `<div class="item"><p><b>${n}.</b> ${text}</p>${bd}</div>`;
    return `<article class="sheet"><p class="pen score">${penRing}<span>${sum}<small> из ${FULL}</small></span></p><h2>Вариант 6</h2>
      ${item('1', '(9 баллов) Обратная матрица. Условия обратимости матрицы.')}
      ${item('2', '(6 баллов) Решить методом Гаусса (или Гаусса–Жордана).', T.show([T.system('h1', V.gauss.A, V.gauss.b)]))}
      <div class="q3">${head('3', 'Задача линейного программирования имеет следующий вид', T.show([T.lp.given(V.lp, 'h2')]))}
        ${item('3.1', '(6 баллов) Найти опорное решение методом искусственного базиса.')}${item('3.2', '(6 баллов) Решить задачу симплекс-методом.')}</div>
      <div class="q3">${head('4', 'Транспортная задача задана следующей таблицей', T.show([T.tr.given(V.tr)]))}
        ${item('4.1', '(4 балла) Составить план перевозок методом минимальной стоимости.')}${item('4.2', '(9 баллов) Решить задачу методом потенциалов.')}</div></article>`;
  }
  /* Четыре последние недели: сколько задач решено в каждый день */
  function calendar() {
    const now = new Date(), wd = (now.getDay() + 6) % 7, P = G.P;
    const cell = q => {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - wd - 21 + q, 12), n = P.days[G.day(d)] || 0, k = q - 21 - wd;
      return k > 0 ? '<td></td>' : `<td class="day${n ? ' on' : ''}${k ? '' : ' now'}"><span aria-hidden="true">${n || ''}</span><span class="vh">${date(d)}: ${n || 'ничего'}</span></td>`;
    };
    return `<table class="days"><thead><tr>${['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'].map(d => `<th scope="col">${d}</th>`).join('')}</tr></thead><tbody>${[0, 1, 2, 3].map(w => `<tr>${[0, 1, 2, 3, 4, 5, 6].map(i => cell(w * 7 + i)).join('')}</tr>`).join('')}</tbody></table>`;
  }
  function progress() {
    const P = G.P, n = T.lessons.length, done = G.passed(), sum = G.total(), again = G.repeat().slice(0, 6), tries = G.tries().slice(0, 6), ex = G.examples();
    const why = r => (r.x ? 'не вышло на пробном экзамене' : r.h ? 'в последний раз понадобилась подсказка' : `в последний раз ошибок: ${r.e}`);
    const nums = Object.fromEntries(T.exam.parts.map(q => [q.task, q.n]));
    page.innerHTML = `
      <header class="lead"><div class="wrap"><h1 tabindex="-1">Прогресс</h1>
        <dl class="bars"><div><dt>Уроки</dt><dd>${done} из ${n}</dd><dd>${lessonStrip()}</dd></div><div><dt>Баллы</dt><dd>${sum} из ${FULL}</dd><dd>${strip(JOBS.map(([, pts, , b]) => Array(pts).fill(G.isDone(T.lessonById[b]) ? 'on' : '')))}</dd></div></dl>
        <div class="nav">${goOn()}</div></div></header>
      <section class="wrap tasks"><div><h2>Что ты уже решишь на&nbsp;экзамене</h2><p class="lede">Красная отметка появляется, когда такое же задание решено без подсказок. Нажми на номер, чтобы продолжить с него.</p></div>${ticket()}</section>
      <div class="wrap track">
        <section><h2>Что повторить</h2>${again.length ? `<ul class="again">${again.map(q => `<li><a href="#${q.l.id}-do${q.l.tasks.length > 1 ? `-${q.i + 1}` : ''}">${name(q.l)}</a><small>${why(q.r)}</small></li>`).join('')}</ul>` : '<p class="lede">Пока нечего. Сюда попадёт пройденный урок, если в нём снова понадобится подсказка или не выйдет задание на пробном экзамене.</p>'}</section>
        <section><h2>Пробные экзамены</h2>${tries.length ? `<ol class="exams">${tries.map(r => { const ok = String(r.ok || '').split(' ').filter(k => nums[k]).map(k => nums[k]); return `<li><span>${date(new Date(r.id))}</span><b>${r.s} из ${FULL}</b>${strip([Array.from({ length: FULL }, (_, i) => (i < r.s ? 'on' : ''))])}<small>${ok.length ? `верно: ${ok.join(', ')}` : 'задачи пока не сошлись'}${r.th ? `, теория ${r.th} из 9` : ''}</small></li>`; }).join('')}</ol>` : `<p class="lede">${P.exams ? `Лучший результат: ${P.best} из ${FULL}. Следующие попытки появятся здесь.` : 'Ещё не было. Здесь будет видно, как растёт результат от попытки к попытке.'}</p>`}<a class="b2" href="#exam">${P.exams ? 'Новый вариант' : 'Попробовать'}</a></section>
        <section><h2>Дни занятий</h2>${calendar()}<p class="lede">Число — сколько задач решено за день.${ex ? ` Всего без подсказок: ${ex}.` : ''}</p></section>
      </div>`;
  }

  /* ---------- Маршруты: #start, #gauss (тема), #gauss-3 (урок), #gauss-3-do, #inv-4-see-2 (вторая задача урока), #progress, #exam, #notes ---------- */
  const where = () => {
    const id = location.hash.slice(1) || 'start', m = /^([a-z]+-\d+)(?:-(see|do)(?:-(\d))?)?$/.exec(id), l = m && T.lessonById[m[1]];
    return { id, l, at: (l && l.tasks.length && m[2]) || '', k: l ? +m[3] || 0 : 0, page: l ? 'lesson' : ['progress', 'exam', 'notes'].includes(id) ? id : 'start' };
  };
  const foot = () => {
    const s = G.where();
    document.getElementById('saved').textContent = s === 'cloud' ? 'Прогресс сохраняется в твоём аккаунте Claude, его видишь только ты.'
      : s === 'browser' ? 'Прогресс сохраняется в этом браузере.' : 'Браузер не даёт сохранять прогресс: после закрытия страницы он пропадёт.';
  };
  function show(first) {
    const w = where(), { id, l } = w, W = G.W;
    if (live) { live.stop(); live = null; }
    T.pad.hide();
    /* В памяти держим только последние задачи, чтобы запись не разрасталась */
    const keys = Object.keys(W).filter(k => k.includes('/'));
    if (keys.length > 8) keys.filter(k => !l || !k.startsWith(l.id + '/')).slice(0, keys.length - 8).forEach(k => delete W[k]);
    document.body.dataset.page = w.page;
    document.body.toggleAttribute('data-back', G.begun()); // вернувшемуся — короткое приветствие, чтобы путь был виден сразу
    document.querySelectorAll('.top nav a').forEach(a => { const on = a.hash === '#' + (l ? 'start' : w.page); if (on) a.setAttribute('aria-current', l ? 'true' : 'page'); else a.removeAttribute('aria-current'); });
    const head = (t, text) => `<header class="lead"><div class="wrap"><h1 tabindex="-1">${t}</h1><p>${text}</p></div></header>`;
    if (!first) document.querySelector('.hello').classList.remove('new'); // печать ставится один раз
    if (l) lesson(l, w.at, w.k);
    else if (id === 'progress') progress();
    else if (id === 'exam') {
      page.innerHTML = head('Пробный экзамен', `Те же задания, другие числа. Реши на бумаге, впиши ответы и сдай работу целиком.${G.P.exams ? ` Твой лучший результат: ${G.P.best} из ${FULL}.` : ''}`) + '<div class="wrap exam" data-exam></div>';
      T.exam(page.querySelector('[data-exam]'), { state: W.exam, save: s => { W.exam = s; G.save(); }, onDone: r => { G.exam(r); G.save(); }, before: at => { const r = G.tries().find(q => q.id < at); return r ? r.s : null; } });
    } else if (id === 'notes') page.innerHTML = head('Шпаргалка', 'Порядок действий по каждому заданию. Чтобы проверить себя, закрой её и попробуй пересказать.') + `<div class="wrap notes">${T.notes()}</div>`;
    else {
      const cur = G.here();
      opened.clear(); if (cur) opened.add(cur.topic.id); if (T.topics.some(t => t.id === id)) opened.add(id);
      home();
    }
    const topic = w.page === 'start' && id !== 'start' && document.getElementById(id);
    if (topic) topic.closest('li').scrollIntoView();
    else if (!first) { scrollTo(0, 0); const t = page.querySelector('h1[tabindex]'); if (t) t.focus({ preventScroll: true }); }
    foot();
  }
  page.addEventListener('toggle', e => { if (e.target.matches('details[id]')) opened[e.target.open ? 'add' : 'delete'](e.target.id); }, true);
  page.addEventListener('click', e => {
    const j = e.target.closest('[data-jump]'), f = e.target.closest('[data-fast]');
    if (j) document.getElementById(j.dataset.jump).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    if (f) { G.setFast(+f.dataset.fast); const cur = G.here(); if (cur) opened.add(cur.topic.id); home(); G.save(); page.querySelector(`[data-fast="${f.dataset.fast}"]`).focus({ preventScroll: true }); }
  });
  addEventListener('hashchange', () => show());
  ['input', 'focusin', 'focusout'].forEach(k => page.addEventListener(k, e => { if (e.target.dataset.in) T.fit(e.target, k !== 'focusout'); }));

  const start = data => {
    G.open(G.load(), data);
    show(true);
    /* Прогресс пришёл со стороны: обновляем то, что его показывает, и не трогаем урок, который открыт */
    G.sync(other => { const p = where().page; if (other && p === 'start') home(); else if (other && p === 'progress') progress(); foot(); });
  };
  const hot = window.claude && claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => ({ P: G.P, W: G.W }));
  if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
})(window.T);
