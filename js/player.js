/* Тренажёр одной задачи. Три режима:
   watch — разбор (всё решено, у каждого числа видно, откуда оно),
   do    — решение по шагам с проверкой,
   solo  — только условие и поля для ответа, решают на бумаге.
   На какой ступени урока он стоит, говорит cfg.stage: see — смотрим разбор, do — решаем сами. */
(T => {
  'use strict';
  const { F, num, eq, plain, tidy } = T;
  const MODES = { do: 'По шагам', solo: 'Только ответ' };
  const touch = () => matchMedia('(pointer: coarse)').matches;
  let uid = 0;

  /* ---------- Экранная клавиатура для телефона: на обычной нет минуса и дроби рядом ---------- */
  const pad = (() => {
    let el, input;
    const keys = () => ['1', '2', '3', '−', '⌫', '4', '5', '6', T.comma ? ',' : '/', '→', '7', '8', '9', '0', '✓']; // предмет подключается позже, поэтому не сразу
    const names = { '⌫': 'Стереть', '→': 'Следующая клетка', '✓': 'Проверить', '−': 'Минус', '/': 'Дробная черта', ',': 'Запятая' };
    const type = () => input.dispatchEvent(new Event('input', { bubbles: true }));
    const press = k => {
      if (!input || !input.isConnected) return hide();
      if (k === '✓') return input.dispatchEvent(new CustomEvent('padcheck', { bubbles: true }));
      if (k === '→') return input.dispatchEvent(new CustomEvent('padnext', { bubbles: true }));
      const a = input.selectionStart ?? input.value.length, b = input.selectionEnd ?? a;
      if (k === '⌫') { const s = a === b ? Math.max(0, a - 1) : a; input.value = input.value.slice(0, s) + input.value.slice(b); input.setSelectionRange(s, s); }
      else { input.value = input.value.slice(0, a) + k + input.value.slice(b); input.setSelectionRange(a + 1, a + 1); }
      type();
    };
    const make = () => {
      el = document.createElement('div');
      el.className = 'pad'; el.hidden = true;
      el.innerHTML = keys().map(k => `<button type="button" data-p="${k}"${names[k] ? ` aria-label="${names[k]}"` : ''} class="${/\d/.test(k) ? '' : k === '✓' ? 'go' : 'op'}">${k}</button>`).join('');
      el.addEventListener('pointerdown', e => e.preventDefault()); // не отнимать фокус у поля
      el.addEventListener('mousedown', e => e.preventDefault());
      el.addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (b) press(b.dataset.p); });
      document.body.append(el);
    };
    const hide = () => { if (el) el.hidden = true; document.body.classList.remove('pad-on'); };
    const show = i => {
      if (!touch()) return;
      if (!el) make();
      input = i; el.hidden = false; document.body.classList.add('pad-on');
      const r = i.getBoundingClientRect(), room = innerHeight - el.offsetHeight - 24;
      if (r.bottom > room) scrollBy({ top: r.bottom - room + 60 });
    };
    /* Прячем не сразу: если страница сдвинется раньше, чем закончится касание, нажатие попадёт мимо кнопки */
    const leave = () => setTimeout(() => { const a = document.activeElement; if (!a || !a.matches('input[data-in]')) hide(); }, 120);
    document.addEventListener('focusin', e => (e.target.matches && e.target.matches('input[data-in]') ? show(e.target) : leave()));
    document.addEventListener('focusout', leave);
    return { hide };
  })();
  T.pad = pad;
  /* Попали в клетку рядом с полем — считаем, что в поле */
  document.addEventListener('click', e => {
    const td = !e.target.closest('input, button') && e.target.closest('.bd td'), i = td && td.querySelector('input[data-in]');
    if (i) i.focus();
  });

  /* Где стоит число: «II строка», «строка x₃» */
  function placeOf(step, key) {
    const [id, r, c] = key.split(':'), b = step.boards.find(q => q.id === id);
    if (!b) return ['', ''];
    if (b.kind === 'matrix') return [b.side ? `${b.side[+r]} строка` : b.cells.length > 1 ? `${+r + 1}-я строка` : '', `${+c + 1}-й столбец`];
    if (b.kind === 'simplex') {
      const row = b.rows.find(q => q.key === r);
      return [`строка ${row.name}`, c === 'b' ? 'св. член' : c === 'q' ? 'отношение' : `столбец ${b.cols[+c]}`];
    }
    if (b.kind === 'grid') { const a = b.cells[+r][0]; return [a.text || (b.at ? b.at(a.v) : ''), '']; }
    if (b.kind === 'transport') return ['', r === 'u' ? T.v('u', +c + 1) : r === 'v' ? T.v('v', +c + 1) : `клетка ${T.v('A', +r + 1)}${T.v('B', +c + 1)}`];
    return ['', ''];
  }

  /* Разобрать то, что вписано в клетки */
  T.readCells = (cells, vals, ok = []) => {
    const got = new Map(), bad = [], empty = [], odd = [];
    for (const [k, c] of cells) {
      if (ok.includes(k)) { got.set(k, c.v); continue; }
      const s = (vals[k] || '').trim();
      if (!s) { if (c.blank) got.set(k, F(0)); else empty.push(k); continue; }
      const p = T.parse(s);
      if (!p) { odd.push(k); continue; }
      got.set(k, p.v);
      if (!eq(p.v, c.v) || (c.low && p.d !== c.v.d)) bad.push([k, c, p]);
    }
    return { got, bad, empty, odd };
  };

  const how = lines => (lines.length > 1 ? `<ol>${lines.map(t => `<li>${tidy(t)}</li>`).join('')}</ol>` : lines.map(t => `<p>${tidy(t)}</p>`).join(''));
  const path = q => (q.from ? tidy(q.from) : T.eqs(q.parts)); // откуда взялось: словами или равенством

  T.trainer = function (el, cfg) {
    const task = T.tasks[cfg.task], id = ++uid, lvl0 = cfg.lvl || 0;
    const hasFinal = !!task.build(cfg.fixed || task.make(T.rng(1), lvl0)).final;
    const doing = cfg.stage === 'do', modes = doing ? ['do', ...(hasFinal ? ['solo'] : [])] : ['watch'];
    let S, B, step;

    const blank = o => ({ mode: modes[0], fixed: !doing && !!cfg.fixed, seed: T.seed(), lvl: lvl0, i: 0, far: 0, vals: {}, ok: [], bad: [], picked: [], solved: false, errs: 0, hints: 0, shown: 0, sel: null, msg: null, hint: {}, done: false, ...o });
    const save = () => cfg.save && cfg.save(S);
    const build = () => {
      try { B = task.build(S.fixed && cfg.fixed ? cfg.fixed : task.make(T.rng(S.seed), S.lvl)); }
      catch (e) { S = blank({ fixed: false, mode: S.mode }); B = task.build(task.make(T.rng(S.seed), S.lvl)); }
      T.trace(B, cfg.task);
      S.i = Math.min(S.i, B.steps.length - 1);
      step = B.steps[S.i];
    };
    const start = o => {
      pad.hide(); S = blank(o); build(); draw(); save();
      if (el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'start' }); // новую задачу читают с начала
    };
    const seen = () => { if (S.mode === 'watch' && S.i === B.steps.length - 1 && cfg.onSeen) cfg.onSeen(); }; // разбор досмотрен
    const go = (i, see) => {
      Object.assign(S, { i, vals: {}, ok: [], bad: [], picked: [], sel: see || null, msg: null, hint: {}, solved: S.mode === 'watch' || i < S.far });
      step = B.steps[i]; pad.hide(); draw(); seen(); save();
      const top = el.querySelector('.pl-top').getBoundingClientRect().top;
      if (top < 0 || top > innerHeight * 0.6) el.querySelector('.pl-top').scrollIntoView({ block: 'start' });
      if (S.mode === 'do' && !S.solved && !touch()) focusNext();
    };

    /* ---------- Рисуем ---------- */
    const ctx = () => ({
      uid: id, touch: touch(), doing: S.mode === 'solo' ? !S.done : S.mode === 'do' && !S.solved, open: answered(), ok: new Set(S.ok), bad: new Set(S.bad), vals: S.vals,
      pick: S.mode === 'do' && step.go.type === 'pick' ? step.go : null, picked: new Set(S.picked), done: S.solved,
    });
    const answered = () => S.mode === 'watch' || S.solved || (S.mode === 'do' && step.go.type === 'read');

    function draw() {
      const at = document.activeElement && el.contains(document.activeElement) ? document.activeElement.id : null;
      const given = S.mode === 'solo' ? B.givenSolo || B.given : B.given;
      /* Главное сверху: задача и шаг. Выбор уровня и другие числа нужны редко, поэтому они внизу */
      const how = modes.length > 1 && S.mode !== 'watch' ? `<div class="pl-bar"><div class="seg" role="group" aria-label="Как решать">${modes.map(m => `<button type="button" data-mode="${m}" aria-pressed="${S.mode === m}">${MODES[m]}</button>`).join('')}</div></div>` : '';
      const set = doing && S.mode !== 'watch' ? `<div class="pl-set">${task.levels ? `<label><span>Уровень</span> <select id="lvl-${id}" data-lvl>${task.levels.map((t, i) => `<option value="${i}"${i === S.lvl ? ' selected' : ''}>${t}</option>`).join('')}</select></label>` : ''}<button type="button" class="b3" data-act="new">Другой пример</button>${
        cfg.fixed && !S.fixed ? `<button type="button" class="b3" data-act="mine">${(cfg.demo ? T.course.demo : T.course.mine)[1]}</button>` : ''}</div>` : '';
      const note = cfg.plain ? '' : doing && S.mode === 'watch' ? 'Разбор этой же задачи' : S.fixed ? cfg.from || (cfg.demo ? T.course.demo : T.course.mine)[0] : '';
      el.innerHTML = `${how}
        <div class="pl-task">${note ? `<p class="note">${note}</p>` : ''}${tidy(S.mode === 'solo' && B.askSolo ? B.askSolo : B.ask)}${given ? `<div class="boards">${T.show(given)}</div>` : ''}</div>
        ${S.mode === 'solo' ? solo() : steps()}${set}`;
      after();
      if (at) { const n = document.getElementById(at); if (n) n.focus({ preventScroll: true }); }
    }

    function steps() {
      const n = B.steps.length, g = step.go, open = answered();
      const cx = ctx(), last = S.i === n - 1;
      const boards = step.boards.filter(b => !b.reveal || open);
      const say = [...step.say, ...(open && step.demo ? step.demo : [])].filter(Boolean);
      const list = T.explained(step).sort((a, b) => (a[1].ord ?? 0) - (b[1].ord ?? 0));
      const rail = n > 1 ? `<ol class="rail" aria-label="Шаги">${B.steps.map((s, i) => `<li><button type="button" data-go="${i}" ${S.mode === 'do' && i > S.far ? 'disabled' : ''} class="${i === S.i ? 'cur' : ''}${i < (S.mode === 'watch' ? S.i : S.far) || (i === S.i && S.mode === 'do' && S.solved) ? ' past' : ''}" aria-label="Шаг ${i + 1}: ${T.esc(plain(s.name))}"${i === S.i ? ' aria-current="step"' : ''}></button></li>`).join('')}</ol>` : '';
      const side = open && list.length;
      /* Числа, которые на этом шаге не считают, тоже можно нажать. В разборе об этом сказано в самом верху страницы */
      const old = !(open && side) && !(cx.pick && !S.solved) && boards.some(b => T.cellsOf(b).some(([, c]) => !c.ask && (c.calc || c.past || c.before || c.note)));
      return `
        <div class="pl-top">${n > 1 ? `<p class="cnt">Шаг ${S.i + 1} из ${n}</p>` : ''}${rail}</div>
        <div class="pl-cols${S.mode === 'watch' && side ? ' two' : ''}">
          <div class="pl-main">
            <div class="o1"><h4>${step.name}</h4>
              <div class="say">${say.map(t => `<p>${tidy(t)}</p>`).join('')}</div>
              ${step.rule ? `<p class="rule">${tidy(step.rule)}</p>` : ''}</div>
            ${boards.length ? `<div class="paper o2"><div class="boards${cx.pick && !S.solved ? ' picking' : ''}">${boards.map(b => T.renderBoard(b, cx)).join('')}</div></div>` : ''}
            ${step.figure && (open || step.figure.first) ? '<div class="fig o3" data-fig></div>' : ''}
            <div class="o4">${quiz()}<div class="msg" role="status">${told()}</div></div>
            ${old && !(open && cfg.stage === 'see') ? `<p class="tip o4">${open ? 'Нажми на любое число — увидишь, откуда оно взялось.' : 'Непонятно, откуда взялось какое-то число? Нажми на него.'}</p>` : ''}
            <div class="o6">${open && step.after ? `<p class="after">${tidy(step.after)}</p>` : ''}${buttons(last)}</div>
          </div>
          <div class="pl-side"><div class="why o5" data-why aria-live="polite"></div>${side ? calcList(list) : ''}</div>
        </div>`;
    }

    const told = () => (S.msg ? `<div class="${S.msg[0]}">${tidy(S.msg[1])}</div>` : '');
    function quiz() {
      const g = step.go, open = answered();
      const tell = open ? `<p class="tell">${tidy(g.tell)}</p>${T.nots(g).map(([q, a]) => `<p class="not"><b>${tidy(q)}</b> ${tidy(a)}</p>`).join('')}` : '';
      if (g.type === 'choice') return `<div class="quiz"><p class="ask">${tidy(g.q)}</p><div class="opts">${g.options.map((o, i) =>
        `<button type="button" data-opt="${i}" class="${open ? (o.ok ? 'right' : 'off') : S.bad.includes('o' + i) ? 'wrong' : ''}" ${open || S.bad.includes('o' + i) ? 'disabled' : ''}>${tidy(o.t)}</button>`).join('')}</div>${tell}</div>`;
      if (g.type === 'pick') return `<div class="quiz">${!open && g.q ? `<p class="ask">${tidy(g.q)}</p>` : ''}${tell}</div>`;
      return '';
    }

    function buttons(last) {
      if (S.mode === 'watch') return `<div class="nav">${B.steps.length > 1 ? `<button type="button" class="b2" data-go="${S.i - 1}" ${S.i ? '' : 'disabled'}>Назад</button>` : ''}${!last ? `<button type="button" class="b1" data-go="${S.i + 1}">Дальше</button>`
        : doing ? '<button type="button" class="b1" data-act="try">Решить другую такую же</button>'
        : cfg.go ? `<a class="b1" href="${cfg.go}">Дальше: примеры</a><button type="button" class="b3" data-act="new">Разобрать ещё один пример</button>` : ''}</div>`;
      if (S.done) return finish();
      if (S.solved || step.go.type === 'read') return `<div class="nav">${S.i ? `<button type="button" class="b2" data-go="${S.i - 1}">Назад</button>` : ''}<button type="button" class="b1" data-act="next">${last ? 'Готово' : 'Дальше'}</button></div>`;
      const g = step.go;
      return `<div class="nav">${g.type === 'fill' ? '<button type="button" class="b1" data-act="check">Проверить</button>' : ''}${g.type === 'fill' || g.hint ? '<button type="button" class="b2" data-act="hint">Подсказка</button>' : ''}<button type="button" class="b3" data-act="reveal">Показать ответ шага</button></div>`;
    }

    function finish() {
      const clean = !S.hints && !S.shown, note = S.note || {};
      const help = [S.hints && `подсказок: ${S.hints}`, S.shown && `показанных шагов: ${S.shown}`].filter(Boolean).join(', ');
      const how = !clean ? 'Решено с помощью' : S.errs ? 'Решено, все ошибки исправлены' : 'Решено без единой ошибки';
      const more = !note.next || S.fixed ? '' : S.mode === 'do' && hasFinal ? '<button type="button" class="b2" data-act="alone">Решить на бумаге</button>'
        : task.levels && S.lvl < task.levels.length - 1 ? `<button type="button" class="b2" data-act="harder">Уровень «${task.levels[S.lvl + 1]}»</button>` : '';
      return `<div class="done"><p class="big">${note.big || how}</p>
        <p>${note.big ? `${how}. ` : ''}${clean ? note.text || '' : `Понадобилось ${help}. В зачёт идут решения без подсказок, поэтому реши ещё одну такую же.`}</p>
        <div class="nav">${note.next ? `<a class="b1" href="#${note.next.id}">Дальше: ${T.esc(note.next.title)}</a>` : ''}<button type="button" class="${note.next ? 'b2' : 'b1'}" data-act="again">${note.next ? 'Решить ещё' : 'Следующий пример'}</button>${more}${
          S.mode === 'solo' ? '<button type="button" class="b3" data-act="solution">Посмотреть разбор</button>' : ''}</div></div>`;
    }

    function calcList(list) {
      let prev = null;
      const rows = list.map(([k, c]) => {
        const [row] = placeOf(step, k), head = row && row !== prev && step.boards.length ? `<h6>${row}</h6>` : '';
        prev = row;
        return `${head}<button type="button" class="cx" data-cell="${k}"><b>${num(c.v)}</b><span>${path(c.calc)}</span></button>`;
      }).join('');
      const body = `<div class="cxs">${rows}</div>`;
      return S.mode === 'watch' ? `<section class="all o7"><h5>Все числа этого шага</h5><p class="tip">Нажми на строчку или на число выше. Подсветятся числа, из которых оно получилось.</p>${body}</section>`
        : `<details class="all o7"><summary>Откуда взялось каждое число</summary>${body}</details>`;
    }

    function solo() {
      const f = B.final;
      return `<div class="pl-top"></div><h4>Твой ответ</h4>
        <div class="say"><p>Реши на бумаге и впиши ответ. ${T.course.write}${f.note ? ' ' + tidy(f.note) : ''}</p></div>
        <div class="paper"><div class="boards">${f.boards.map(b => T.renderBoard(b, ctx())).join('')}</div></div>
        <div class="msg" role="status">${told()}</div>
        ${S.done ? finish() : `<div class="nav"><button type="button" class="b1" data-act="check">Проверить</button><button type="button" class="b3" data-act="solution">Показать разбор</button></div>`}`;
    }

    /* ---------- После отрисовки: подсветка, цикл, рисунок ---------- */
    function after() {
      T.drawPaths(el); T.fitAll(el);
      if (S.mode === 'solo') return;
      const g = step.go;
      if (g.type === 'pick') {
        const mark = (t, cls) => el.querySelectorAll(g.unit === 'row' ? `[data-k^="${g.board}:${t[0]}:"]` : `[data-k="${g.board}:${t.join(':')}"]`).forEach(n => n.classList.add(cls));
        if (answered()) g.targets.forEach(t => mark(t, 'hit'));
        else {
          S.picked.forEach(k => mark(k.split(':'), 'hit'));
          el.querySelectorAll(`[data-b="${g.board}"] td[data-k]`).forEach(td => { td.tabIndex = 0; td.setAttribute('role', 'button'); });
        }
      }
      const all = new Map(step.boards.flatMap(T.cellsOf)), fig = el.querySelector('[data-fig]');
      if (fig && T.figures) T.figures[step.figure.type](fig, step.figure);
      if (answered()) {
        const list = T.explained(step).sort((a, b) => (a[1].ord ?? 0) - (b[1].ord ?? 0));
        if (!S.sel || !all.has(S.sel)) S.sel = S.mode === 'watch' && list.length ? list[0][0] : null;
        select(S.sel);
      } else if (all.has(S.sel)) (all.get(S.sel).ask && !S.ok.includes(S.sel) ? light : select)(S.sel); // расчёт числа, которое ещё не найдено, не показываем
    }
    /* Число посчитали ещё до упражнения: говорим, в каком уроке этому учат */
    function taught(id) {
      const l = T.lessonById && T.lessonById[id];
      return `<p>Посчитано раньше, ещё до этой задачи.${l ? ` Этому учит урок <a href="#${l.id}">${T.tx(l.title)}</a>.` : ''}</p>`;
    }
    function light(key) {
      el.querySelectorAll('.sa,.sb,.sc,.sel,.cut').forEach(n => n.classList.remove('sa', 'sb', 'sc', 'sel', 'cut'));
      const c = key && new Map(step.boards.flatMap(T.cellsOf)).get(key);
      if (!c) return null;
      const find = k => el.querySelectorAll(`.paper [data-k="${k}"]`);
      (c.refs || []).forEach(([k, m]) => find(k).forEach(n => n.classList.add('s' + m)));
      if (c.cross) {
        const [b, r, q] = c.cross;
        el.querySelectorAll(`.paper [data-b="${b}"] td[data-k]`).forEach(td => { const [, i, j] = td.dataset.k.split(':'); if (+i === r || +j === q) td.classList.add('cut'); });
      }
      find(key).forEach(n => n.classList.add('sel'));
      return c;
    }
    function select(key) {
      const box = el.querySelector('[data-why]'), c = light(key), was = c && !c.calc && c.past, ago = c && !c.calc && !was && c.before;
      el.querySelectorAll('.cx').forEach(b => b.classList.toggle('on', b.dataset.cell === key));
      if (!c || !(c.calc || was || ago || c.note)) { box.innerHTML = ''; return; }
      S.sel = key;
      const [row, col] = placeOf(step, key), at = [row, col].filter(Boolean).join(', ');
      box.innerHTML = `<p class="wh">Откуда взялось <b>${num(c.v)}</b>${at ? ` <small>${at}</small>` : ''}</p>
        ${c.calc ? `<p class="eq">${path(c.calc)}</p>${how(c.calc.more)}` : was ? `<p class="eq">${path(was.c.calc)}</p>
          <p>Посчитано раньше, на шаге ${was.i + 1}. <button type="button" class="b3" data-go="${was.i}" data-see="${was.k}">Открыть шаг ${was.i + 1}</button></p>` : ago ? `<p class="eq">${path(ago.c.calc)}</p>${how(ago.c.calc.more)}${taught(ago.lesson)}` : `<p>${tidy(c.note)}</p>`}`;
    }

    /* ---------- Проверка ---------- */
    const inputs = () => [...el.querySelectorAll('input[data-in]')];
    const focusNext = from => {
      const list = inputs(), i = from ? list.indexOf(from) : -1;
      const n = list.slice(i + 1).find(x => !x.value) || list.find(x => !x.value) || null;
      if (n) n.focus({ preventScroll: !!(from === undefined) });
      return n;
    };
    const say = (kind, html) => { S.msg = html ? [kind, html] : null; };

    /* Почему ответ не подошёл: сначала типичные ошибки, потом общее правило */
    function diagnose(c, p) {
      const w = `Вписано ${num(p.v)}. `;
      if (c.low && eq(p.v, c.v)) return 'Значение то же, но эту дробь можно сократить ещё.';
      if (p.dec && Math.abs(T.val(p.v) - T.val(c.v)) < 0.02) return T.course.round;
      const t = c.calc && c.calc.traps.find(q => eq(q[0], p.v));
      if (t) return w + t[1];
      if (eq(p.v, T.neg(c.v))) return w + 'Число верное, а знак — нет.';
      if (c.v.n && p.v.n && eq(T.mul(p.v, c.v), 1)) return w + 'Дробь перевёрнута: верх и низ нужно поменять местами.';
      return w + `Пока не сходится. ${c.calc ? `Правило: ${c.calc.ask}.` : ''}`;
    }
    const read = cells => T.readCells(cells, S.vals, S.ok);
    function check() {
      if (S.mode === 'solo') return checkSolo();
      if (step.go.type !== 'fill' || S.solved) return;
      const cells = T.asks(step), { bad, empty, odd } = read(cells), wrong = new Set([...bad.map(q => q[0]), ...odd]);
      S.ok = cells.map(q => q[0]).filter(k => !wrong.has(k) && !empty.includes(k));
      S.bad = [...wrong];
      if (!wrong.size && !empty.length) return solved();
      if (odd.length) say('no', T.course.odd);
      else if (bad.length) { S.errs++; S.sel = bad[0][0]; say('no', diagnose(bad[0][1], bad[0][2]) + (bad.length > 1 ? ` И ещё неверных клеток: ${bad.length - 1}.` : '')); }
      else { S.sel = null; say('hm', S.ok.length ? `Пока всё верно. Осталось клеток: ${empty.length}.` : 'Впиши числа в пустые клетки.'); }
      draw(); save();
      const first = el.querySelector('input.bad') || inputs()[0];
      if (first && !touch()) { first.focus(); first.select(); } else if (first) first.focus({ preventScroll: true });
    }
    function checkSolo() {
      const f = B.final, cells = f.boards.flatMap(T.cellsOf).filter(([, c]) => c.ask), { got, bad, empty, odd } = read(cells);
      S.bad = odd.slice();
      if (odd.length) say('no', T.course.odd);
      else if (empty.length) say('hm', 'Заполни все поля.');
      else {
        const get = k => got.get(k), good = f.accept ? f.accept(get) : !bad.length;
        if (good) { S.done = true; report(); say('', ''); cells.forEach(([k, c]) => { c.v = got.get(k); }); pad.hide(); draw(); save(); return el.querySelector('.done').scrollIntoView({ block: 'nearest' }); }
        S.errs++;
        say('no', (f.wrong && f.wrong(get)) || 'Пока не сходится. Проверь знаки и вычисления.');
      }
      draw(); save();
    }
    function solved(shown) {
      S.solved = true; S.far = Math.max(S.far, S.i + 1); S.bad = []; S.sel = null; S.hint = {};
      const end = S.i === B.steps.length - 1; // последний шаг: итог показываем сразу, без лишнего нажатия
      if (end) { S.done = true; report(); }
      say(shown ? 'hm' : 'ok', step.go.type === 'fill' ? (shown ? `Посмотри, откуда взялись числа${end ? '' : ', и иди дальше'}.${cost()}` : end ? '' : 'Верно!') : '');
      pad.hide(); draw(); save();
      const n = el.querySelector('.nav .b1');
      if (n) { n.focus({ preventScroll: true }); const r = n.getBoundingClientRect(); if (r.bottom > innerHeight) n.scrollIntoView({ block: 'nearest' }); }
    }
    function report() { S.note = cfg.onSolve ? cfg.onSolve({ lvl: S.lvl, mode: S.mode, fixed: S.fixed, clean: !S.hints && !S.shown, errs: S.errs, help: S.hints + S.shown }) : {}; }
    /* Чем обернётся первая помощь, говорим сразу, а не в конце */
    const cost = () => (S.hints + S.shown === 1 && !S.fixed && !S.done ? ' <span class="more">В зачёт этот пример уже не пойдёт, но дореши его: следующий будет легче.</span>' : '');

    function hint() {
      if (step.go.type !== 'fill') { S.hints++; say('hm', step.go.hint + cost()); draw(); return save(); }
      const cells = new Map(T.asks(step)), act = document.activeElement, cur = act && act.dataset && el.contains(act) ? act.dataset.in : null;
      const key = cur && cells.has(cur) && !S.ok.includes(cur) ? cur : S.lastIn && cells.has(S.lastIn) && !S.ok.includes(S.lastIn) ? S.lastIn
        : [...cells].sort((a, b) => (a[1].ord ?? 0) - (b[1].ord ?? 0)).map(q => q[0]).find(k => !S.ok.includes(k));
      const c = cells.get(key), q = c.calc, lv = (S.hint[key] = Math.min(3, (S.hint[key] || 0) + 1));
      S.hints++; S.sel = key;
      const at = placeOf(step, key).filter(Boolean).join(', '), pre = `<b>Подсказка${at ? ' — ' + at : ''}.</b> `, plus = (lv < 3 ? ' <span class="more">Нажми ещё раз — скажу подробнее.</span>' : '') + cost();
      if (lv === 1) say('hm', `${pre}${q.ask}.${(c.refs || []).length ? ' Нужные клетки подсвечены.' : ''}${plus}`);
      else if (lv === 2) say('hm', `${pre}${q.from ? q.from : `${q.parts[0]} = ?`}${plus}`);
      else say('hm', `${pre}${q.from ? `${q.from}. Ответ: ${num(c.v)}` : T.eqs(q.parts)}${how(q.more)}${cost()}`);
      draw(); save();
      const inp = el.querySelector(`input[data-in="${key}"]`);
      if (inp) inp.focus({ preventScroll: true });
    }

    function pick(td) {
      const g = step.go;
      if (S.solved || S.mode !== 'do' || g.type !== 'pick') return;
      const [b, r, c] = td.dataset.k.split(':');
      if (b !== g.board) return;
      const same = t => String(t[0]) === r && (g.unit === 'row' || String(t[1]) === c);
      if (g.targets.some(same)) {
        const k = `${r}:${c}`;
        if (g.many) {
          if (S.picked.includes(k)) return;
          S.picked.push(k);
          if (S.picked.length < g.targets.length) { say('ok', `Верно. Осталось углов: ${g.targets.length - S.picked.length}.`); draw(); return save(); }
        }
        return solved();
      }
      S.errs++;
      const cv = x => (/^\d+$/.test(x) ? +x : x);
      const row = g.board === 't' && step.boards.find(q => q.id === b).kind === 'simplex';
      say('no', g.bad(row ? r : cv(r), cv(c))); draw(); save();
    }

    /* ---------- События ---------- */
    el.addEventListener('click', e => {
      const t = e.target.closest('button, td[data-k]');
      if (!t || !el.contains(t)) return;
      const d = t.dataset;
      if (d.mode) return d.mode === S.mode ? null : start({ mode: d.mode, lvl: S.lvl, fixed: false });
      if (d.go !== undefined) return go(+d.go, d.see);
      if (d.cell) {
        if (el.querySelector('.boards.picking') && t.closest('td[data-k]')) return pick(t.closest('td[data-k]'));
        select(d.cell); save();
        const w = el.querySelector('[data-why]').getBoundingClientRect();
        if (w.top < 0 || w.bottom > innerHeight) el.querySelector('[data-why]').scrollIntoView({ block: 'nearest' });
        return;
      }
      if (d.tip) { say('hm', d.tip); return draw(); }
      if (d.opt !== undefined) {
        const o = step.go.options[+d.opt];
        if (o.ok) return solved();
        S.errs++; S.bad.push('o' + d.opt); say('no', o.no || 'Нет. Перечитай правило над рисунком и попробуй ещё раз.'); draw(); return save();
      }
      if (t.matches('td') || t.closest('td[data-k]')) { const td = t.closest('td[data-k]'); if (el.querySelector('.boards.picking')) return pick(td); }
      const next = { mode: S.mode, lvl: S.lvl, fixed: false };
      switch (d.act) {
        case 'new': case 'again': return start(next);
        case 'mine': return start({ ...next, lvl: lvl0, fixed: true });
        case 'harder': return start({ ...next, lvl: S.lvl + 1 });
        case 'try': return start({ ...next, mode: 'do' });
        case 'alone': return start({ ...next, mode: 'solo' });
        case 'check': return check();
        case 'hint': return hint();
        case 'reveal': S.shown++; return solved(true);
        case 'solution': return start({ mode: 'watch', lvl: S.lvl, fixed: S.fixed, seed: S.seed });
        case 'next':
          S.far = Math.max(S.far, S.i + 1);
          if (S.i < B.steps.length - 1) return go(S.i + 1);
          S.done = true; S.solved = true; S.msg = null; report(); draw(); return save();
      }
    });
    el.addEventListener('change', e => { if (e.target.matches('[data-lvl]')) start({ mode: S.mode, lvl: +e.target.value, fixed: false }); });
    el.addEventListener('input', e => {
      const k = e.target.dataset.in;
      if (!k) return;
      S.vals[k] = e.target.value; e.target.classList.remove('bad'); S.bad = S.bad.filter(x => x !== k); save();
    });
    el.addEventListener('focusin', e => { if (e.target.dataset && e.target.dataset.in) S.lastIn = e.target.dataset.in; });
    el.addEventListener('padcheck', check);
    el.addEventListener('padnext', e => { if (!focusNext(e.target)) check(); });
    el.addEventListener('keydown', e => {
      if (e.key === 'Enter' && e.target.dataset.in) { e.preventDefault(); if (!focusNext(e.target)) check(); }
      else if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('td[data-k]')) { e.preventDefault(); pick(e.target); }
      else if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && S.mode === 'watch' && !e.target.matches('select')) {
        const i = S.i + (e.key === 'ArrowRight' ? 1 : -1);
        if (i >= 0 && i < B.steps.length) { e.preventDefault(); go(i); }
      }
    });
    const ro = new ResizeObserver(() => T.drawPaths(el));
    ro.observe(el);

    S = blank(cfg.state && modes.includes(cfg.state.mode) && (!task.levels || cfg.state.lvl < task.levels.length) ? cfg.state : {});
    build(); draw(); seen();
    return { state: () => S, stop: () => ro.disconnect() };
  };
})(window.T);
