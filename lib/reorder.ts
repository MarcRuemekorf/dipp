/** `ids` with `id` moved to `index` (clamped). Returns the same array if nothing changes. */
export function moveTo(ids: readonly string[], id: string, index: number): readonly string[] {
  const from = ids.indexOf(id);
  const to = Math.max(0, Math.min(ids.length - 1, index));
  if (from === -1 || from === to) return ids;
  const next = ids.filter((x) => x !== id);
  next.splice(to, 0, id);
  return next;
}

/** `ids` with `id` moved one step up (-1) or down (+1). */
export function moveBy(ids: readonly string[], id: string, step: -1 | 1): readonly string[] {
  return moveTo(ids, id, ids.indexOf(id) + step);
}

/** `ids` with `id` dropped just before or after `target`, as when dragging onto a row's top or bottom half. */
export function dropOn(ids: readonly string[], id: string, target: string, after: boolean): readonly string[] {
  if (id === target) return ids;
  const rest = ids.filter((x) => x !== id);
  const at = rest.indexOf(target);
  if (at === -1) return ids;
  rest.splice(after ? at + 1 : at, 0, id);
  return rest.every((x, i) => x === ids[i]) ? ids : rest;
}
