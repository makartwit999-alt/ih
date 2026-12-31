/* Прогресс: что решено, когда занимался, где ошибался, как сдавал пробные экзамены.
   Счётчики только растут, а у записей со временем побеждает свежая, поэтому копии с разных устройств легко склеить. */
(T => {
  'use strict';
  const KEY = T.course.key, ID = /^[\w-]{1,24}$/;
  const empty = () => ({
    solved: {}, // сколько примеров решено без подсказок, по задачам
    seen: {},   // прочитано объяснение (урок) и просмотрен разбор (задача)
    days: {},   // сколько задач решено за день: '2026-12-31': 5
    log: {},    // последнее решение каждой задачи: t — когда, e — ошибок, h — подсказок, x — не вышло на экзамене
    tries: {},  // пробные экзамены: s — баллы, th — из них за теорию, ok — что сошлось
    fast: {},   // порядок тем «мало времени»: on и когда выбран
    best: 0, exams: 0, last: null, at: 0,
  });
  let P = empty(), W = {}, stored = true;

  /* ---------- Склейка двух копий ---------- */
  const num = x => (Number.isFinite(+x) && +x > 0 ? +x : 0);
  const most = (a, b) => { const out = { ...a }; for (const [k, n] of Object.entries(b || {})) if (ID.test(k) && num(n)) out[k] = Math.max(out[k] || 0, num(n)); return out; };
  const fresh = (a, b) => { const out = { ...a }; for (const [k, r] of Object.entries(b || {})) if (ID.test(k) && r && num(r.t) > (out[k] ? out[k].t : 0)) out[k] = r; return out; };
  const tail = (o, n) => { const k = Object.keys(o).sort(); return k.length > n ? Object.fromEntries(k.slice(-n).map(x => [x, o[x]])) : o; };
  const merge = (a, b) => {
    if (!b || typeof b !== 'object') return a;
    const out = { ...a, solved: most(a.solved, b.solved), seen: most(a.seen, b.seen), days: tail(most(a.days, b.days), 60), log: fresh(a.log, b.log), tries: tail(fresh(a.tries, b.tries), 20) };
    out.best = Math.max(a.best, num(b.best)); out.exams = Math.max(a.exams, num(b.exams));
    if (b.fast && num(b.fast.t) > num(a.fast.t)) out.fast = { t: num(b.fast.t), on: b.fast.on ? 1 : 0 };
    if (num(b.at) > a.at && T.lessonById[b.last]) { out.at = num(b.at); out.last = b.last; }
    return out;
  };
  /* Одинаковые копии дают одинаковую строку, в каком бы порядке ни лежали поля */
  const flat = o => JSON.stringify(o, (k, v) => (v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).sort(([x], [y]) => (x < y ? -1 : 1))) : v));

  /* ---------- Где хранится ---------- */
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { stored = false; return {}; } };
  const join = () => { const before = flat(P); P = merge(P, load().P); return flat(P) !== before; }; // что успела записать другая вкладка
  const keep = () => { join(); try { localStorage.setItem(KEY, JSON.stringify({ P, W })); } catch (e) { stored = false; } };
  /* Копия в личном хранилище страницы: чтобы продолжить с другого устройства */
  const cloud = (() => {
    let ref = null, ready = false, busy = false, again = false, known = '';
    const push = async () => {
      if (!ready) return;
      if (busy) { again = true; return; }
      const now = JSON.parse(JSON.stringify(P)), key = flat(now);
      if (key === known) return;
      busy = true;
      try { await ref.set(now); known = key; } catch (e) { if (e && e.code !== 'unavailable') ready = false; }
      busy = false;
      if (again) { again = false; push(); }
    };
    const start = async changed => {
      if (!window.claude || !claude.use) return;
      try {
        const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]), id = db && user && await user.id();
        if (!id) return;
        ref = db.doc(`data/users/${id}/progress`);
        ref.onSnapshot(s => {
          const before = flat(P);
          if (s.exists) { P = merge(P, s.data()); if (!s.metadata.fromCache) known = flat(s.data()); }
          const other = flat(P) !== before;
          if (other) keep();
          const first = !s.metadata.fromCache && !ready;
          if (first) { ready = true; setTimeout(push, 0); }
          if (other || first) changed(other);
        }, () => { ready = false; changed(false); });
      } catch (e) { /* хранилища нет — остаётся копия в браузере */ }
    };
    return { push, start, on: () => ready };
  })();
  const save = () => { keep(); cloud.push(); };
  /* changed(true) — пришёл прогресс из другой вкладки или с другого устройства */
  const sync = changed => { cloud.start(changed); addEventListener('storage', e => { if (e.key === KEY && join()) changed(true); }); };

  /* ---------- Что уже пройдено ---------- */
  const keyOf = x => x.key || x.task, need = x => T.tasks[x.task].need, count = x => Math.min(P.solved[keyOf(x)] || 0, need(x));
  const isDone = l => (l.tasks.length ? l.tasks.every(x => count(x) >= need(x)) : !!P.solved[l.id]);
  const sum = l => [l.tasks.reduce((s, x) => s + count(x), 0), l.tasks.reduce((s, x) => s + need(x), 0)]; // решено и нужно
  const total = () => T.lessons.reduce((s, l) => s + (l.exam && isDone(l) ? l.exam : 0), 0);
  const passed = () => T.lessons.filter(isDone).length;
  const examples = () => T.lessons.reduce((s, l) => s + l.tasks.reduce((q, x) => q + (P.solved[keyOf(x)] || 0), 0), 0);
  const begun = () => !!P.last || passed() > 0;

  /* ---------- Порядок тем: с нуля или сначала то, что быстрее приносит баллы ---------- */
  const fast = () => !!P.fast.on;
  const topics = () => (fast() ? T.course.fast.order.map(id => T.topics.find(t => t.id === id)) : T.topics);
  const line = () => topics().flatMap(t => T.lessons.filter(l => l.topic === t));
  /* Что дальше: ближайший непройденный урок после этого, а если впереди всё пройдено — первый пропущенный.
     Когда времени мало, важнее порядок тем: закончив тему, идём к самой верхней нетронутой, а дополнительные уроки не предлагаем */
  const nextOf = l => {
    const all = line(), i = l ? all.indexOf(l) + 1 : 0, rest = all.slice(i);
    const a = [...(fast() && l ? [...rest.filter(x => x.topic === l.topic), ...all.filter(x => !P.seen[x.id])] : []), ...rest, ...all.slice(0, i)];
    return a.find(x => x !== l && !isDone(x) && !(fast() && x.extra)) || null;
  };
  /* Где ты сейчас: урок, который начат и не закончен, иначе следующий по порядку */
  const here = () => { const l = T.lessonById[P.last]; return l && !isDone(l) ? l : nextOf(l); };
  /* Куда вернуться внутри урока: к объяснению, к разбору или к примерам */
  const place = l => {
    if (!l.tasks.length || isDone(l)) return '#' + l.id;
    const i = l.tasks.findIndex(x => count(x) < need(x)), x = l.tasks[i], n = l.tasks.length > 1 ? `-${i + 1}` : '';
    if (P.seen[keyOf(x)] || count(x) || W[`${l.id}/${i}`]) return `#${l.id}-do${n}`; // в W лежит начатый пример
    return P.seen[l.id] || i ? `#${l.id}-see${n}` : '#' + l.id;
  };

  /* ---------- Записи ---------- */
  const day = d => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); // дата по часам ученика
  const worked = () => { const d = day(new Date()); P.days[d] = (P.days[d] || 0) + 1; };
  const at = l => { P.last = l.id; P.at = Date.now(); };
  const see = id => { P.seen[id] = 1; };
  /* Заглянуть в далёкий урок можно, не потеряв своё место: оно переезжает, когда там что-то сделано */
  const visit = l => { if (!P.last || l === here()) at(l); };
  const solve = (x, info, counts) => {
    P.log[keyOf(x)] = { t: Date.now(), e: info.errs, h: info.help };
    if (counts) P.solved[keyOf(x)] = (P.solved[keyOf(x)] || 0) + 1;
    worked();
  };
  const pass = id => { P.solved[id] = 1; };
  const exam = r => {
    const old = P.tries[r.id];
    P.tries[r.id] = { t: Date.now(), s: r.score, th: r.theory, ok: r.ok.join(' ') };
    P.best = Math.max(P.best, r.score);
    if (old) return;
    P.exams++; worked();
    r.ok.forEach(k => { P.log[k] = { t: Date.now(), e: 0, h: 0 }; });
    r.no.forEach(k => { P.log[k] = { t: Date.now(), e: 0, h: 0, x: 1 }; }); // пустые номера сюда не попадают
  };
  /* Что повторить: урок пройден, но в последний раз понадобилась помощь или не вышло на экзамене */
  const repeat = () => T.lessons.flatMap(l => l.tasks.map((x, i) => ({ l, i, x, r: P.log[keyOf(x)] })))
    .filter(q => q.r && isDone(q.l) && (q.r.x || q.r.h || q.r.e > 2)).sort((a, b) => b.r.t - a.r.t);
  const tries = () => Object.entries(P.tries).map(([id, r]) => ({ id: +id, ...r })).sort((a, b) => b.id - a.id); // новые сверху

  T.progress = {
    get P() { return P; }, get W() { return W; },
    open: (a, b) => { const s = a || {}, d = b || {}; W = d.W || s.W || {}; P = merge(merge(empty(), s.P), d.P); },
    load, save, sync, where: () => (cloud.on() ? 'cloud' : stored ? 'browser' : 'nowhere'),
    keyOf, need, count, isDone, sum, total, passed, examples, begun, fast, topics, nextOf, here, place, day,
    at, see, visit, solve, pass, exam, repeat, tries,
    setFast: on => {
      P.fast = { t: Date.now(), on: on ? 1 : 0 };
      const l = T.lessonById[P.last]; // урок только открыли, а порядок уже другой: начинаем с верха нового списка
      if (l && !isDone(l) && !P.seen[l.id] && !sum(l)[0]) at(nextOf(null) || l);
    },
  };
})(window.T);
