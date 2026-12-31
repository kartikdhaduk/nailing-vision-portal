import { github, rawUrl } from './github.js';
import { prepare } from './photo.js';
import { nameFor, onProgress } from './look.js';
import { renderPage, hoursText, DAYS, timeText } from './render.js?v=2';
const $ = (s, r = document) => r.querySelector(s), KEY = 'nv-portal-key', copy = (o) => JSON.parse(JSON.stringify(o)), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) k in e && k !== 'list' ? (e[k] = v) : e.setAttribute(k, v); e.append(...kids); return e; };
const svg = (d) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d); s.append(p); return s; };
const ICON = { up: 'M12 19V5M6 11l6-6 6 6', down: 'M12 5v14M6 13l6 6 6-6', left: 'M19 12H5M11 6l-6 6 6 6', right: 'M5 12h14M13 6l6 6-6 6', bin: 'M5 7h14M10 7V4.500h4V7M7 7l.8 12.500h8.400L17 7M10.500 10.500v5.500M13.500 10.500v5.500' };

let api, sha, base, now, busy = false, checked = false, watch = 0;
const fresh = new Map(), uploaded = new Map(); // photos added here and not published yet: path -> {blob, url}
const picture = (src) => fresh.get(src)?.url || rawUrl(sha, src);
const dirty = () => !!base && !same(base, now);

/* sign in */
const lock = $('[data-lock]'), app = $('[data-app]'), form = $('[data-key-form]'), keyError = $('[data-key-error]');
const saved = { get: () => { try { return localStorage.getItem(KEY) || sessionStorage.getItem(KEY); } catch { return null; } }, set: (k, keep) => { try { (keep ? localStorage : sessionStorage).setItem(KEY, k); } catch { /* private mode */ } }, clear: () => { try { localStorage.removeItem(KEY); sessionStorage.removeItem(KEY); } catch { /* private mode */ } } };
async function open(key) { const a = github(key), r = await a.load(); api = a; sha = r.sha; base = r.content; now = copy(base); lock.hidden = true; app.hidden = false; draw(); }
form.addEventListener('submit', async (e) => {
  e.preventDefault(); const b = $('button', form), key = form.elements.key.value.trim(); if (!key) return; keyError.textContent = ''; b.disabled = true; b.textContent = 'Opening';
  try { await open(key); saved.clear(); saved.set(key, form.elements.keep.checked); form.reset(); } catch (err) { keyError.textContent = err.message; } b.disabled = false; b.textContent = 'Open the portal';
});
$('[data-out]').addEventListener('click', () => { if (dirty() && !confirm('Sign out and lose the changes you have not published?')) return; saved.clear(); base = null; location.reload(); });
addEventListener('beforeunload', (e) => { if (dirty() || busy) e.preventDefault(); });

/* small pieces */
const button = (label, icon, fn, off) => { const b = el('button', { type: 'button', className: 'icon', disabled: !!off, title: label }, svg(ICON[icon])); b.setAttribute('aria-label', label); b.addEventListener('click', fn); return b; };
function field(label, value, set, { wide, placeholder = '', max = 60, tidy, needed } = {}) {
  const i = el('input', { type: 'text', value, placeholder, maxLength: max, autocomplete: 'off' }), check = () => i.setAttribute('aria-invalid', String(checked && needed && !i.value.trim()));
  i.addEventListener('input', () => { set(i.value); check(); changed(); }); i.addEventListener('change', () => { const v = (tidy || ((x) => x.trim()))(i.value); i.value = v; set(v); check(); changed(); }); check();
  return el('label', { className: `field${wide ? ' field--wide' : ''}` }, el('span', { textContent: label }), i);
}
const rupee = (n) => `₹${Number(n.replace(/,/g, '')).toLocaleString('en-IN')}`;
/** 1200 -> ₹1,200   499-899 -> ₹499 to ₹899   50 a nail -> ₹50 a nail */
function price(v) {
  v = v.trim().replace(/\brs\.?\s*(?=\d)/gi, '').replace(/₹\s+/g, '₹'); const n = '₹?(\\d[\\d,]*)', two = v.match(new RegExp(`^${n}\\s*(?:-|–|to)\\s*${n}(\\D*)$`, 'i')), one = v.match(new RegExp(`^${n}(\\D*)$`));
  return two ? `${rupee(two[1])} to ${rupee(two[2])}${two[3]}` : one ? rupee(one[1]) + one[2] : v;
}
let toastTimer; const toast = $('[data-toast]');
function say(text, undo) { clearTimeout(toastTimer); toast.replaceChildren(el('span', { textContent: text })); if (undo) { const b = el('button', { type: 'button', textContent: 'Undo' }); b.addEventListener('click', () => { toast.replaceChildren(); undo(); }); toast.append(b); } toastTimer = setTimeout(() => toast.replaceChildren(), 8000); }
const move = (list, i, d, redraw, box, label) => { const [x] = list.splice(i, 1); list.splice(i + d, 0, x); redraw(); changed(); const row = $(box).children[i + d]; (row.querySelector(`[aria-label="${label}"]:not(:disabled)`) || row.querySelector('.icon:not(:disabled)'))?.focus(); };
const remove = (list, i, redraw, name) => { const [x] = list.splice(i, 1), on = now; redraw(); changed(); say(`${name || 'Item'} removed.`, () => { if (now !== on || busy) return; list.splice(Math.min(i, list.length), 0, x); redraw(); changed(); }); };

