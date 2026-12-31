/* Общие для всех тренажёров проверки в браузере: путь ученика, теория и экзамен, живые рисунки, клавиатура, сохранение.
   D — чем тренажёры отличаются: номера уроков, задачи, порядок тем. Лежит в ui-math.js и ui-micro.js.
   journey, rest и turn выполняются внутри страницы, поэтому берут всё нужное только из неё и из D */
'use strict';
module.exports = URL => {
/* Путь ученика: от первой кнопки до пройденного урока, потом прогресс, повторение и порядок «Мало времени» */
const journey = async D => {
  const { $, $$, T, bad, fail, tick, to, wide, tiny, small, junk, saved, work } = (window.L = window.L || (0, eval)('(' + window.LIB + ')')());
  const G = T.progress, N = T.lessons.length, FULL = T.course.full, here = () => location.hash.slice(1), clean = s => s.replace(/\s+/g, ' ').trim(), text = q => { const n = $(q); return n ? clean(n.textContent) : ''; };
  const is = (what, got, want) => { if (want instanceof RegExp ? !want.test(got) : got !== want) fail(`${what}: «${got}», ждали «${want}»`); };
  const click = async (what, q, hash) => { const n = $(q); if (!n) return fail(`${what}: на #${here()} нет ${q}`); n.click(); await tick(); await tick(); if (hash) is(what, here(), hash); };
  const look = where => { wide(where); tiny(where); small(where); junk(where); };
  const lesson = id => T.lessonById[id], title = l => T.plain(T.tx(l.title)), step = () => text('.steps [aria-current="step"] b'), marks = () => $$('.steps .no').map(n => n.textContent).join('');
  const again = l => { $('[data-act="again"]').click(); work(l, 0); };
  const [one, two] = T.lessons, need = G.need(one.tasks[0]), topic = one.topic, lessons = T.plural(N, 'урок', 'урока', 'уроков');

  /* Новичок: большая обложка, три пункта «как учиться», одна кнопка */
  await to('start');
  is('Новичок, пунктов «как учиться»', $$('.how li').length, 3); is('Новичок, пометка', text('.here .pen'), 'начни здесь'); is('Новичок, полоска', $('#bar').children.length, 0);
  await click('Первая кнопка', '#go a', one.id); is('Ступень', step(), 'Объяснение'); is('Ступени', marks(), '123'); look('объяснение');
  await click('Из объяснения', '.end .b1', `${one.id}-see`); is('Ступень', step(), 'Разбор'); is('Ступени', marks(), '✓✓3'); look('разбор');
  await click('Из разбора', '.pl .nav a.b1', `${one.id}-do`); is('Ступень', step(), 'Примеры'); is('Цель', text('.goal'), `Реши ${need} примера без подсказок0 из ${need}`);
  /* С подсказкой пример не идёт в зачёт, и об этом сказано сразу */
  $('[data-act="hint"]').click(); is('Первая подсказка', text('.msg'), /В зачёт этот пример уже не пойдёт/);
  work(one, 0); is('Итог с подсказкой', text('.done .big'), 'Решено с помощью'); is('Зачёт с подсказкой', G.sum(one)[0], 0); look('решено с помощью');
  for (let k = 1; k <= need; k++) {
    again(one);
    is(`Итог ${k}`, text('.done'), k < need ? new RegExp(`Засчитано ${k} из ${need}`) : new RegExp(`Урок пройден!.*${topic.title}: 1 урок из ${T.lessons.filter(l => l.topic === topic).length}`)); is(`Цель ${k}`, text('.goal'), k < need ? new RegExp(`${k} из ${need}$`) : /^Урок пройден/);
  }
  is('Ступени', marks(), '✓✓✓'); look('урок пройден');
  await click('Следующий урок', '.done a.b1', two.id);
  /* Вернулся: короткая обложка, видно место и сколько пройдено; заглянуть вперёд можно, не потеряв места */
  for (const peek of ['', D.peek]) {
    if (peek) await to(peek);
    await to('start');
    is('Приветствие', text('#say'), `С возвращением! Пройден 1 урок из ${N}.`); is('Место', text('.here'), `${title(two)}ты здесь`); is('Как учиться', $$('.how').length, 0);
    is('Закрашено уроков', $$('.stops details .cell.done').length, 1); is('Закрашено в полоске', $$('#bar .on').length, 1); is('Кнопка', $('#go a').hash, `#${two.id}`);
  }
  look('главная');
  /* Бросил посреди примеров — кнопка ведёт обратно к примерам, и числа те же */
  await to(`${two.id}-see`); await to(`${two.id}-do`); const seed = saved().W[`${two.id}/0`].seed; await to('start'); is('Кнопка посреди примеров', $('#go a').hash, `#${two.id}-do`);
  await click('Продолжить', '#go a', `${two.id}-do`); is('Те же числа', saved().W[`${two.id}/0`].seed, seed);

  /* Урок с двумя задачами: из первой сразу во вторую */
  const pair = T.lessons.find(l => l.tasks.length > 1);
  if (pair) {
    await to(`${pair.id}-do-1`); is('Вкладок', $$('.tabs a').length, pair.tasks.length);
    for (let k = 0; k < G.need(pair.tasks[0]); k++) if (k) again(pair); else work(pair, 0);
    is('Первая задача зачтена', text('.done'), /В уроке осталась ещё одна/); await click('Вторая задача', '.done a.b1', `${pair.id}-see-2`); look('вторая задача');
  }

  /* Остальное засчитываем сразу и решаем задание целиком: баллы, билет, полоски */
  const give = ids => { ids.forEach(id => { const l = lesson(id); if (l.tasks.length) l.tasks.forEach(x => { G.P.solved[G.keyOf(x)] = G.need(x); }); else G.pass(id); }); G.save(); };
  const whole = lesson(D.whole), pts = whole.exam;
  give(D.before);
  await to(`${whole.id}-do`); for (let k = 0; k < G.need(whole.tasks[0]); k++) if (k) again(whole); else work(whole, 0);
  is('Задание целиком', text('.done'), new RegExp(`Плюс ${T.plural(pts, `${pts} балл`, `${pts} балла`, `${pts} баллов`)}!.*Теперь у тебя ${pts} из ${FULL}`));
  await to('progress'); look('прогресс');
  is('Полоски', text('.bars'), new RegExp(`^Уроки${D.before.length + 2} из ${N} ?Баллы${pts} из ${FULL}$`)); is('Билет', text('.score'), `${pts} из ${FULL}`); is('Отметок на билете', $$('.sheet .item .pen').length, 1); is('Клеток с баллами', $$('.bars > div:last-child .on').length, pts);
  is('Сегодня', $('.day.now').querySelector('[aria-hidden]').textContent, String(G.P.days[G.day(new Date())])); is('Повторить нечего', $$('.again li').length, 0);
  /* Понадобилась подсказка в пройденном уроке — он просится на повторение; решился чисто — уходит */
  await to(`${whole.id}-do`); $('[data-act="again"]').click(); $('[data-act="hint"]').click(); work(whole, 0);
  await to('progress'); is('Что повторить', text('.again'), `${title(whole)}в последний раз понадобилась подсказка`); look('повторение');
  await click('Повторяем', '.again a', `${whole.id}-do`); again(whole); await to('progress'); is('После повторения', $$('.again li').length, 0);

  /* Мало времени: темы переставлены, «дальше» ведёт к самой выгодной нетронутой */
  const order = () => $$('.stops h3').map(n => n.textContent).join(', '), { from, usual, quick } = D.next;
  await to('start'); const was = order(); is('Дальше по порядку', G.nextOf(lesson(from)).id, usual);
  await click('Мало времени', '[data-fast="1"]'); is('Порядок тем', order(), D.order); look('мало времени');
  is('Дальше, когда мало времени', G.nextOf(lesson(from)).id, quick); is('Запомнилось', saved().P.fast.on, 1);
  give(T.lessons.filter(l => !l.extra).map(l => l.id)); await to('progress'); await to('start'); is('Главное пройдено', text('#go'), 'Пробный экзамен'); is('Баллы', text('#say'), new RegExp(`${FULL} баллов из ${FULL}`));
  await click('По порядку', '[data-fast="0"]'); is('Порядок тем', order(), was); is('Дополнительные уроки', text('#go'), /^Продолжить: /);
  give(T.lessons.map(l => l.id)); await to('progress'); await to('start'); is('Всё пройдено', text('#say'), `Пройдены все ${N} ${lessons}. Осталось проверить себя!`); is('Выбор порядка не нужен', $$('[data-fast]').length, 0); look('всё пройдено');
  return { bad, note: 'путь новичка, прогресс, повторение, порядок тем' };
};

/* Приветствие, теория, пробный экзамен и его история */
const rest = async D => {
  const { $, $$, T, bad, fail, to, wide, clip, junk, saved, put, txt, tick } = (window.L = window.L || (0, eval)('(' + window.LIB + ')')());
  const C = T.course.exam, FULL = T.course.full, TH = T.course.theory, [learn, blocks] = D.learn, quiz = T.lessons.find(l => l.kind === 'quiz').id;
  /* Приветствие: новичку одно, вернувшемуся другое, в уроках его нет */
  const hello = (when, say, btn, hash) => {
    const said = $('#say').textContent, a = $('#go a');
    if (!said.startsWith(say) || !a || !a.textContent.startsWith(btn) || a.hash !== hash) fail(`Приветствие, ${when}: «${said}», кнопка «${a && a.textContent}» ведёт на ${a && a.hash}`);
    if (!$('.hello .seal').getBoundingClientRect().width || !$('.hello .word').getBoundingClientRect().width) fail(`Приветствие, ${when}: логотипа не видно`);
  };
  await to('start'); hello('первый раз', 'Привет!', 'Начать с нуля', '#' + T.lessons[0].id);
  await to(learn);
  if ($('.hello').getClientRects().length) fail('Приветствие видно в уроке');
  $('[data-hide]').click();
  if ($$('.wr.shut').length !== blocks) fail(`Теория: спрятано блоков ${$$('.wr.shut').length}`);
  $('.wr > button').click();
  if ($$('.wr.shut').length !== blocks - 1) fail('Теория: блок не открылся');
  await to(quiz);
  for (let pass = 0; pass < 2; pass++) {
    for (let q = 0; q < T.theory.quiz.list.length; q++) {
      for (let k = 0; k < 60 && !$('[data-next]'); k++) {
        const list = $$('[data-quiz] [data-o]:not(:disabled)');
        list[k % list.length].click();
      }
      if (!$('[data-next]')) { fail(`Теория: вопрос ${q + 1} не решается перебором`); break; }
      wide(`${quiz} вопрос ${q + 1}`); junk(`${quiz} вопрос ${q + 1}`);
      if (!$('.got') && !$('.not')) fail(`Теория: вопрос ${q + 1} не говорит, почему не остальные ответы`);
      $('[data-next]').click();
    }
    if (!$('.pl .done')) fail('Теория: нет итога');
    $('[data-again]').click();
  }

  /* Три попытки: дважды всё верно, потом один номер из всех и половина утверждений */
  const parts = C.parts, one = parts.find(q => q.id === D.one), half = C.test ? TH / 2 : TH, got = n => parseInt($('.result .pen').textContent, 10) === n;
  const grew = ['', 'В прошлый раз было столько же.', `В прошлый раз было ${FULL}.`];
  for (let round = 0; round < 3; round++) {
    await to('exam'); await tick();
    if (round) $('[data-act="again"]').click();
    const P = C.make(T.rng(saved().W.exam.seed)), last = round === 2;
    for (const q of parts) {
      if (last && q !== one) continue;
      T.tasks[q.task].build(P[q.id]).final.boards.flatMap(T.cellsOf).filter(([, c]) => c.ask).forEach(([k, c]) => put($(`[data-part="${q.id}"] input[data-in="${k}"]`), txt(c.v)));
    }
    const flat = s => s.replace(/\s+/g, ' ').trim();
    if (C.test) $$('.yn li').forEach((li, i) => {
      const q = C.test.bank().find(x => flat(T.plain(T.tx(x[0]))) === flat(li.firstElementChild.textContent));
      if (!q) return fail(`Экзамен: утверждения «${li.textContent.slice(0, 40)}» нет в списке`);
      li.querySelector(`[data-a="${last && i >= half ? !q[1] : q[1]}"]`).click();
    });
    wide('экзамен');
    $('[data-act="send"]').click();
    if (last) { const w = $('[data-warn]').textContent, list = parts.filter(q => q !== one).map(q => q.n).join(', '); if (!w.includes(`Заполнено не всё: ${list}.`)) fail(`Экзамен, предупреждение о пустых номерах: «${w}»`); $('[data-act="send"]').click(); }
    wide('экзамен после сдачи'); clip('экзамен после сдачи');
    const sum = last ? one.pts : FULL - TH;
    if (C.test) {
      const said = [$$('.yn small.ok').length, $$('.yn .right').length, $$('.yn .wrong').length].join();
      if (said !== (last ? [half, half, TH - half] : [TH, TH, 0]).join()) fail(`Экзамен, отметки у утверждений: ${said}`);
    } else {
      if (!got(sum)) fail(`Экзамен: ${$('.result .pen').textContent}, ждали ${sum}. ${$$('.ans-f .no').map(x => x.textContent).join(' / ')}`);
      $$('[data-tick]').forEach(c => c.click());
    }
    if (!got(sum + (last ? half : TH))) fail(`Экзамен с теорией: ${$('.result .pen').textContent}. ${$$('.ans-f .no').map(x => x.textContent).join(' / ')}`);
    if ($('[data-was]').textContent !== grew[round]) fail(`Экзамен ${round + 1}, сравнение с прошлым: «${$('[data-was]').textContent}»`);
    for (const q of parts) { $(`[data-show="${q.id}"]`).click(); if (!$('[data-walk] h4')) fail(`Экзамен: разбор ${q.id} не открылся`); wide(`экзамен, разбор ${q.id}`); }
  }
  /* Все попытки видны на странице прогресса, новые сверху; пустые номера ошибкой не считаются */
  await to('progress'); wide('история экзаменов'); junk('история экзаменов');
  const log = $$('.exams li').map(n => [n.querySelector('b').textContent, n.querySelector('small').textContent].join(', ')).join(' | ');
  const line = (s, list, th) => `${s} из ${FULL}, верно: ${list.map(q => q.n).join(', ')}, теория ${th} из ${TH}`, best = line(FULL, parts, TH);
  if (log !== [line(one.pts + half, [one], half), best, best].join(' | ')) fail(`История экзаменов: ${log}`);
  if ($$('.again li').length) fail('Пустые номера экзамена попали в «Что повторить»');
  await to('start');
  hello('после уроков', 'С возвращением! Продолжим', 'Продолжить: ', '#' + quiz);
  if (!document.body.innerText.includes(`Лучший результат: ${FULL}`)) fail('Главная: нет лучшего результата');
  return { bad, note: 'приветствие, теория, экзамен и его история' };
};

/* Экранная клавиатура: решаем настоящими касаниями, как на телефоне */
const taps = async (p, D) => {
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
    await type(D.type); if (await value() !== D.type) fail(`${id}: набрано «${await value()}» вместо ${D.type}`);
    for (let k = 0; k < D.type.length; k++) await key('⌫');
    if (await value() !== '') fail(`${id}: стирание не работает, осталось «${await value()}»`);
    const list = await answers(id, i, solo);
    for (let k = 0; k < list.length; k++) { await seen(`${id}, поле ${k + 1}`); await type(list[k]); cells++; if (k < list.length - 1) await key('→'); }
    await key('✓');
    if (!/Верно!|без единой ошибки/.test(await p.locator('.pl').innerText())) fail(`${id}: верный ответ не принят: ${await p.locator('.msg').innerText()}`);
    if (await p.locator('.pad').isVisible()) fail(`${id}: клавиатура осталась после ответа`);
  };
  for (const at of D.pad) await go(...at);
  /* Кнопка под открытой клавиатурой срабатывает с первого касания */
  await p.evaluate(() => { location.hash = '#exam'; }); await p.waitForSelector('[data-exam] input'); await p.locator('[data-exam] input').first().tap(); await type('5');
  await p.locator('[data-act="send"]').tap(); await p.waitForTimeout(200);
  if (!/Заполнено не всё/.test(await p.locator('[data-exam]').innerText())) fail('Экзамен: «Сдать работу» не сработала с первого касания');
  return { bad, note: `клавиатура, заполнено полей ${cells}` };
};

