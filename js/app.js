/* Страницы, переходы между ними и сохранение прогресса */
(T => {
  'use strict';
  const { tx } = T, page = document.getElementById('page'), KEY = 'variant6';
  const h = T.esc;

  /* ---------- Прогресс: счётчики только растут, поэтому копии с разных устройств легко склеить ---------- */
  const empty = () => ({ solved: {}, best: 0, exams: 0, last: null, at: 0 });
  let P = empty(), W = {}, stored = true;
  const merge = (a, b) => {
    if (!b || typeof b !== 'object') return a;
    const out = { ...a, solved: { ...a.solved } };
    for (const [k, n] of Object.entries(b.solved || {})) if (/^[\w-]{1,24}$/.test(k) && Number.isFinite(n)) out.solved[k] = Math.max(out.solved[k] || 0, n);
    out.best = Math.max(a.best, +b.best || 0); out.exams = Math.max(a.exams, +b.exams || 0);
    if ((+b.at || 0) > a.at && T.lessonById[b.last]) { out.at = +b.at; out.last = b.last; }
    return out;
  };
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { stored = false; return {}; } };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ P, W })); } catch (e) { stored = false; } cloud.push(); };

  /* Копия в личном хранилище страницы: чтобы продолжить с другого устройства */
  const cloud = (() => {
    let ref = null, ready = false, busy = false, again = false, known = '';
    const body = () => ({ solved: P.solved, best: P.best, exams: P.exams, last: P.last, at: P.at });
    const same = o => JSON.stringify([Object.entries(o.solved || {}).sort(), o.best, o.exams, o.last, o.at]);
    const push = async () => {
      if (!ready) return;
      if (busy) { again = true; return; }
      const now = body(), key = same(now);
      if (key === known) return;
      busy = true;
      try { await ref.set(now); known = key; } catch (e) { if (e && e.code !== 'unavailable') ready = false; }
      busy = false;
      if (again) { again = false; push(); }
    };
    const start = async () => {
      if (!window.claude || !claude.use) return;
      try {
        const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]), id = db && user && await user.id();
        if (!id) return;
        ref = db.doc(`data/users/${id}/progress`);
        ref.onSnapshot(s => {
          const before = same(body());
          if (s.exists) { P = merge(P, s.data()); if (!s.metadata.fromCache) known = same(s.data()); }
          if (same(body()) !== before) { keep(); if (route() === 'start') home(); }
          if (!s.metadata.fromCache && !ready) { ready = true; foot(); setTimeout(push, 0); }
        }, () => { ready = false; foot(); });
      } catch (e) { /* хранилища нет — остаётся копия в браузере */ }
    };
    const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ P, W })); } catch (e) { stored = false; } };
    return { push, start, on: () => ready };
  })();
  const foot = () => {
    document.getElementById('saved').textContent = cloud.on() ? 'Прогресс сохраняется в твоём аккаунте Claude, его видишь только ты.'
      : stored ? 'Прогресс сохраняется в этом браузере.' : 'Браузер не даёт сохранять прогресс: после закрытия страницы он пропадёт.';
  };

  /* ---------- Что уже пройдено ---------- */
  const keyOf = t => t.key || t.task, need = t => T.tasks[t.task].need, count = t => Math.min(P.solved[keyOf(t)] || 0, need(t));
  const isDone = l => (l.tasks.length ? l.tasks.every(t => count(t) >= need(t)) : !!P.solved[l.id]);
  const points = l => (l.exam && isDone(l) ? l.exam : 0);
  const total = () => T.lessons.reduce((s, l) => s + points(l), 0);
  const nextOf = l => T.lessons[l.i + 1] || null;
  const firstOpen = () => T.lessons.find(l => !isDone(l));

  /* ---------- Главная ---------- */
  const penRing = '<svg viewBox="0 0 120 74" aria-hidden="true"><path d="M61 6C28 5 5 19 6 39c1 19 26 30 57 29 30-1 52-14 51-34C113 15 88 3 52 9"/></svg>';
  function home() {
    const V = T.variant6, started = P.last && T.lessonById[P.last], open = firstOpen();
    const cont = started ? (isDone(started) ? open : started) : T.lessons[0];
    const got = l => { const x = T.lessonById[l]; return isDone(x) ? `<span class="pen" aria-label="Зачтено">+${x.exam}</span>` : ''; };
    const plan = [['tr-2', '4.1', 'tr-1', 'Самый короткий метод, нужны только сложение и сравнение.'], ['tr-6', '4.2', 'tr-3', 'Один и тот же круг действий с небольшими числами.'], ['gauss-5', '2', 'base-3', 'Здесь появляется главный приём. Он же понадобится в задании 3.'], ['inv-9', '1', 'inv-1', 'Один лист текста. Понять, выучить, написать по памяти.'], ['lp-7', '3.1', 'lp-1', 'Самое длинное задание, зато после Гаусса все ходы знакомы.'], ['lp-9', '3.2', 'lp-8', 'Те же ходы, что в 3.1, с другой строкой цели.']];
    let sum = 0;
    /* Приветствие лежит в index.html и видно сразу, здесь только его слова и кнопка */
    const passed = T.lessons.filter(isDone).length, all = T.lessons.length;
    document.getElementById('say').textContent = !started ? 'Привет! Разберём вариант\u00a06 до последнего числа.'
      : !passed ? 'С возвращением! Продолжим с того же места.'
      : passed < all ? `С возвращением! ${T.plural(passed, 'Пройден', 'Пройдено', 'Пройдено')} ${passed} ${T.plural(passed, 'урок', 'урока', 'уроков')} из ${all}.`
      : `Все ${all} ${T.plural(all, 'урок', 'урока', 'уроков')} пройдены. Осталось проверить себя!`;
    document.getElementById('go').innerHTML = cont ? `<a class="b1" href="#${cont.id}">${started ? `Продолжить: ${tx(cont.short || cont.title)}` : 'Начать с нуля'}</a>` : '<a class="b1" href="#exam">Пробный экзамен</a>';
    page.innerHTML = `
      <section class="wrap tasks">
        <div><h2>Что в варианте</h2><p class="lede">Разобран каждый номер, и к каждому есть сколько угодно похожих. Нажми на номер, чтобы начать с него.</p></div>
        <article class="sheet"><p class="pen score" aria-label="Набрано ${total()} из 40">${penRing}<span>${total()}<small> из 40</small></span></p>
          <h2>Вариант 6</h2>
          <a class="item" href="#inv-1"><p><b>1.</b> (9 баллов) Обратная матрица. Условия обратимости матрицы.</p>${got('inv-9')}</a>
          <a class="item" href="#gauss-1"><p><b>2.</b> (6 баллов) Решить методом Гаусса (или Гаусса–Жордана).</p>${T.show([T.system('h1', V.gauss.A, V.gauss.b)])}${got('gauss-5')}</a>
          <div class="q3"><a class="item" href="#lp-1"><p><b>3.</b> Задача линейного программирования имеет следующий вид</p>${T.show([T.lp.given(V.lp, 'h2')])}</a>
            <a class="item" href="#lp-7"><p><b>3.1.</b> (6 баллов) Найти опорное решение методом искусственного базиса.</p>${got('lp-7')}</a>
            <a class="item" href="#lp-9"><p><b>3.2.</b> (6 баллов) Решить задачу симплекс-методом.</p>${got('lp-9')}</a></div>
          <div class="q3"><a class="item" href="#tr-1"><p><b>4.</b> Транспортная задача задана следующей таблицей</p>${T.show([T.tr.given(V.tr)])}</a>
            <a class="item" href="#tr-2"><p><b>4.1.</b> (4 балла) Составить план перевозок методом минимальной стоимости.</p>${got('tr-2')}</a>
            <a class="item" href="#tr-6"><p><b>4.2.</b> (9 баллов) Решить задачу методом потенциалов.</p>${got('tr-6')}</a></div>
        </article>
        <div class="demo"><p>Не понимаешь, откуда взялось число? Нажми на него, и появится расчёт:</p><p class="eq">${T.ma(2)} − ${T.mb(6)} · ${T.mc('(−9)')} = 2 + 54 = <b>56</b></p><p>${T.ma('Старое число')}, ${T.mb('множитель')} и ${T.mc('число из верхней строки')}. Те же цвета подсветятся в таблице.</p></div>
      </section>
      <section class="wrap topics"><h2>Все уроки по порядку</h2><p class="lede">Каждый начинается с объяснения, потом разбор с твоими числами, потом примеры. Квадратик закрасится, когда решишь нужное число примеров без подсказок.</p>
        ${T.topics.map(t => `<section class="topic" id="${t.id}"><div><h3>${t.title}</h3><p>${t.sub}${t.points ? `. ${T.plural(t.points, `${t.points} балл`, `${t.points} балла`, `${t.points} баллов`)}` : ''}</p></div>
          <ol>${t.lessons.map(l => { const all = l.tasks.reduce((s, x) => s + need(x), 0), c = l.tasks.reduce((s, x) => s + count(x), 0), d = isDone(l);
            return `<li><a href="#${l.id}"><span class="cell${d ? ' done' : c ? ' part' : ''}">${d ? '✓' : c || ''}</span><span>${tx(l.title)}${d ? '<span class="vh"> — пройдено</span>' : c ? `<small>${c} из ${all}</small>` : ''}</span></a></li>`; }).join('')}</ol></section>`).join('')}
      </section>
      <section class="wrap soon"><h2>Если времени мало</h2><p class="lede">Иди в таком порядке: сначала то, что быстрее приносит баллы. Перед первым пунктом пройди «Минусы без ошибок».</p>
        <ol class="plan">${plan.map(([id, n, to, why]) => { sum += T.lessonById[id].exam; return `<li><a href="#${to}">${n}</a><p>${why}</p><div class="bar2"><i style="--n:${sum / 40}"></i><span>${T.plural(sum, `${sum} балл`, `${sum} балла`, `${sum} баллов`)}</span></div></li>`; }).join('')}</ol>
      </section>
      <section class="twin"><div class="wrap"><div><h2>Пробный экзамен</h2><p>Новый вариант с такими же заданиями и другими числами. Ответы проверяются все сразу, к каждому есть разбор.${P.exams ? ` Лучший результат: ${P.best} из 40.` : ''}</p><a class="b1" href="#exam">Начать вариант</a></div>
        <div><h2>Шпаргалка</h2><p>Порядок действий по каждому заданию, частые ошибки и словарик непонятных слов на одной странице.</p><a class="b2" href="#notes">Открыть</a></div></div></section>`;
  }

  /* ---------- Урок ---------- */
  /* Заголовок и всё, что под ним, собираем в раздел: на широком экране заголовок встаёт на поля */
  const sections = html => {
    const parts = html.split('<h2>');
    return `<div class="open">${parts[0]}</div>` + parts.slice(1).map(x => { const i = x.indexOf('</h2>'); return `<section><h2>${x.slice(0, i)}</h2><div>${x.slice(i + 5)}</div></section>`; }).join('');
  };
  let live = null;
  function lesson(l) {
    P.last = l.id; P.at = Date.now();
    const nx = nextOf(l), t = l.topic, next = nx && { id: nx.id, title: T.plain(tx(nx.short || nx.title)) }; // next уходит в сохранение, поэтому без лишнего
    const nextLink = () => (nx ? `<a class="b1" href="#${nx.id}">Дальше: ${tx(nx.short || nx.title)}</a>` : '<a class="b1" href="#exam">К пробному экзамену</a>');
    page.innerHTML = `
      <header class="lead"><div class="wrap"><p class="crumb"><a href="#${t.id}">${t.title}</a></p><h1 tabindex="-1">${tx(l.title)}</h1>
        <nav aria-label="Уроки темы"><ol class="mini">${t.lessons.map((x, i) => `<li><a href="#${x.id}" class="${x.id === l.id ? 'cur' : ''}${isDone(x) ? ' done' : ''}" ${x.id === l.id ? 'aria-current="page"' : ''} aria-label="${h(T.plain(tx(x.title)))}">${isDone(x) ? '✓' : i + 1}</a></li>`).join('')}</ol></nav></div></header>
      <div class="wrap lesson"><article class="prose">${sections(l.body())}</article>
        ${l.tasks.length ? `<section class="train" id="train"><h2>${l.exam ? 'Разбор и примеры' : 'Разбор и тренировка'}</h2>
          ${l.tasks.length > 1 ? `<div class="tabs" role="group" aria-label="Какая задача">${l.tasks.map((x, i) => `<button type="button" data-tab="${i}">${T.tasks[x.task].name}<small></small></button>`).join('')}</div>` : ''}
          <p class="goal" data-goal></p><div class="pl" data-pl></div></section>` : l.kind === 'quiz' ? '<section class="train"><div class="pl qz" data-quiz></div></section>' : ''}
        <nav class="end">${nextLink()}<a class="b3" href="#start">Все уроки</a></nav></div>`;
    page.querySelectorAll('[data-figure]').forEach(f => T.figures[f.dataset.figure](f, { p: T.variant6.lp, slider: true, pt: [1, 2], move: true }));
    T.drawPaths(page);
    T.theory.bindAnswer(page);
    if (l.kind === 'answer') page.querySelector('.end .b1').addEventListener('click', () => { P.solved[l.id] = 1; });
    const qz = page.querySelector('[data-quiz]');
    if (qz) T.theory.quiz(qz, { onDone: pass => { if (pass) { P.solved[l.id] = 1; P.solved['inv-8'] = 1; } save(); return pass ? { next } : null; } });

    const goal = i => {
      const x = l.tasks[i], n = need(x), c = count(x), g = page.querySelector('[data-goal]');
      g.innerHTML = c >= n ? `<b>${l.exam ? `Зачтено, ${T.plural(l.exam, `${l.exam} балл`, `${l.exam} балла`, `${l.exam} баллов`)} твои.` : 'Зачтено.'}</b> Можно решать ещё, числа не кончатся.`
        : `Для зачёта ${n > 1 ? `реши ${n} ${T.plural(n, 'пример', 'примера', 'примеров')}` : 'реши одну задачу'} без подсказок. Готово: ${c} из ${n}.`;
      page.querySelectorAll('[data-tab]').forEach((b, k) => { b.setAttribute('aria-pressed', k === i); b.querySelector('small').textContent = count(l.tasks[k]) >= need(l.tasks[k]) ? ' ✓' : ''; });
    };
    const mount = i => {
      const x = l.tasks[i], key = l.id + '/' + i, host = page.querySelector('[data-pl]'), box = host.cloneNode(false);
      if (live) live.stop();
      host.replaceWith(box); // новый узел — чтобы не копились обработчики
      W.tab = [l.id, i];
      live = T.trainer(box, { task: x.task, fixed: x.fixed, demo: x.demo, from: x.from, lvl: x.lvl, state: W[key], save: s => { W[key] = s; save(); },
        onSolve(info) {
          if (info.fixed) return { text: `Это были числа из ${x.demo ? 'объяснения' : 'твоего варианта'}. Теперь реши такую же с новыми числами, она пойдёт в зачёт.` };
          if (!info.clean) return {};
          if (x.lvl && info.lvl < x.lvl) return { text: `Получается. В зачёт идёт уровень «${T.tasks[x.task].levels[x.lvl]}», переходи на него.` };
          const was = isDone(l);
          P.solved[keyOf(x)] = (P.solved[keyOf(x)] || 0) + 1; save(); goal(i);
          const n = need(x), c = count(x), rest = l.tasks.findIndex(q => count(q) < need(q));
          if (c < n) return { text: `Засчитано ${c} из ${n}.` };
          if (rest >= 0) return { text: `Эта задача зачтена. В уроке осталась ещё: «${T.tasks[l.tasks[rest].task].name}», она выше на вкладке.` };
          return { text: was ? 'Урок уже зачтён, это сверх плана.' : l.exam ? `Задание засчитано: ${T.plural(l.exam, `+${l.exam} балл`, `+${l.exam} балла`, `+${l.exam} баллов`)} на листе варианта.` : 'Урок пройден.', next };
        } });
      W[key] = live.state(); // чтобы после перезагрузки остались те же числа
      goal(i);
    };
    if (l.tasks.length) {
      page.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { mount(+b.dataset.tab); save(); }));
      const firstLeft = l.tasks.findIndex(q => count(q) < need(q));
      mount(W.tab && W.tab[0] === l.id && l.tasks[W.tab[1]] ? W.tab[1] : Math.max(0, firstLeft));
    }
    save();
  }

  /* ---------- Маршруты ---------- */
  const route = () => location.hash.slice(1) || 'start';
  function show(first) {
    const id = route(), l = T.lessonById[id];
    if (live) { live.stop(); live = null; }
    T.pad.hide();
    /* В памяти держим только последние задачи, чтобы запись не разрасталась */
    const keys = Object.keys(W).filter(k => k.includes('/'));
    if (keys.length > 6) keys.filter(k => !k.startsWith(id + '/')).slice(0, keys.length - 6).forEach(k => delete W[k]);
    document.body.dataset.page = l ? 'lesson' : id === 'exam' || id === 'notes' ? id : 'start';
    document.querySelectorAll('.top nav a').forEach(a => { const on = a.hash === '#' + document.body.dataset.page; if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    const head = (t, text) => `<header class="lead"><div class="wrap"><h1 tabindex="-1">${t}</h1><p>${text}</p></div></header>`;
    if (!first) document.querySelector('.hello').classList.remove('new'); // печать ставится один раз
    if (l) lesson(l);
    else if (id === 'exam') {
      page.innerHTML = head('Пробный экзамен', 'Те же задания, другие числа. Реши на бумаге, впиши ответы и сдай работу целиком.') + '<div class="wrap exam" data-exam></div>';
      T.exam(page.querySelector('[data-exam]'), { state: W.exam, save: s => { W.exam = s; save(); }, onDone: n => { P.exams = Math.max(1, P.exams); P.best = Math.max(P.best, n); save(); } });
    } else if (id === 'notes') page.innerHTML = head('Шпаргалка', 'Порядок действий по каждому заданию. Чтобы проверить себя, закрой её и попробуй пересказать.') + `<div class="wrap notes">${T.notes()}</div>`;
    else home();
    const topic = !l && T.topics.some(t => t.id === id) && document.getElementById(id);
    if (topic) topic.scrollIntoView();
    else if (!first) { scrollTo(0, 0); const t = page.querySelector('h1[tabindex]'); if (t) t.focus({ preventScroll: true }); }
    foot();
  }
  page.addEventListener('click', e => { const b = e.target.closest('[data-jump]'); if (b) document.getElementById(b.dataset.jump).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); });
  addEventListener('hashchange', () => show());
  ['input', 'focusin', 'focusout'].forEach(k => page.addEventListener(k, e => { if (e.target.dataset.in) T.fit(e.target, k !== 'focusout'); }));

  const start = data => {
    const s = load(), d = data || {};
    W = d.W || s.W || {};
    P = merge(merge(empty(), s.P), d.P);
    show(true); cloud.start();
  };
  const hot = window.claude && claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => ({ P, W }));
  if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
})(window.T);