/* services */
function drawServices() {
  const L = now.services;
  $('[data-services]').replaceChildren(...L.map((s, i) => {
    const shot = el('button', { type: 'button', className: 'shot' }, el('span', { className: 'shot__pic' }, s.photo ? el('img', { src: picture(s.photo.src), alt: '' }) : 'No photo'), s.photo ? 'Change' : 'Add photo');
    shot.setAttribute('aria-label', `${s.photo ? 'Change' : 'Add'} the photo for ${s.name || 'this service'}`); shot.addEventListener('click', () => pick(s));
    return el('li', {}, shot, el('div', { className: 'service__fields' },
      field('Service', s.name, (v) => { s.name = v; const was = base.services.find((b) => b.name === v.trim()); s.ask = was ? was.ask : v.trim().toLowerCase(); if (was?.option) s.option = was.option; else delete s.option; }, { needed: true, max: 40 }),
      field('Price', s.price, (v) => { s.price = v; }, { needed: true, max: 30, tidy: price, placeholder: '₹499 or ₹499 to ₹899' }),
      field('Short description', s.what, (v) => { s.what = v; }, { wide: true, max: 90 })),
    el('div', { className: 'tools' }, button('Move up', 'up', () => move(L, i, -1, drawServices, '[data-services]', 'Move up'), i === 0), button('Move down', 'down', () => move(L, i, 1, drawServices, '[data-services]', 'Move down'), i === L.length - 1), button('Remove', 'bin', () => remove(L, i, drawServices, s.name || 'Service'), L.length === 1)));
  }));
}
$('[data-add-service]').addEventListener('click', () => { now.services.push({ name: '', price: '', what: '', ask: '' }); drawServices(); changed(); const li = $('[data-services]').lastElementChild; li.scrollIntoView({ block: 'center' }); $('input', li).focus({ preventScroll: true }); });

/* a service's photo */
const picker = $('[data-picker]'), pickerError = $('[data-picker-error]'); let forService;
const usePhoto = ({ src, width, height }) => { forService.photo = { src, width, height }; picker.close(); drawServices(); changed(); };
function pick(s) {
  forService = s; pickerError.textContent = ''; const all = new Map(); for (const w of [...now.works, ...now.services.map((x) => x.photo && { ...x.photo, name: x.name }), ...base.works, ...base.services.map((x) => x.photo && { ...x.photo, name: x.name })]) if (w && !all.has(w.src)) all.set(w.src, w);
  $('[data-picker-list]').replaceChildren(...[...all.values()].map((w) => { const b = el('button', { type: 'button' }, el('img', { src: picture(w.src), alt: w.name || 'Photo', loading: 'lazy' })); b.addEventListener('click', () => usePhoto(w)); return el('li', {}, b); })); picker.showModal();
}
$('[data-picker-close]').addEventListener('click', () => picker.close()); picker.addEventListener('click', (e) => { if (e.target === picker) picker.close(); });
$('[data-picker-file]').addEventListener('change', async (e) => { const f = e.target.files[0]; if (!f) return; const s = forService; pickerError.textContent = ''; try { const p = await prepare(f); fresh.set(p.src, p); if (picker.open && forService === s) usePhoto(p); } catch (err) { pickerError.textContent = err.message; } e.target.value = ''; });

