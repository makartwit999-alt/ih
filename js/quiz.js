/* Теория: готовый ответ, который учат, и зачёт по нему. Вопросы идут по одному, к каждому неверному ответу есть пояснение.
   cfg: list — вопросы, pass и fail — что сказать в конце, link — куда вернуться, onDone(сдано) */
(T => {
  'use strict';
  const { tx } = T;

  /* Три вида вопросов: один верный ответ, строчки по порядку, верно или нет */
  const one = (q, tell, ok, ...bad) => ({ type: 'one', q, tell, options: [{ t: ok, ok: true }, ...bad.map(([t, no]) => ({ t, no }))] });
  const order = (q, tell, ...lines) => ({ type: 'order', q, tell, lines });
  const yes = (q, tell, ...items) => ({ type: 'yes', q, tell, items });
  T.asking = { one, order, yes };

  /* Готовый ответ: крупно — что писать на листе, рядом — что это значит. Крупное можно спрятать и вспоминать по памяти.
     list: [заголовок, [абзацы] или готовая разметка, пояснение] */
  T.learn = list => `<p><button type="button" class="b2" data-hide aria-pressed="false">Спрятать текст и проверить себя</button></p>
    <div class="ans">${list.map(([t, w, m]) => `<section><h3>${t}</h3><div class="wr" data-open><div>${Array.isArray(w) ? w.map(x => `<p>${tx(x)}</p>`).join('') : w}</div></div><p class="mean">${tx(m)}</p></section>`).join('')}</div>`;
  T.bindLearn = root => {
    const b = root.querySelector('[data-hide]'), box = root.querySelector('.ans');
    const cover = (w, on) => {
      w.classList.toggle('shut', on);
      w.firstElementChild.inert = on;
      const old = w.querySelector(':scope > button'); if (old) old.remove();
      if (on) w.insertAdjacentHTML('beforeend', '<button type="button">Показать</button>');
    };
    b.addEventListener('click', () => {
      const on = b.getAttribute('aria-pressed') !== 'true';
      b.setAttribute('aria-pressed', on); b.textContent = on ? 'Показать весь текст' : 'Спрятать текст и проверить себя';
      box.querySelectorAll('.wr').forEach(w => cover(w, on));
    });
    box.addEventListener('click', e => { const t = e.target.closest('.wr > button'); if (t) cover(t.parentNode, false); });
  };

  T.quiz = (el, cfg) => {
    const r = T.rng(T.seed()), QUIZ = cfg.list, n = QUIZ.length;
    let i = 0, wrong = 0, clean = true, view, done = false;
    const setup = () => {
      const q = QUIZ[i];
      clean = true; done = false;
      view = q.type === 'one' ? r.shuffle(q.options).map(o => ({ ...o })) : q.type === 'order' ? r.shuffle(q.lines.map((t, k) => ({ t, k }))) : q.items.map(([t, ok, why]) => ({ t, ok, why }));
      view.got = 0;
    };
    const slip = () => { if (clean) { clean = false; wrong++; } };
    const draw = (msg = '') => {
      const q = QUIZ[i];
      const body = q.type === 'one' ? `<div class="opts col">${view.map((o, k) => `<button type="button" data-o="${k}" class="${done && o.ok ? 'right' : o.hit ? 'wrong' : done ? 'off' : ''}" ${done || o.hit ? 'disabled' : ''}>${tx(o.t)}</button>`).join('')}</div>`
        : q.type === 'order' ? `<ol class="got">${view.filter(o => o.k < view.got).sort((a, b) => a.k - b.k).map(o => `<li>${tx(o.t)}</li>`).join('')}</ol>${done ? '' : `<p class="ask">${view.got ? 'Что дальше?' : 'Нажимай на строчки по порядку.'}</p>`}<div class="opts col">${view.map((o, k) => (o.k < view.got ? '' : `<button type="button" data-o="${k}">${tx(o.t)}</button>`)).join('')}</div>`
        : `<ul class="yn">${view.map((o, k) => `<li><span>${tx(o.t)}</span><span class="seg" role="group" aria-label="Верно или нет">${[true, false].map(a => `<button type="button" data-o="${k}" data-a="${a}" aria-pressed="${o.done === a}" class="${o.done === a ? 'right' : o.hit === a ? 'wrong' : ''}" ${o.done !== undefined || o.hit === a ? 'disabled' : ''}>${a ? 'Да' : 'Нет'}</button>`).join('')}</span></li>`).join('')}</ul>`;
      el.innerHTML = `<div class="pl-top"><p class="cnt">Вопрос ${i + 1} из ${n}</p></div><p class="qq">${tx(q.q)}</p>${body}
        <div class="msg" role="status">${msg}</div>${done ? `<p class="after">${tx(q.tell)}</p>${(q.type === 'one' ? q.options.filter(o => !o.ok).map(o => [`Почему не «${o.t}»?`, o.no]) : q.type === 'yes' ? view.map(o => [`${o.t} — ${o.ok ? 'да' : 'нет'}.`, o.why]) : []).map(([a, b]) => `<p class="not"><b>${tx(a)}</b> ${tx(b)}</p>`).join('')}<div class="nav"><button type="button" class="b1" data-next>${i < n - 1 ? 'Дальше' : 'Узнать результат'}</button></div>` : ''}`;
      if (done) el.querySelector('[data-next]').focus({ preventScroll: true });
    };
    const finish = () => {
      const right = n - wrong, pass = wrong <= 1, note = cfg.onDone(pass, right, n);
      el.innerHTML = `<div class="done"><p class="big">${right} из ${n} с первого раза</p><p>${pass ? cfg.pass : cfg.fail}</p>
        <div class="nav">${note && note.next ? `<a class="b1" href="#${note.next.id}">Дальше: ${T.esc(note.next.title)}</a>` : ''}<button type="button" class="${pass ? 'b2' : 'b1'}" data-again>Пройти ещё раз</button>${cfg.link ? `<a class="b2" href="#${cfg.link[0]}">${cfg.link[1]}</a>` : ''}</div></div>`;
    };
    el.addEventListener('click', e => {
      const t = e.target.closest('button');
      if (!t) return;
      if (t.dataset.again !== undefined) { i = 0; wrong = 0; setup(); return draw(); }
      if (t.dataset.next !== undefined) { if (i < n - 1) { i++; setup(); return draw(); } return finish(); }
      if (t.dataset.o === undefined || done) return;
      const q = QUIZ[i], o = view[+t.dataset.o];
      const ok = m => `<p class="ok">${m}</p>`, no = m => `<p class="no">${tx(m)}</p>`;
      if (q.type === 'one') { if (o.ok) { done = true; return draw(ok('Верно!')); } o.hit = true; slip(); return draw(no(o.no)); }
      if (q.type === 'order') {
        if (o.k !== view.got) { slip(); return draw(no(view.got ? 'Не эта строчка. Подумай, что следует прямо из предыдущей.' : T.course.chain.first)); }
        view.got++;
        if (view.got === view.length) { done = true; return draw(ok(T.course.chain.done)); }
        return draw();
      }
      const a = t.dataset.a === 'true';
      if (a !== o.ok) { o.hit = a; slip(); return draw(no(`${a ? 'Нет.' : 'Это как раз верно.'} ${o.why}`)); }
      o.done = a;
      if (view.every(x => x.done !== undefined)) { done = true; return draw(ok('Верно!')); }
      draw();
    });
    setup(); draw();
  };
})(window.T);
