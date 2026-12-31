// Runs the AI away from the page, so the page never freezes. Everything stays on this device.
import * as ort from '../ai/ort.wasm.min.mjs';
import { choose } from './choose.js';
const at = (f) => new URL(`../ai/${f}`, import.meta.url).href, STORE = 'nv-look-1'; let ready;
ort.env.wasm.wasmPaths = at(''); ort.env.wasm.numThreads = 1;
async function model() {
  const url = at('look-1.onnx'); let store = null; try { store = await caches.open(STORE); const old = await store.match(url); if (old) return await old.arrayBuffer(); } catch { store = null; }
  const r = await fetch(url); if (!r.ok) throw new Error('model'); const total = +r.headers.get('content-length') || 61181030, parts = []; let got = 0;
  for (const read = r.body.getReader(); ;) { const { done, value } = await read.read(); if (done) break; parts.push(value); got += value.length; postMessage({ progress: Math.min(1, got / total) }); }
  const blob = new Blob(parts); if (store) await store.put(url, new Response(blob)).catch(() => {}); return blob.arrayBuffer();
}
const json = async (f, kind) => { const r = await fetch(at(f)); if (!r.ok) throw new Error(f); return r[kind](); };
async function start() { const [m, words, table] = await Promise.all([model(), json('words.json', 'json'), json('words.bin', 'arrayBuffer')]); return { s: await ort.InferenceSession.create(m), words, table: new Int16Array(table) }; }
onmessage = async ({ data: { id, pixels } }) => {
  try { ready ??= start(); const { s, words, table } = await ready, out = await s.run({ pixel_values: new ort.Tensor('float32', pixels, [1, 3, 224, 224]) }); postMessage({ id, name: choose(out.image_embeds.data, words, table) }); } catch (e) { ready = null; postMessage({ id, error: String(e?.message || e) }); }
};