/* hours */
const times = Array.from({ length: 35 }, (_, i) => { const m = 360 + i * 30; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; });
const hoursError = () => (!now.hours.days.length ? 'Choose at least one open day.' : now.hours.close <= now.hours.open ? 'The closing time must be after the opening time.' : '');
function hoursLine() { const bad = hoursError(); $('[data-hours-error]').textContent = bad; $('[data-hours-text]').textContent = bad ? 'not ready yet' : hoursText(now.hours); }
function drawHours() {
  $('[data-days]').replaceChildren(...[1, 2, 3, 4, 5, 6, 0].map((d) => { const i = el('input', { type: 'checkbox', checked: now.hours.days.includes(d) }); i.setAttribute('aria-label', DAYS[d]); i.addEventListener('change', () => { const on = new Set(now.hours.days); i.checked ? on.add(d) : on.delete(d); now.hours.days = [...on].sort(); hoursLine(); changed(); }); return el('label', {}, i, el('span', { textContent: DAYS[d].slice(0, 3) })); }));
  for (const k of ['open', 'close']) { const s = $(`[data-${k}]`), all = times.includes(now.hours[k]) ? times : [...times, now.hours[k]].sort(); s.replaceChildren(...all.map((t) => el('option', { value: t, textContent: timeText(t) }))); s.value = now.hours[k]; s.onchange = () => { now.hours[k] = s.value; hoursLine(); changed(); }; } hoursLine();
}

/* names from the AI: only for photos without one, and never over something typed */
const naming = $('[data-naming]'), nameAll = $('[data-name-all]'), inputs = new WeakMap(); let queue = [], running = false, warned = false;
const blankWorks = () => now.works.filter((w) => !w.name.trim());
const offer = () => { nameAll.hidden = running || !blankWorks().length; };
onProgress((p) => { naming.textContent = p < 1 ? `Getting the naming AI ready, ${Math.round(p * 100)}%. This happens only once on this device.` : 'Starting the naming AI.'; });
async function suggest(list) {
  queue.push(...list.filter((w) => !queue.includes(w))); if (running) return; running = true; offer(); let done = 0, unsure = 0, failed = false; naming.textContent = 'Starting the naming AI.';
  while (queue.length) {
    const w = queue.shift(); if (!now.works.includes(w) || w.name.trim()) continue; let name = '';
    try { name = await nameFor(picture(w.src)); } catch { failed = true; queue = []; break; }
    if (!now.works.includes(w) || busy) continue; if (!w.name.trim()) { if (name) { w.name = name; const i = inputs.get(w); if (i) i.value = name; done++; changed(); } else unsure++; }
    if (queue.length) naming.textContent = `Naming photos, ${queue.length} to go.`;
  }
  running = false; warned = false; offer();
  naming.textContent = failed ? 'The naming AI could not load. Names are optional, so you can still publish.' : [done && `${done === 1 ? '1 name' : `${done} names`} suggested. Check them before you publish.`, unsure && `${unsure === 1 ? '1 photo' : `${unsure} photos`} left without a name.`].filter(Boolean).join(' ');
}
nameAll.addEventListener('click', () => suggest(blankWorks()));

/* my works */
function drawWorks() {
  const L = now.works;
  $('[data-works]').replaceChildren(...L.map((w, i) => { const named = field('Name', w.name, (v) => { w.name = v; offer(); }, { max: 50, placeholder: 'Optional' }); inputs.set(w, $('input', named)); return el('li', {}, el('div', { className: 'pic' }, el('img', { src: picture(w.src), alt: w.alt || w.name, loading: 'lazy' })),
    named,
    el('div', { className: 'tools' }, button('Move earlier', 'left', () => move(L, i, -1, drawWorks, '[data-works]', 'Move earlier'), i === 0), button('Remove', 'bin', () => remove(L, i, drawWorks, w.name || 'Photo'), L.length === 1), button('Move later', 'right', () => move(L, i, 1, drawWorks, '[data-works]', 'Move later'), i === L.length - 1))); })); offer();
}
$('[data-add-works]').addEventListener('change', async (e) => {
  const input = e.target, files = [...input.files], label = input.nextElementSibling, on = now, added = [], bad = []; if (!files.length) return; input.disabled = true;
  for (const [i, f] of files.entries()) { label.textContent = files.length > 1 ? `Preparing ${i + 1} of ${files.length}` : 'Preparing'; try { const p = await prepare(f); fresh.set(p.src, p); added.push({ name: '', src: p.src, width: p.width, height: p.height }); } catch (err) { bad.push(err.message); } }
  input.value = ''; input.disabled = false; label.textContent = 'Add photos'; if (now !== on) return;
  if (added.length) { now.works.unshift(...added); drawWorks(); changed(); const first = $('[data-works] input'); first.closest('li').scrollIntoView({ block: 'center' }); }
  if (added.length) suggest(added);
  if (bad.length) say(bad[0]); else say(added.length > 1 ? `${added.length} photos added at the front.` : 'Photo added at the front.');
});

