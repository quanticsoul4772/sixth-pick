"""Turn the saved Leaguepedia files into a clean, time-ordered list of games."""
import json
from collections import defaultdict
from pathlib import Path

ROLES = ["Top", "Jungle", "Mid", "Bot", "Support"]


def load_games(raw):
    """Return (games, dropped). A game has date, series, number, league, teams, picks and bans.

    picks: [(team, player, role, champion, won)] x 10. bans: {team: [champion]}.
    """
    by_id, dropped = {}, defaultdict(int)
    for f in sorted(Path(raw).glob("*.json")):
        if f.name == "tournaments.json":
            continue
        d = json.loads(f.read_text())
        drafts = {x["GameId"]: x for x in d["drafts"]}
        rows = defaultdict(list)
        for p in d["players"]:
            rows[p["GameId"]].append(p)
        for gid, ps in rows.items():
            ok = len(ps) == 10 and all(p["Champion"] and p["Link"] and p["Role"] in ROLES for p in ps)
            if not ok or len({p["Champion"] for p in ps}) != 10 or len({(p["Team"], p["Role"]) for p in ps}) != 10:
                dropped["incomplete roster"] += 1
                continue
            when = min(p["DateTime UTC"] or "" for p in ps)
            if not when:
                dropped["no date"] += 1
                continue
            dr = drafts.get(gid)
            bans = {}
            if dr:
                for t in ("1", "2"):
                    bans[dr["Team" + t]] = [dr[f"Team{t}Ban{i}"] for i in range(1, 6)
                                            if dr[f"Team{t}Ban{i}"] not in (None, "", "None", "Missing Data")]
            by_id[gid] = dict(
                id=gid, date=when, series=ps[0]["MatchId"], number=int(gid.rsplit("_", 1)[1]),
                event=d["tournament"]["Name"], league=d["tournament"]["League"],
                teams=sorted({p["Team"] for p in ps}), bans=bans,
                picks=[(p["Team"], p["Link"], p["Role"], p["Champion"], p["PlayerWin"] == "Yes") for p in ps])
    games = sorted(by_id.values(), key=lambda g: (g["date"], g["series"], g["number"]))
    return games, dict(dropped)


def by_series(games):
    """Group games into series, ordered by first game. Marks whether locked champions were respected."""
    out = defaultdict(list)
    for g in games:
        out[g["series"]].append(g)
    res = []
    for sid, gs in out.items():
        gs.sort(key=lambda g: g["number"])
        seen, repeats = set(), 0
        for g in gs:
            champs = {p[3] for p in g["picks"]}
            repeats += len(champs & seen)
            seen |= champs
        res.append(dict(id=sid, date=gs[0]["date"], games=gs, repeats=repeats, fearless=len(gs) > 1 and repeats == 0))
    return sorted(res, key=lambda s: (s["date"], s["id"]))
