// Asks the AI for a photo's name. The AI (about 75 MB) is downloaded the first time only.
let worker, next = 0, tell = () => {}; const waiting = new Map();
function wake() {
  worker = new Worker(new URL('./look-worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => { if (data.progress !== undefined) return tell(data.progress); const w = waiting.get(data.id); waiting.delete(data.id); data.error ? w?.no(new Error(data.error)) : w?.ok(data.name); };
  worker.onerror = () => { for (const w of waiting.values()) w.no(new Error('The AI stopped.')); waiting.clear(); worker.terminate(); worker = null; };
}
export const onProgress = (fn) => { tell = fn; };
export async function nameFor(src) {
  const img = new Image(); if (!src.startsWith('blob:')) img.crossOrigin = 'anonymous'; img.src = src; await img.decode();
  const c = document.createElement('canvas'); c.width = c.height = 224; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, 224, 224);
  const d = x.getImageData(0, 0, 224, 224).data, pixels = new Float32Array(150528); for (let i = 0; i < 50176; i++) for (let k = 0; k < 3; k++) pixels[k * 50176 + i] = d[i * 4 + k] / 127.5 - 1;
  if (!worker) wake(); const id = next++; return new Promise((ok, no) => { waiting.set(id, { ok, no }); worker.postMessage({ id, pixels }, [pixels.buffer]); });
}
