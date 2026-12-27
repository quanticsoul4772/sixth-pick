import { burnedChance } from "./series.js";

export function buildSheet({ series, team, before, gone, picked }) {
  const id = series.id || series.opponent;
  const available = player => (player.rehearse || []).filter(r => !gone.has(r.champion));
  const selected = player => {
    const remaining = available(player);
    const ticked = remaining.filter(r => picked[[id, player.player, r.champion].join("|")]);
    return (ticked.length ? ticked : remaining.slice(0, 3)).slice(0, 5).map(r => ({
      champion: r.champion,
      officials: r.officials,
      wins: r.wins,
      ticked: !!picked[[id, player.player, r.champion].join("|")]
    }));
  };
  const ours = series.sheet.map(player => ({
    role: player.role,
    player: player.player,
    usual: player.usual.map(u => ({
      champion: u.champion,
      chance: burnedChance(u, before, gone),
      isGone: gone.has(u.champion)
    })),
    rehearse: selected(player)
  }));
  const theirs = series.theirSheet.map(player => ({
    role: player.role,
    player: player.player,
    fallback: available(player).slice(0, 3).map(r => ({
      champion: r.champion,
      officials: r.officials,
      wins: r.wins
    }))
  }));
  const tendencies = series.tendencies;

  return {
    team,
    opponent: series.opponent,
    before,
    date: series.date ?? null,
    gone: [...gone].sort(),
    ours,
    theirs,
    bans: tendencies ? tendencies.bans.slice(0, 5).map(b => ({ ...b })) : [],
    banGames: tendencies ? tendencies.games : 0
  };
}