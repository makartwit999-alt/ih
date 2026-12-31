/* Пробный экзамен: новый вариант того же вида, ответы сдаются сразу все.
   Какие в нём задания и как выглядит лист, говорит T.course.exam. Теория бывает двух видов:
   check — ответ пишут на бумаге и оценивают сами по списку, test — утверждения «верно или неверно», их проверяет тренажёр. */
(T => {
  'use strict';
  const { tx, plural } = T, C = T.course.exam, PARTS = C.parts, MAX = T.course.full;
  const balls = n => plural(n, `${n} балл`, `${n} балла`, `${n} баллов`);

  T.exam = function (el, cfg) {
    const fresh = () => ({ seed: T.seed(), vals: {}, tick: [], says: {}, sent: false, open: null });
    let S = cfg.state && cfg.state.vals ? cfg.state : fresh(), P, B, test = [], res = {};
    const make = () => {
      const r = T.rng(S.seed);
      P = C.make(r);
      B = Object.fromEntries(PARTS.map(q => [q.id, T.tasks[q.task].build(P[q.id])]));
      if (C.test) test = pickTest(r);
      if (!S.says) S.says = {};
      if (S.sent) grade();
    };
    /* Верных и неверных утверждений примерно поровну, порядок случайный */
    const pickTest = r => {
      const n = C.test.size, list = C.test.bank(), yes = r.shuffle(list.filter(q => q[1])), no = r.shuffle(list.filter(q => !q[1])), k = r.int(3, n - 3);
      return r.shuffle([...yes.slice(0, k), ...no.slice(0, n - k)]);
    };
    const save = () => cfg.save(S);
    const vals = id => S.vals[id] || (S.vals[id] = {});
    const read = q => { const cells = B[q.id].final.boards.flatMap(T.cellsOf).filter(([, c]) => c.ask); return { cells, ...T.readCells(cells, vals(q.id)) }; };

    function grade() {
      res = {};
      for (const q of PARTS) {
        const f = B[q.id].final, { cells, got, bad, empty, odd } = read(q);
        const get = k => got.get(k), blank = cells.every(([k]) => !(vals(q.id)[k] || '').trim());
        const ok = !odd.length && !empty.length && (f.accept ? f.accept(get) : !bad.length);
        res[q.id] = { ok, blank, bad: odd.length ? odd : f.accept ? [] : bad.map(b => b[0]), why: blank ? 'Ответа нет.' : odd.length ? 'Выделенное не похоже на число.' : empty.length ? 'Заполнено не всё.' : ok ? '' : (f.wrong && f.wrong(get)) || 'Ответ не сходится.' };
      }
    }
    const theory = () => (C.test ? test.filter((q, i) => S.says[i] === q[1]).length : C.check.list().reduce((s, [, w], i) => s + (S.tick[i] ? w : 0), 0));
    /* Итог для истории попыток: что сошлось, что нет; пустые номера не считаются ошибкой */
    const report = () => { if (!S.at) S.at = Date.now(); cfg.onDone({ id: S.at, score: score(), theory: theory(), ok: PARTS.filter(q => res[q.id].ok).map(q => q.task), no: PARTS.filter(q => !res[q.id].ok && !res[q.id].blank).map(q => q.task) }); };
    const growth = () => { const was = cfg.before(S.at || Date.now()), n = score(); return was === null ? '' : n > was ? `В прошлый раз было ${was}, стало на ${n - was} больше.` : n === was ? 'В прошлый раз было столько же.' : `В прошлый раз было ${was}.`; };
    const praise = n => (n >= MAX * 0.85 ? 'Отличный результат' : n >= MAX / 2 ? 'Половина баллов уже есть' : 'Видно, с чего начать');
    const score = () => PARTS.reduce((s, q) => s + (res[q.id] && res[q.id].ok ? q.pts : 0), 0) + theory();

    const part = (id, given = '') => {
      const q = PARTS.find(x => x.id === id), b = B[id], r = S.sent ? res[id] : null, ctx = { uid: 'e' + id, touch: matchMedia('(pointer: coarse)').matches, doing: true, open: false, ok: new Set(), bad: new Set(r ? r.bad : []), vals: vals(id) };
      return `<div class="ans-f${given ? ' solo-f' : ''}" data-part="${id}"><p><b>${q.n}.</b> (${balls(q.pts)}) ${tx(typeof q.text === 'function' ? q.text(P[id]) : q.text)}.</p>${given}
        <div class="paper"><div class="boards">${b.final.boards.map(x => T.renderBoard(x, ctx)).join('')}</div></div>
        ${r ? `<div class="msg"><div class="${r.ok ? 'ok' : 'no'}">${r.ok ? `Верно, ${q.pts} из ${q.pts}.` : r.why}</div></div>
          <div class="nav"><button type="button" class="b2" data-show="${id}" aria-expanded="${S.open === id}">${S.open === id ? 'Скрыть разбор' : 'Разбор с этими числами'}</button>${r.ok ? '' : `<a class="b3" href="#${q.lesson}">Повторить тему</a>`}</div>
          ${S.open === id ? '<div class="pl" data-walk></div>' : ''}` : ''}</div>`;
    };
    /* Самопроверка: после сдачи отмечают, что есть на листе */
    const ticks = () => (S.sent ? `<fieldset class="tick"><legend>Отметь, что есть у тебя на листе</legend>${C.check.list().map(([x, w], i) => `<label><input type="checkbox" data-tick="${i}" ${S.tick[i] ? 'checked' : ''}><span>${tx(x)}</span><b>${w}</b></label>`).join('')}<p class="note">${C.check.note}</p></fieldset>` : `<p class="note">${C.check.wait}</p>`);
    /* Утверждения: после сдачи под каждым написано, верно ли это и почему */
    const says = () => `<ul class="yn">${test.map(([t, ok, why], i) => `<li><span>${tx(t)}${S.sent ? `<small class="${S.says[i] === ok ? 'ok' : 'no'}">${S.says[i] === ok ? 'Да, ' : S.says[i] === undefined ? 'Ответа нет. ' : 'Нет, '}${S.says[i] === undefined ? (ok ? 'Это верно. ' : 'Это неверно. ') : ok ? 'это верно. ' : 'это неверно. '}${tx(why)}</small>` : ''}</span><span class="seg" role="group" aria-label="Верно или неверно">${[true, false].map(a => `<button type="button" data-say="${i}" data-a="${a}" aria-pressed="${S.says[i] === a}"${S.sent ? ` class="${S.says[i] !== a ? '' : a === ok ? 'right' : 'wrong'}" disabled` : ''}>${a ? 'Верно' : 'Неверно'}</button>`).join('')}</span></li>`).join('')}</ul>`;
    function draw() {
      const sum = S.sent ? score() : 0;
      el.innerHTML = `
        ${S.sent ? `<div class="result" id="result" tabindex="-1"><p class="pen">${sum}<small>из ${MAX}</small></p><div><h2>${praise(sum)}</h2><p data-was>${growth()}</p>
          <p>${C.after}</p><div class="nav"><button type="button" class="b1" data-act="again">Новый вариант</button><a class="b2" href="#progress">Все результаты</a></div></div></div>` : ''}
        <article class="sheet long"><h2>Вариант №${100 + S.seed % 900}</h2>${C.sheet({ P, part, theory: C.test ? says() : ticks(), show: list => `<div class="boards">${T.show(list)}</div>` })}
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
      if (t.dataset.say !== undefined) {
        S.says[t.dataset.say] = t.dataset.a === 'true'; save();
        t.parentNode.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === t));
      } else if (t.dataset.show) {
        S.open = S.open === t.dataset.show ? null : t.dataset.show; draw(); save();
        const b = el.querySelector(`[data-show="${t.dataset.show}"]`); b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'nearest' });
      } else if (t.dataset.act === 'again') { S = fresh(); sure = false; make(); draw(); save(); scrollTo({ top: 0 }); }
      else if (t.dataset.act === 'send') {
        const none = [...(C.test && Object.keys(S.says).length < test.length ? ['1'] : []), ...PARTS.filter(q => read(q).empty.length).map(q => q.n)];
        if (none.length && !sure) { sure = true; el.querySelector('[data-warn]').innerHTML = `<div class="hm">Заполнено не всё: ${none.join(', ')}. Нажми «Сдать работу» ещё раз, если так и нужно.</div>`; return; }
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
