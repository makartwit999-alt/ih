/* Тексты уроков. $…$ — математика: $16/3$ станет дробью «этажами», $x1$ — буквой с номером внизу, $Q_D$ — буквой с пометкой */
(T => {
  'use strict';
  const { fr, v } = T;

  const M = s => '<span class="m">' + s.replace(/1\/\(det A\)|<su[bp][^>]*>[^<]*<\/su[bp]>|<[^>]+>|(\d+)\/(\d+)|det |([A-Za-z])_([A-Za-z0-9]+)|[A-Za-z]{2,}|([A-Za-zΔθ])(\d{0,2})(\^-1|\^\*)?|<=|>=|->|!=| ([-+*=]) |; |-|\*/g, (t, n, d, big, low, name, idx, up, op) => {
    if (n) return fr(n, d);
    if (big) return v(big, low);
    if (name) return v(name, idx || undefined) + (up ? `<sup>${up === '^*' ? '*' : '−1'}</sup>` : '');
    if (t === '; ') return ';&nbsp;';
    if (op === '*') return '&nbsp;·&nbsp;';
    if (op) return ' ' + (op === '-' ? '−' : op) + '&nbsp;';
    if (t.startsWith('1/(')) return `<span class="fr"><span>1</span><span>det&nbsp;${v('A')}</span></span>`;
    if (/^[A-Z]{2,}$/.test(t)) return `<i class="v">${t}</i>`; // TR, CS — одно имя из двух букв
    return { 'det ': 'det&nbsp;', '<=': '≤', '>=': '≥', '->': '→', '!=': '≠', '-': '−', '*': '·' }[t] || t;
  }) + '</span>';
  const tx = s => T.tidy(String(s).replace(/\$([^$]+)\$/g, (_, q) => M(q)));
  T.tx = tx;

  const p = (...t) => t.map(x => `<p>${tx(x)}</p>`).join('');
  const h = t => `<h2>${tx(t)}</h2>`;
  const li = t => `<li>${tx(t)}</li>`;
  const ul = (...t) => `<ul>${t.map(li).join('')}</ul>`;
  const ol = (...t) => `<ol class="todo">${t.map(li).join('')}</ol>`;
  const rule = t => `<p class="rule">${tx(t)}</p>`;
  const eg = (...t) => `<div class="eg">${t.map(x => `<p>${tx(x)}</p>`).join('')}</div>`;
  const bd = (boards, extra) => `<div class="paper"><div class="boards">${T.show(boards, extra)}</div></div>`;
  const fig = name => `<div class="fig" data-figure="${name}"></div>`;
  const acts = (...rows) => `<dl class="acts">${rows.map(([a, m, t]) => `<div><dt>${tx(a)}</dt><dd><p class="big">${tx(m)}</p><p>${tx(t)}</p></dd></div>`).join('')}</dl>`;
  Object.assign(T, { ui: { p, h, ul, ol, rule, eg, bd, fig, acts } });
})(window.T);
