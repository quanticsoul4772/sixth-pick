// Live series helpers: what is still available once champions are gone.
// Pure functions, no DOM, no dependencies.

/** A copy of one sheet entry: usual picks keep their order and gain isGone,
 *  rehearse keeps its order and holds the first n champions that are not gone. */
export function available(player, gone, n) {
  const usual = (player.usual || []).map(u => ({ ...u, isGone: gone.has(u.champion) }));
  const rehearse = [];
  for (const r of player.rehearse || []) {
    if (rehearse.length >= n) break;
    if (!gone.has(r.champion)) rehearse.push({ ...r });
  }
  return { ...player, usual, rehearse };
}

/** 1 once the champion is gone, otherwise the model's estimate for that game. */
export function burnedChance(usualEntry, before, gone) {
  return gone.has(usualEntry.champion) ? 1 : usualEntry.gone[before];
}

/** Whether a champion is among the player's first n backups. */
export function onList(player, champion, n) {
  return (player.rehearse || []).slice(0, n).some(r => r.champion === champion);
}
