// From what the AI sees in a photo to a name. `words` are the names it can choose from; the last two rows of `table` are "press-on nails on a card" and "nails on a hand".
const SURE = 13.3, NAILS = 11, CARD = 5; // measured on Drashti's own photos
export function choose(look, words, table) {
  const d = look.length, len = Math.hypot(...look), score = (row) => { let s = 0; for (let i = 0; i < d; i++) s += look[i] * table[row * d + i]; return (s / len / 32767) * 100; };
  const press = score(words.length) - score(words.length + 1) > CARD; let best = -1, at = 0;
  words.forEach((w, i) => { const s = score(i) - (w.colour === 'Brown' ? 1.5 : 0); if (s > best) { best = s; at = i; } }); // brown is often the hand, not the polish
  const { name, colour } = words[at]; if (best < NAILS) return '';
  return press && colour ? `${colour} press-on set` : best < SURE && colour ? `${colour} nail art` : name;
}