/* Сохранение: испорченная запись, две копии, две вкладки и личное хранилище страницы */
const store = async (p, D) => {
  const bad = [], is = (what, got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) bad.push(`${what}: ${JSON.stringify(got)}, ждали ${JSON.stringify(want)}`); };
  const [KEY, N, hello, LAST] = await p.evaluate(() => [window.T.course.key, window.T.lessons.length, window.T.plain(window.T.course.hello), window.T.lessons.filter(l => l.kind).map(l => l.id)]);
  const open = async (text, hash = '', init) => {
    const q = await p.context().newPage(); q.on('pageerror', e => bad.push(`Ошибка в консоли: ${e.message}`));
    if (init) await q.addInitScript(init.fn, init.arg);
    await q.addInitScript(([k, s]) => { if (!sessionStorage.getItem('set')) { sessionStorage.setItem('set', '1'); localStorage.setItem(k, s); } }, [KEY, text]);
    await q.goto(URL + hash); await q.waitForTimeout(100); return q;
  };
  const say = async q => (await q.locator('#say').innerText()).replace(/\s+/g, ' '), done = q => q.locator('.stops details .cell.done').count(), P = q => q.evaluate(k => JSON.parse(localStorage.getItem(k)).P, KEY);
  if (D.old) await D.old({ is, open, say, done }); // запись, оставшаяся от прошлой версии этого тренажёра
  /* Испорченная запись не мешает начать */
  const [x, y, z] = D.keys; let q; // задачи первых трёх уроков
  for (const text of [`{"P":{"solved":{"__proto__":5,"${x}":"x","${y}":-2},"days":null,"log":{"${y}":null},"tries":7,"last":"нет такого"},"W":null}`, '{"P":null}', 'не запись', '[]']) { q = await open(text); is(`Испорченная запись ${text.slice(0, 20)}`, [await say(q), await done(q)], [hello.replace(/\s+/g, ' '), 0]); await q.close(); }
  /* Две копии с разных устройств: счётчики берут больший, у записей побеждает свежая, порядок склейки не важен */
  const a = { solved: { [x]: 3, [y]: 1 }, seen: { [x]: 1 }, days: { '2026-01-01': 4, '2026-01-02': 1 }, log: { [x]: { t: 10, e: 0, h: 1 } }, tries: { 100: { t: 100, s: 5, th: 0, ok: '' } }, fast: { t: 5, on: 1 }, best: 5, exams: 1, last: 'base-2', at: 20 };
  const b = { solved: { [y]: 5, [z]: 2 }, seen: { [y]: 1 }, days: { '2026-01-02': 6 }, log: { [x]: { t: 11, e: 0, h: 0 } }, tries: { 100: { t: 120, s: 9, th: 4, ok: '' }, 200: { t: 200, s: 13, th: 8, ok: x } }, fast: { t: 9, on: 0 }, best: 13, exams: 2, last: 'base-3', at: 30 };
  const want = { solved: { [x]: 3, [y]: 5, [z]: 2 }, seen: { [x]: 1, [y]: 1 }, days: { '2026-01-01': 4, '2026-01-02': 6 }, log: { [x]: { t: 11, e: 0, h: 0 } }, tries: { 100: { t: 120, s: 9, th: 4, ok: '' }, 200: { t: 200, s: 13, th: 8, ok: x } }, fast: { t: 9, on: 0 }, best: 13, exams: 2, last: 'base-3', at: 30 };
  const sort = o => (o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).sort(([u], [v]) => (u < v ? -1 : 1)).map(([k, v]) => [k, sort(v)])) : o);
  for (const [n, u, v] of [['Склейка', a, b], ['Склейка наоборот', b, a]]) is(n, sort(await p.evaluate(([g, h]) => { window.T.progress.open({ P: g }, { P: h }); return window.T.progress.P; }, [u, v])), sort(want));
  /* Две вкладки: ни одна не затирает другую, и открытая главная обновляется сама */
  q = await open('{}'); const two = await p.context().newPage(); await two.goto(URL); await two.waitForTimeout(100);
  const pass = (tab, id) => tab.evaluate(l => { const G = window.T.progress; G.at(window.T.lessonById[l]); G.pass(l); G.save(); }, id);
  await pass(q, LAST[0]); await two.waitForTimeout(150); is('Две вкладки, вторая узнала о первой', await say(two), `С возвращением! Пройден 1 урок из ${N}.`);
  await two.evaluate(() => { window.T.progress.P.solved = {}; }); await pass(two, LAST[1]);
  is('Две вкладки, записано', sort((await P(q)).solved), sort({ [LAST[1]]: 1, [LAST[0]]: 1 })); await two.close(); await q.close();
  /* Личное хранилище: копия с другого устройства появляется на странице, общая отправляется обратно */
  const fake = { arg: b, fn: other => {
    window.SENT = [];
    window.claude = { use: async n => (n === 'user' ? { id: async () => 'u1' } : { doc: where => ({ onSnapshot(cb) { setTimeout(() => cb({ exists: true, data: () => other, metadata: { fromCache: false } }), 0); }, set: async v => { window.SENT.push([where, v]); } }) }) };
  } };
  q = await open(JSON.stringify({ P: a, W: {} }), '', fake); await q.waitForFunction(() => window.SENT.length > 0);
  const sent = await q.evaluate(() => window.SENT[0]);
  is('Хранилище, куда', sent[0], 'data/users/u1/progress'); is('Хранилище, что', sort(sent[1]), sort(want)); is('Хранилище, в браузере', sort(await P(q)), sort(want));
  is('Хранилище, приветствие', await say(q), `С возвращением! Пройдено 2 урока из ${N}.`); is('Хранилище, подпись', await q.locator('#saved').innerText(), 'Прогресс сохраняется в твоём аккаунте Claude, его видишь только ты.');
  is('Хранилище, порядок тем', await q.locator('[data-fast="0"]').getAttribute('aria-pressed'), 'true'); await q.close();
  return { bad, note: 'испорченная запись, две копии, две вкладки, личное хранилище' };
};

