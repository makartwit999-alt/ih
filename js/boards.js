/* Вёрстка досок. Каждая клетка несёт data-k с ключом «доска:строка:столбец»,
   по нему работают подсветка источников и выбор клетки. */
(T => {
  'use strict';
  const { num, v, isZ } = T;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  T.esc = esc;

  /* ctx: { doing, ok:Set, vals:{}, bad:Set, sel, open:bool } */
  function inner(key, c, ctx) {
    if (!c) return '';
    if (c.hide) return '<span class="blank"></span>';
    if (c.dash) return `<button type="button" class="num dash" data-tip="${esc(c.tip)}">—</button>`;
    if (c.ask && ctx.doing && !ctx.ok.has(key)) {
      const id = 'in-' + ctx.uid + '-' + key.replace(/:/g, '-');
      const box = `<span class="fld"><input id="${id}" data-in="${key}" class="${ctx.bad.has(key) ? 'bad' : ''}" value="${esc(ctx.vals[key] || '')}" inputmode="${ctx.touch ? 'none' : 'text'}" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="next" aria-label="Впиши число"${ctx.bad.has(key) ? ' aria-invalid="true"' : ''}></span>`;
      return c.over ? `<span class="fr in"><span>${box}</span><span>${c.over}</span></span>` : box;
    }
    const n = c.over ? T.fr(c.v.n, c.over) : num(c.v);
    const cls = 'num' + (c.ask ? ' new' : '') + (c.v.d > 1 || c.over ? ' has-fr' : '');
    const now = c.calc && (ctx.open || ctx.ok.has(key));
    const old = !now && !c.ask && (c.calc || c.past || c.before || c.note) && (!ctx.pick || ctx.done); // стоит здесь ещё до ответа: нажать можно, но с клавиатуры по нему не ходим
    return now || old ? `<button type="button" class="${cls}" data-cell="${key}"${old ? ' tabindex="-1"' : ''}>${n}</button>` : `<span class="${cls}">${n}</span>`;
  }

  const cap = t => (t ? `<figcaption>${t}</figcaption>` : '');
  const kinds = {
    matrix(b, ctx) {
      const hl = new Set(b.hl || []), use = new Set(b.use || []);
      const rows = b.cells.map((row, r) => `<tr class="${hl.has(r) ? 'hl' : ''}${use.has(r) ? ' use' : ''}">` + row.map((c, k) => {
        const key = `${b.id}:${r}:${k}`;
        const body = b.signs ? `<span class="num">${c.v.n > 0 ? '+' : '−'}</span>` : inner(key, c, ctx);
        return `<td data-k="${key}" class="${k === b.bar ? 'bar ' : ''}${c.cls || ''}">${body}</td>`;
      }).join('') + '</tr>').join('');
      const side = b.side ? `<div class="side">${b.cells.map((_, r) => `<span>${b.side[r]}</span>`).join('')}</div>` : '';
      const fig = `<figure class="bd mx" data-b="${b.id}">${cap(b.title)}<div class="mxw">${side}<div class="br"><table>${rows}</table></div></div></figure>`;
      return b.sign ? `<div class="grp"><span class="sign">${b.sign}</span>${fig}</div>` : fig;
    },

    lines(b, ctx) {
      const rows = b.rows.map((row, r) => {
        let i = 0;
        return '<p>' + row.map(t => {
          if (typeof t === 'string') return t;
          if (t.after) return ctx.doing && !ctx.ok.has(`${b.id}:${t.after[0]}:${t.after[1]}`) ? `<em class="hold">${t.hold}</em>` : t.html;
          const key = `${b.id}:${r}:${i++}`;
          return `<span class="c" data-k="${key}">${inner(key, t, ctx)}</span>`;
        }).join('') + '</p>';
      }).join('');
      return `<figure class="bd ln" data-b="${b.id}">${cap(b.title)}${rows}</figure>`;
    },

    system(b) {
      const n = b.vars.length;
      const rows = b.A.map((row, r) => {
        const order = b.order ? b.order[r] : row.map((_, i) => i);
        let first = true;
        const tds = order.map(c => {
          const t = T.term(row[c], b.vars[c], first);
          if (!isZ(row[c])) first = false;
          return `<td data-k="${b.id}:${r}:${c}">${t}</td>`;
        }).join('');
        return `<tr>${tds}<td class="rel">${b.rel[r]}</td><td class="rhs" data-k="${b.id}:${r}:${n}">${num(b.b[r])}</td></tr>`;
      }).join('');
      const wide = `colspan="${n + 2}"`;
      const body = (b.lead ? `<tr><td class="lead" ${wide}>${b.lead}</td></tr>` : '') + rows + (b.tail ? `<tr><td class="lead" ${wide}>${b.tail}</td></tr>` : '');
      return `<figure class="bd sys" data-b="${b.id}">${cap(b.title)}<div class="syw"><svg class="brace" viewBox="0 0 12 100" preserveAspectRatio="none" aria-hidden="true"><path d="M11 1C5 1 7 8 7 20V38C7 46 5 49 1 50C5 51 7 54 7 62V80C7 92 5 99 11 99" fill="none" stroke="currentColor" vector-effect="non-scaling-stroke"/></svg><table>${body}</table></div></figure>`;
    },

    simplex(b, ctx) {
      const head = `<tr><th>Базис</th>${b.cols.map((h, k) => `<th class="${k === b.col ? 'col' : ''}">${h}</th>`).join('')}<th>Св. член</th>${b.ratio ? '<th>Отно&shy;шение</th>' : ''}</tr>`;
      const rows = b.rows.map(r => {
        const td = (c, k, cls = '') => `<td data-k="${b.id}:${r.key}:${k}" class="${cls}${k === b.col ? ' col' : ''}${k === b.col && r.key === b.row ? ' piv' : ''}">${inner(`${b.id}:${r.key}:${k}`, c, ctx)}</td>`;
        return `<tr class="${r.goal ? 'goal' : ''}${r.faded ? ' faded' : ''}${r.key === b.row ? ' rowsel' : ''}"><th data-k="${b.id}:${r.key}:n">${r.name}</th>${r.cells.map((c, k) => td(c, k)).join('')}${td(r.b, 'b', 'rhs')}${b.ratio ? (r.q ? td(r.q, 'q', 'ratio') : '<td class="ratio"></td>') : ''}</tr>`;
      }).join('');
      return `<figure class="bd sx" data-b="${b.id}">${cap(b.title)}<table><thead>${head}</thead><tbody>${rows}</tbody></table></figure>`;
    },

    transport(b, ctx) {
      const stock = (tot, rest) => (rest === undefined || rest === tot ? `<b>${tot}</b>` : `<s>${tot}</s> <b>${rest}</b>`);
      const signs = !(ctx.doing && ctx.pick && ctx.pick.many) || ctx.done;
      const head = `<tr><th class="corner"></th>${b.d.map((x, c) => `<th data-k="${b.id}:d:${c}" class="${b.closedC && b.closedC[c] ? 'closed' : ''}">${v('B', c + 1)}<small>нужно ${stock(x, b.rd && b.rd[c])}</small></th>`).join('')}${b.u ? `<th class="pot">${v('u')}</th>` : ''}</tr>`;
      const rows = b.cells.map((row, r) => `<tr><th data-k="${b.id}:s:${r}" class="${b.closedR && b.closedR[r] ? 'closed' : ''}">${v('A', r + 1)}<small>есть ${stock(b.s[r], b.rs && b.rs[r])}</small></th>` + row.map((c, k) => {
        const key = `${b.id}:${r}:${k}`, closed = (b.closedR && b.closedR[r]) || (b.closedC && b.closedC[k]);
        const sg = c.sign && (signs || (c.mark === 'now') || (ctx.picked && ctx.picked.has(`${r}:${k}`))) ? `<span class="sg ${c.sign === '+' ? 'plus' : 'minus'}">${c.sign}</span>` : '';
        const x = c.x ? `<span class="x" data-k="${key}:x">${inner(key + ':x', c.x, ctx)}</span>` : '';
        const d = c.d ? `<span class="d${c.d.v.n < 0 && !(c.d.ask && ctx.doing && !ctx.ok.has(key + ':d')) ? ' neg' : ''}" data-k="${key}:d"><i>Δ</i>${inner(key + ':d', c.d, ctx)}</span>` : '';
        return `<td data-k="${key}" class="${closed && !c.x ? 'closed' : ''}${c.x ? ' occ' : ''}${c.mark ? ' ' + c.mark : ''}"><span class="t" data-k="${key}:c">${c.c}</span>${x}${d}${sg}</td>`;
      }).join('') + (b.u ? `<td class="pot" data-k="${b.id}:u:${r}">${inner(`${b.id}:u:${r}`, b.u[r], ctx)}</td>` : '') + '</tr>').join('');
      const foot = b.vv ? `<tr><th class="pot">${v('v')}</th>${b.vv.map((c, k) => `<td class="pot" data-k="${b.id}:v:${k}">${inner(`${b.id}:v:${k}`, c, ctx)}</td>`).join('')}${b.u ? '<td class="corner"></td>' : ''}</tr>` : '';
      return `<figure class="bd tp" data-b="${b.id}"${b.path && signs ? ` data-path="${b.path.map(q => q.join(':')).join(' ')}"` : ''}>${cap(b.title)}<div class="tpw"><table>${head}${rows}${foot}</table></div></figure>`;
    },

    grid(b, ctx) {
      const td = (c, key) => (c.text !== undefined ? `<th scope="row">${c.text}</th>` : `<td data-k="${key}">${inner(key, c, ctx)}</td>`);
      return `<figure class="bd gd" data-b="${b.id}">${cap(b.title)}<table><thead><tr>${b.head.map(t => (t ? `<th scope="col">${t}</th>` : '<td></td>')).join('')}</tr></thead><tbody>${b.cells.map((row, r) => `<tr>${row.map((c, k) => td(c, `${b.id}:${r}:${k}`)).join('')}</tr>`).join('')}</tbody></table></figure>`;
    },

    /* Таблица в том виде, в каком она напечатана на экзамене */
    exam(b) {
      return `<figure class="bd ex" data-b="${b.id}"><table><tr><td class="corner"></td>${b.d.map(x => `<td>${x}</td>`).join('')}</tr>${b.s.map((x, r) => `<tr><td>${x}</td>${b.cost[r].map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</table></figure>`;
    },
  };

  T.renderBoard = (b, ctx) => kinds[b.kind](b, ctx);
  T.show = (boards, extra) => boards.map(b => T.renderBoard(b, { open: false, doing: false, ok: new Set(), bad: new Set(), vals: {}, uid: 's', ...extra })).join('');

  /* Ответ в поле виден целиком. Пока в поле пишут, оно растёт, в таблице — поверх соседних клеток.
     Потом дробь встаёт «этажами», как в тетради: 16/3 под цифрами становится настоящей дробью */
  const FRAC = /^\s*([−–-]?)\s*(\d+)\s*\/\s*(\d+)\s*$/;
  let pen;
  T.fit = (inp, live) => {
    if (!inp.isConnected) return;
    const seen = inp.nextElementSibling, m = live ? null : FRAC.exec(inp.value);
    if (seen) seen.remove();
    inp.style.cssText = '';
    inp.classList.toggle('as-fr', !!m);
    if (m) { inp.insertAdjacentHTML('afterend', `<span class="seen" aria-hidden="true">${m[1] && '−'}${T.fr(m[2], m[3])}</span>`); return; }
    if (inp.value.trim().length < 3 || !inp.offsetWidth) return;
    const c = getComputedStyle(inp), size = parseFloat(c.fontSize), row = !!inp.closest('.ln'), edge = 2 * parseFloat(c.borderLeftWidth), room = inp.offsetWidth - edge;
    pen = pen || document.createElement('canvas').getContext('2d');
    pen.font = `${c.fontWeight} ${size}px ${c.fontFamily}`;
    const need = Math.ceil(pen.measureText(inp.value).width) + 2, over = Math.min(need + 4 - room, 90); // 4 — отступы внутри поля
    if (over <= 0) return;
    if (row || live) Object.assign(inp.style, { width: inp.offsetWidth + over + 'px' }, row ? {} : { marginInline: -over / 2 + 'px', position: 'relative', zIndex: 5 });
    else Object.assign(inp.style, { padding: 0, fontSize: Math.floor(size * room / need * 2) / 2 + 'px' });
  };
  T.fitAll = root => root.querySelectorAll('input[data-in]').forEach(i => T.fit(i, i === document.activeElement));

  /* Линия цикла поверх транспортной таблицы */
  T.drawPaths = root => root.querySelectorAll('.tp[data-path]').forEach(fig => {
    const wrap = fig.querySelector('.tpw'), old = wrap.querySelector('svg.path');
    if (old) old.remove();
    const w = wrap.offsetWidth, h = wrap.offsetHeight, id = fig.dataset.b;
    if (!w) return;
    const pts = fig.dataset.path.split(' ').map(q => {
      const td = wrap.querySelector(`td[data-k="${id}:${q}"]`);
      return [td.offsetLeft + td.offsetWidth / 2, td.offsetTop + td.offsetHeight / 2].map(x => Math.round(x)).join(',');
    });
    wrap.insertAdjacentHTML('beforeend', `<svg class="path" width="${w}" height="${h}" aria-hidden="true"><polygon points="${pts.join(' ')}"/></svg>`);
  });
})(window.T);
