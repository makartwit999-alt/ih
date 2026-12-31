/* Общее для живых рисунков: ручки, за которые можно покрутить, и перерисовка при смене ширины */
(T => {
  'use strict';
  const dec = x => String(Math.round(x * 100) / 100).replace('.', ',').replace('-', '−');
  const int = x => String(x).replace('-', '−');
  const observers = new WeakMap();
  /* Перерисовать при смене ширины */
  const live = (box, draw) => {
    draw();
    let w = box.clientWidth;
    const ro = new ResizeObserver(() => { if (box.clientWidth !== w) { w = box.clientWidth; draw(); } });
    ro.observe(box); observers.set(box, ro);
  };
  const range = (id, label, min, max, step, val) => `<label class="rg" for="${id}"><span>${label}</span><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}"></label>`;
  const stepper = (id, label, val) => `<div class="stp"><span id="${id}-l">${label}</span><button type="button" data-d="-1" aria-label="Меньше">−</button><output id="${id}" aria-labelledby="${id}-l">${val}</output><button type="button" data-d="1" aria-label="Больше">+</button></div>`;
  const bindStep = (el, id, get, set) => el.querySelector('#' + id).parentNode.addEventListener('click', e => { const b = e.target.closest('[data-d]'); if (b) set(get() + +b.dataset.d); });
  T.figkit = { dec, int, live, range, stepper, bindStep, observers };
  T.figures = {};
})(window.T);