/* Живые рисунки: крутим все ручки до упора и нажимаем все кнопки. Подписи не вылезают, не ложатся друг на друга, в словах нет мусора */
const turn = async () => {
  const { $$, T, bad, fail, to, wide, junk, drawn } = (window.L = window.L || (0, eval)('(' + window.LIB + ')')());
  let states = 0, figs = 0;
  const look = (where, fig) => {
    states++; wide(where); junk(where);
    if (!fig.innerText.trim()) fail(`${where}: рисунок без слов`);
    drawn(where, fig);
  };
  /* Ползунки — по всем делениям, кнопки «меньше» и «больше» — до упора в обе стороны */
  const handles = (where, fig) => {
    look(where, fig);
    fig.querySelectorAll('input[type="range"]').forEach(x => {
      const was = x.value;
      for (let v = +x.min; v <= +x.max; v += +x.step || 1) { x.value = v; x.dispatchEvent(new Event('input', { bubbles: true })); look(`${where}, ${x.id} = ${x.value}`, fig); }
      x.value = was; x.dispatchEvent(new Event('input', { bubbles: true }));
    });
    fig.querySelectorAll('.stp').forEach(s => {
      const now = () => s.querySelector('output').textContent;
      for (const d of [-1, 1]) for (let k = 0, old = null; k < 40 && now() !== old; k++) { old = now(); s.querySelector(`[data-d="${d}"]`).click(); look(`${where}, ${s.querySelector('output').id} = ${now()}`, fig); }
    });
  };
  for (const l of T.lessons) {
    await to(l.id);
    for (const fig of $$('[data-figure]')) {
      const where = `${l.id}, рисунок ${fig.dataset.figure}`, n = fig.querySelectorAll('.opts button, .seg button').length;
      figs++; handles(where, fig);
      for (let k = 0; k < n; k++) { fig.querySelectorAll('.opts button, .seg button')[k].click(); handles(`${where}, кнопка ${k + 1}`, fig); }
    }
  }
  /* Рисунки к шагам задач: числа каждый раз другие, поэтому пробуем много */
  await to('notes'); // здесь ничего живого нет
  const box = document.createElement('div'), width = Math.min(760, innerWidth - 40);
  box.className = 'fig'; box.style.width = `${width}px`; $$('#page')[0].append(box);
  let steps = 0;
  for (const [id, t] of Object.entries(T.tasks)) for (let lvl = 0; lvl < (t.levels ? t.levels.length : 1); lvl++) for (let k = 0; k < 40; k++) {
    const r = T.rng(k * 7919 + lvl * 13 + 1);
    t.build(t.make(r, lvl)).steps.forEach((s, i) => {
      if (!s.figure) return;
      box.innerHTML = ''; T.figures[s.figure.type](box, s.figure); steps++; drawn(`${id}, уровень ${lvl}, пример ${k}, шаг ${i + 1}`, box);
    });
  }
  return { bad, note: `живых рисунков ${figs}, положений ${states}, рисунков к шагам ${steps}` };
};

return { journey, rest, turn, taps, store };
};