/* publish */
const bar = $('[data-publish-bar]'), status = $('[data-status]'), pub = $('[data-publish]'), discard = $('[data-discard]');
function message(text, { live = false } = {}) { status.textContent = text; bar.classList.toggle('is-on', !!text); pub.hidden = discard.hidden = live; }
function changed() { if (busy) return; watch++; message(dirty() ? 'You have changes that are not on the website yet.' : ''); }
function draw() { drawServices(); drawHours(); drawWorks(); changed(); }
function problem() {
  const S = now.services, blank = (o, ...k) => k.some((x) => !o[x].trim());
  if (S.some((s) => blank(s, 'name', 'price'))) return ['Every service needs a name and a price.', '#services']; const names = S.map((s) => s.name.trim().toLowerCase());
  if (new Set(names).size < names.length) return ['Two services have the same name. Change one of them.', '#services']; if (!S.some((s) => s.photo)) return ['At least one service needs a photo.', '#services'];
  if (hoursError()) return [hoursError(), '#hours'];
}
discard.addEventListener('click', () => { if (!confirm('Discard every change since the last publish?')) return; now = copy(base); checked = false; queue = []; naming.textContent = ''; fresh.clear(); uploaded.clear(); toast.replaceChildren(); draw(); });
pub.addEventListener('click', async () => {
  if (busy) return; checked = true; const bad = problem(); if (!bad && running && !warned) { warned = true; message('Names are still being suggested. Wait a moment, or press Publish again to go without them.'); return; } if (bad) { drawServices(); drawWorks(); message(bad[0]); const s = $(bad[1]); ($('[aria-invalid="true"]', s) || s).scrollIntoView({ block: 'center' }); $('[aria-invalid="true"]', s)?.focus({ preventScroll: true }); return; }
  busy = true; queue = []; naming.textContent = ''; toast.replaceChildren(); $('[data-main]').inert = true; pub.disabled = discard.disabled = true; message('Saving your changes.');
  for (const s of now.services) { s.name = s.name.trim(); s.price = price(s.price); s.what = s.what.trim(); } for (const w of now.works) w.name = w.name.trim();
  const next = { ...copy(now), updated: new Date().toISOString() }, used = JSON.stringify(next), images = new Map([...fresh].filter(([src]) => used.includes(src)).map(([src, p]) => [src, p.blob]));
  try {
    sha = await api.save({ base, content: next, build: (html) => renderPage(html, next), images, uploaded, message: 'Update the site from the portal' });
    base = next; now = copy(next); checked = false; uploaded.clear(); done(); draw(); waitLive(next.updated);
  } catch (err) { done(); message(err.message || 'Something went wrong. Nothing was changed on the website.'); }
});
function done() { busy = false; $('[data-main]').inert = false; pub.disabled = discard.disabled = false; }
/** GitHub needs about a minute to put the new page out. Ask the live site until it has it. */
async function waitLive(stamp) {
  const me = ++watch, t0 = Date.now(); message('Saved. The website updates in about a minute.', { live: true });
  while (Date.now() - t0 < 300000) {
    await new Promise((r) => setTimeout(r, 5000)); if (me !== watch) return;
    try { const c = await (await fetch(`https://nailingvision.com/content.json?t=${Date.now()}`, { cache: 'no-store' })).json(); if (me !== watch) return; if (c.updated >= stamp) { message('Your changes are live. A phone that opened the site recently may show the old page for up to 10 minutes.', { live: true }); setTimeout(() => { if (me === watch) message(''); }, 12000); return; } } catch { /* try again */ }
  }
  if (me === watch) message('Saved, but the website is slow to update. Check it again in a few minutes.', { live: true });
}

const key = saved.get();
if (key) open(key).catch((err) => { if (err.status === 401) saved.clear(); lock.hidden = false; keyError.textContent = err.message; }); else lock.hidden = false;
