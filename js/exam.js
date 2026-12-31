/* Пробный экзамен: новый вариант того же вида, ответы сдаются сразу все */
(T => {
  'use strict';
  const { tx } = T;
  const PARTS = [
    { id: 'gauss', task: 'gauss', pts: 6, n: '2', text: 'Решить методом Гаусса (или Гаусса–Жордана)', lesson: 'gauss-5' },
    { id: 'lp1', task: 'lp1', pts: 6, n: '3.1', text: 'Найти опорное решение методом искусственного базиса', lesson: 'lp-7' },
    { id: 'lp2', task: 'lp2', pts: 6, n: '3.2', text: 'Решить задачу симплекс-методом', lesson: 'lp-9' },
    { id: 'tr1', task: 'tr1', pts: 4, n: '4.1', text: 'Составить план перевозок методом минимальной стоимости', lesson: 'tr-2' },
    { id: 'tr2', task: 'tr2', pts: 9, n: '4.2', text: 'Решить задачу методом потенциалов', lesson: 'tr-6' },
  ];
  const MAX = 40;

  T.exam = function (el, cfg) {
    const fresh = () => ({ seed: T.seed(), vals: {}, tick: [], sent: false, open: null });
    let S = cfg.state && cfg.state.vals ? cfg.state : fresh(), P, B, res = {};
    const make = () => {
      const r = T.rng(S.seed);
      P = { gauss: T.tasks.gauss.make(r, 1) };
      P.lp1 = P.lp2 = T.tasks.lp1.make(r, 1);
      P.tr1 = P.tr2 = T.tasks.tr1.make(r, 1);
      B = Object.fromEntries(PARTS.map(q => [q.id, T.tasks[q.task].build(P[q.id])]));
      if (S.sent) grade();
    };
    const save = () => cfg.save(S);
    const vals = id => S.vals[id] || (S.vals[id] = {});

    function grade() {
      res = {};
      for (const q of PARTS) {
        const f = B[q.id].final, cells = f.boards.flatMap(T.cellsOf).filter(([, c]) => c.ask), { got, bad, empty, odd } = T.readCells(cells, vals(q.id));
        const get = k => got.get(k), blank = cells.every(([k]) => !(vals(q.id)[k] || '').trim());
        const ok = !odd.length && !empty.length && (f.accept ? f.accept(get) : !bad.length);
        res[q.id] = { ok, blank, bad: odd.length ? odd : f.accept ? [] : bad.map(b => b[0]), why: blank ? 'Ответа нет.' : odd.length ? 'Выделенное не похоже на число.' : empty.length ? 'Заполнено не всё.' : ok ? '' : (f.wrong && f.wrong(get)) || 'Ответ не сходится.' };
      }
    }
    /* Итог для истории попыток: что сошлось, что нет; пустые номера не считаются ошибкой */
    const theory = () => T.theory.checklist.reduce((s, [, w], i) => s + (S.tick[i] ? w : 0), 0);
    const report = () => { if (!S.at) S.at = Date.now(); cfg.onDone({ id: S.at, score: score(), theory: theory(), ok: PARTS.filter(q => res[q.id].ok).map(q => q.task), no: PARTS.filter(q => !res[q.id].ok && !res[q.id].blank).map(q => q.task) }); };
    const growth = () => { const was = cfg.before(S.at || Date.now()), n = score(); return was === null ? '' : n > was ? `В прошлый раз было ${was}, стало на ${n - was} больше.` : n === was ? 'В прошлый раз было столько же.' : `В прошлый раз было ${was}.`; };
    const praise = n => (n >= 34 ? 'Отличный результат' : n >= 20 ? 'Половина баллов уже есть' : 'Видно, с чего начать');
    const score = () => PARTS.reduce((s, q) => s + (res[q.id] && res[q.id].ok ? q.pts : 0), 0) + theory();

    const part = (q, given = '') => {
      const b = B[q.id], r = S.sent ? res[q.id] : null, ctx = { uid: 'e' + q.id, touch: matchMedia('(pointer: coarse)').matches, doing: true, open: false, ok: new Set(), bad: new Set(r ? r.bad : []), vals: vals(q.id) };
      return `<div class="ans-f${given ? ' solo-f' : ''}" data-part="${q.id}"><p><b>${q.n}.</b> (${T.plural(q.pts, `${q.pts} балл`, `${q.pts} балла`, `${q.pts} баллов`)}) ${q.text}.</p>${given}
        <div class="paper"><div class="boards">${b.final.boards.map(x => T.renderBoard(x, ctx)).join('')}</div></div>
        ${r ? `<div class="msg"><div class="${r.ok ? 'ok' : 'no'}">${r.ok ? `Верно, ${q.pts} из ${q.pts}.` : r.why}</div></div>
          <div class="nav"><button type="button" class="b2" data-show="${q.id}" aria-expanded="${S.open === q.id}">${S.open === q.id ? 'Скрыть разбор' : 'Разбор с этими числами'}</button>${r.ok ? '' : `<a class="b3" href="#${q.lesson}">Повторить тему</a>`}</div>
          ${S.open === q.id ? '<div class="pl" data-walk></div>' : ''}` : ''}</div>`;
    };
    function draw() {
      const lp = T.lp.given(P.lp1), g = T.system('g', P.gauss.A, P.gauss.b), t = T.tr.given(P.tr1), sum = S.sent ? score() : 0;
      el.innerHTML = `
        ${S.sent ? `<div class="result" id="result" tabindex="-1"><p class="pen">${sum}<small>из ${MAX}</small></p><div><h2>${praise(sum)}</h2><p data-was>${growth()}</p>
          <p>Под каждым номером написано, что не сошлось. Теорию оцени по списку в первом задании: баллы за неё добавятся сюда.</p><div class="nav"><button type="button" class="b1" data-act="again">Новый вариант</button><a class="b2" href="#progress">Все результаты</a></div></div></div>` : ''}
        <article class="sheet long"><h2>Вариант №${100 + S.seed % 900}</h2>
          <section><p><b>1.</b> (9 баллов) Обратная матрица. Условия обратимости матрицы.</p>
            ${S.sent ? `<fieldset class="tick"><legend>Отметь, что есть у тебя на листе</legend>${T.theory.checklist.map(([x, w], i) => `<label><input type="checkbox" data-tick="${i}" ${S.tick[i] ? 'checked' : ''}><span>${tx(x)}</span><b>${w}</b></label>`).join('')}<p class="note">Точных критериев в билете нет, это примерная оценка. <a href="#inv-8">Сверить с готовым ответом</a></p></fieldset>`
              : '<p class="note">Напиши ответ на бумаге. После сдачи появится список, по которому его можно оценить.</p>'}</section>
          <section>${part(PARTS[0], `<div class="boards">${T.show([g])}</div>`)}</section>
          <section><p><b>3.</b> Задача линейного программирования имеет следующий вид</p><div class="boards">${T.show([lp])}</div><div class="duo">${part(PARTS[1])}${part(PARTS[2])}</div></section>
          <section><p><b>4.</b> Транспортная задача задана следующей таблицей</p><div class="boards">${T.show([t])}</div><div class="duo">${part(PARTS[3])}${part(PARTS[4])}</div></section>
        </article>
        ${S.sent ? '' : '<div class="nav end"><button type="button" class="b1" data-act="send">Сдать работу</button><button type="button" class="b3" data-act="again">Другой вариант</button></div><div class="msg" role="status" data-warn></div>'}`;
      if (S.sent) el.querySelectorAll('.ans-f > .paper input').forEach(i => { i.readOnly = true; i.tabIndex = -1; });
      T.fitAll(el);
      const w = el.querySelector('[data-walk]');
      if (w) { const q = PARTS.find(x => x.id === S.open); T.trainer(w, { task: q.task, fixed: P[q.id], lvl: 1, plain: true }); }
    }
    let sure = false;
    el.addEventListener('click', e => {
      const t = e.target.closest('button');
      if (!t || t.closest('[data-walk]')) return;
      if (t.dataset.show) {
        S.open = S.open === t.dataset.show ? null : t.dataset.show; draw(); save();
        const b = el.querySelector(`[data-show="${t.dataset.show}"]`); b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'nearest' });
      } else if (t.dataset.act === 'again') { S = fresh(); sure = false; make(); draw(); save(); scrollTo({ top: 0 }); }
      else if (t.dataset.act === 'send') {
        const none = PARTS.filter(q => !Object.values(vals(q.id)).some(x => x.trim()));
        if (none.length && !sure) { sure = true; el.querySelector('[data-warn]').innerHTML = `<div class="hm">Пустые номера: ${none.map(q => q.n).join(', ')}. Нажми «Сдать работу» ещё раз, если так и нужно.</div>`; return; }
        S.sent = true; S.at = Date.now(); grade(); report(); draw(); save();
        T.pad.hide(); const r = el.querySelector('#result'); r.focus({ preventScroll: true }); scrollTo({ top: 0 });
      }
    });
    el.addEventListener('input', e => { const k = e.target.dataset.in, q = e.target.closest('[data-part]'); if (k && q && !S.sent && !e.target.closest('[data-walk]')) { vals(q.dataset.part)[k] = e.target.value; save(); } });
    el.addEventListener('change', e => {
      const i = e.target.dataset.tick;
      if (i === undefined) return;
      S.tick[+i] = e.target.checked; save(); report();
      el.querySelector('.pen').innerHTML = `${score()}<small>из ${MAX}</small>`; el.querySelector('#result h2').textContent = praise(score()); el.querySelector('[data-was]').textContent = growth();
    });
    const step = from => {
      const all = [...el.querySelectorAll('.ans-f > .paper input')], n = all[all.indexOf(from) + 1];
      if (n) n.focus(); else from.blur();
    };
    ['padnext', 'padcheck'].forEach(k => el.addEventListener(k, e => { if (!e.target.closest('[data-walk]')) step(e.target); }));
    el.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset.in && !S.sent) { e.preventDefault(); step(e.target); } });
    make(); draw(); save();
  };
  T.exam.parts = PARTS;
})(window.T);
