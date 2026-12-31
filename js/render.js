// Turns content.json into the marked parts of the site's index.html: <!--nv:name--> ... <!--/nv:name-->
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);

/** [0,2,3,4,5,6] -> "Tuesday to Sunday" */
export function daysText(days) {
  const on = new Set(days); if (on.size === 7) return 'Every day';
  const runs = [];
  for (const d of [1, 2, 3, 4, 5, 6, 0]) if (on.has(d) && !on.has((d + 6) % 7)) { const run = [d]; while (on.has((run.at(-1) + 1) % 7)) run.push((run.at(-1) + 1) % 7); runs.push(run); }
  return list(runs.flatMap((r) => (r.length > 2 ? [`${DAYS[r[0]]} to ${DAYS[r.at(-1)]}`] : r.map((d) => DAYS[d]))));
}
/** "18:30" -> "6:30 pm" */
export const timeText = (t) => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'am' : 'pm'}`; };
export const hoursText = (h) => `${daysText(h.days)}, ${timeText(h.open)} to ${timeText(h.close)}`;

export function parts(c) {
  const seen = new Map(); for (const s of c.services) if (s.photo && !seen.has(s.photo.src)) seen.set(s.photo.src, s);
  const picked = Math.max(0, c.services.findIndex((s) => s.ask === 'soft gel extensions'));
  const options = [...c.services.map((s) => [s.ask, s.option || s.name]), ['a refill', 'Refill'], ['a removal', 'Removal']];
  return {
    studio: `<script type="application/json" id="studio">${JSON.stringify(c.hours).replace(/</g, '\\u003c')}</script>`,
    works: '\n' + c.works.map((w, i) => `      <li><button type="button" data-set="${i}"><span class="strip__pic"><img src="${esc(w.src)}" width="${+w.width}" height="${+w.height}"${i > 3 ? ' loading="lazy"' : ''} alt="${esc(w.alt || (w.name ? `${w.name}, nails by Drashti` : 'Nails by Drashti'))}" draggable="false"></span><span class="strip__name">${esc(w.name)}</span></button></li>\n`).join('') + '    ',
    pictures: [...seen.values()].map((s, i) => `<img src="${esc(s.photo.src)}" data-pic="${esc(s.photo.src)}" loading="lazy" width="${+s.photo.width}" height="${+s.photo.height}" alt="${esc(s.name)} by Drashti"${i ? '' : ' class="is-on"'}>`).join(''),
    services: '\n' + c.services.map((s) => `        <li><a href="#book" data-pick="service=${esc(s.ask)}"${s.photo ? ` data-show="${esc(s.photo.src)}"` : ''}><span class="menu__name">${esc(s.name)}</span><span class="menu__price">${esc(s.price)}</span><span class="menu__what">${esc(s.what)}</span></a></li>\n`).join('') + '      ',
    options: options.map(([v, n], i) => `<option value="${esc(v)}"${i === picked ? ' selected' : ''}>${esc(n)}</option>`).join(''),
    hours: hoursText(c.hours).replace(/ (am|pm)/g, '&nbsp;$1'),
    days: daysText(c.hours.days),
  };
}

export function renderPage(html, c) {
  for (const [name, text] of Object.entries(parts(c))) {
    const re = new RegExp(`(<!--nv:${name}-->)[\\s\\S]*?(<!--/nv:${name}-->)`, 'g'); let n = 0;
    html = html.replace(re, (_, a, b) => { n++; return a + text + b; });
    if (!n) throw new Error(`The website page has no "${name}" part to update.`);
  }
  return html;
}
