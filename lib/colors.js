// Each person gets a highlighter color that follows them through the app.
// The colors are defined as .hl-0 to .hl-7 in globals.css.
const COLOR_COUNT = 8;

// The first color nobody has yet, so removing someone doesn't recolor the rest.
export function nextColor(people) {
  const used = new Set(people.map((p) => p.color));
  for (let i = 0; i < COLOR_COUNT; i++) if (!used.has(i)) return i;
  return people.length % COLOR_COUNT;
}

export const colorClass = (index) => `hl-${(index ?? 0) % COLOR_COUNT}`;
