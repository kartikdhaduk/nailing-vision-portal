// Makes a phone photo the right size for the site. Nothing is retouched; the saved copy also drops the location a phone may store in it.
const MAX_W = 1000, MAX_H = 1600;
export async function prepare(file) {
  const url = URL.createObjectURL(file), img = new Image(); img.src = url;
  try { await img.decode(); } catch { throw new Error(`“${file.name}” can’t be opened here. Save it as a JPG and try again.`); } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
  const k = Math.min(1, MAX_W / img.naturalWidth, MAX_H / img.naturalHeight), width = Math.max(1, Math.round(img.naturalWidth * k)), height = Math.max(1, Math.round(img.naturalHeight * k));
  const c = document.createElement('canvas'); c.width = width; c.height = height; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, width, height); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, width, height);
  const to = (type, q) => new Promise((ok) => c.toBlob(ok, type, q));
  let blob = await to('image/webp', 0.82); if (blob?.type !== 'image/webp') blob = await to('image/jpeg', 0.86); // Safari can't write webp
  if (!blob) throw new Error(`“${file.name}” is too large to open here.`);
  const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  return { src: `img/works/${id}.${blob.type === 'image/webp' ? 'webp' : 'jpg'}`, width, height, blob, url: URL.createObjectURL(blob) };
}
