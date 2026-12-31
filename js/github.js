// Reads and saves the website's repository. Everything goes in one commit, so the site is never half updated.
export const OWNER = 'kartikdhaduk', REPO = 'nailingvision.com', BRANCH = 'main';
const BASE = `https://api.github.com/repos/${OWNER}/${REPO}`;
export const rawUrl = (sha, path) => `https://raw.githubusercontent.com/${OWNER}/${REPO}/${sha}/${path}`;
export class ApiError extends Error { constructor(status, message) { super(message); this.status = status; } }

export function github(key) {
  async function call(path, { method = 'GET', body, raw } = {}) {
    let r;
    try { r = await fetch(BASE + path, { method, cache: 'no-store', headers: { Authorization: `Bearer ${key}`, Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }, body: body && JSON.stringify(body) }); } catch { throw new ApiError(0, 'No connection to GitHub. Check your internet and try again.'); }
    if (!r.ok) {
      const limited = r.status === 429 || (r.status === 403 && r.headers.get('x-ratelimit-remaining') === '0');
      throw new ApiError(limited ? 429 : r.status, limited ? 'GitHub is asking us to wait. Try again in a few minutes.' : r.status === 401 ? 'This access key is wrong or has expired. Make a new one and sign in again.' : r.status === 403 || r.status === 404 ? 'This access key can’t change the website. It needs nailingvision.com selected, with Contents set to “Read and write”.' : `GitHub could not do that (${r.status}). Try again in a minute.`);
    }
    return raw ? r.text() : r.json();
  }
  const head = async () => (await call(`/git/ref/heads/${BRANCH}`)).object.sha;
  const file = (path, sha) => call(`/contents/${path}?ref=${sha}`, { raw: true });
  return {
    async load() { const sha = await head(); return { sha, content: JSON.parse(await file('content.json', sha)) }; },
    /** build(html) returns the new page. images: Map(path -> Blob). returns the new commit's sha */
    async save({ base, content, build, images, uploaded, message }) {
      const sha = await head(), [now, html, commit] = await Promise.all([file('content.json', sha), file('index.html', sha), call(`/git/commits/${sha}`)]);
      if (JSON.stringify(JSON.parse(now)) !== JSON.stringify(base)) throw new ApiError(409, 'The website was changed somewhere else since you opened this. Reload the portal, then make your changes again.');
      const page = build(html), tree = [{ path: 'content.json', mode: '100644', type: 'blob', content: JSON.stringify(content, null, 2) + '\n' }, { path: 'index.html', mode: '100644', type: 'blob', content: page }];
      for (const [path, blob] of images) { // kept in `uploaded`, so a second try does not send them again
        if (!uploaded.has(path)) uploaded.set(path, (await call('/git/blobs', { method: 'POST', body: { content: await base64(blob), encoding: 'base64' } })).sha);
        tree.push({ path, mode: '100644', type: 'blob', sha: uploaded.get(path) });
      }
      // photos that neither the last page nor this one shows are cleared away. one step late, because a visitor may still have the last page open
      const all = await call(`/git/trees/${commit.tree.sha}?recursive=1`);
      for (const f of all.tree) if (f.type === 'blob' && /^img\/(hers|works)\//.test(f.path) && !html.includes(f.path) && !page.includes(f.path) && !images.has(f.path)) tree.push({ path: f.path, mode: '100644', type: 'blob', sha: null });
      const t = await call('/git/trees', { method: 'POST', body: { base_tree: commit.tree.sha, tree } });
      const c = await call('/git/commits', { method: 'POST', body: { message, tree: t.sha, parents: [sha] } });
      try { await call(`/git/refs/heads/${BRANCH}`, { method: 'PATCH', body: { sha: c.sha, force: false } }); } catch (e) { throw e.status === 422 ? new ApiError(422, 'The website changed at the same moment. Press Publish again.') : e; }
      return c.sha;
    },
  };
}
const base64 = (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(blob); });
