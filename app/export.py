"""Build the web app's data file: python export.py RAW OUT.json --team Cloud9"""
import argparse, json, time
from collections import Counter
import numpy as np
import backtest, burn
from dataset import ROLES, by_series, load_games
from features import NAMES, History, day


def evidence(h, player, role, champ, usual):
    ds = h.player[player].get(champ, [])
    users = h.pool[role].get(champ, set()) - {player}
    shared = Counter()
    for own in usual:
        both = (h.pool[role].get(own, set()) & users)
        shared[own] = len(both)
    link = shared.most_common(1)[0] if shared and shared.most_common(1)[0][1] else None
    return dict(officials=len(ds), wins=int(h.wins[player][champ]),
                last=time.strftime("%Y-%m-%d", time.gmtime(ds[-1] * 86400)) if ds else None,
                role_share=round(h.role_share(role, 45).get(champ, 0), 4),
                role_games=sum(1 for r in h.role[role][-20000:] if r[0] >= h.now - 45 and r[1] == champ),
                users=len(users), link=dict(champion=link[0], players=link[1]) if link else None)


def sheet(h, lineup, opp, league, model, burner, usual_size, n):
    """One prep sheet. lineup and opp: {role: player}."""
    out = []
    for role in ROLES:
        if role not in lineup:
            continue
        p, team = lineup[role]
        usual = h.usual(p, usual_size)
        m = h.mine(p, 120)
        opps = [(q, r) for r, (q, _) in opp.items()]
        us = []
        for c in usual:
            X = np.array([burn.describe(h, c, p, role, opps, b) for b in burn.BEFORE])
            pr = burner.predict_proba(X)[:, 1]
            us.append(dict(champion=c, officials=len(h.player[p][c]), wins=int(h.wins[p][c]), weight=round(m[c], 2),
                           gone={str(b): round(float(x), 3) for b, x in zip(burn.BEFORE, pr)}))
        rows = [r for r in h.rows(p, role, team, opp.get(role, (None,))[0], league) if r[0] not in usual]
        s = backtest.score(model, np.array([x for _, x in rows]))
        pr = np.exp(s - s.max()); pr /= pr.sum()
        order = sorted(range(len(rows)), key=lambda i: (-s[i], rows[i][0]))[:n]
        out.append(dict(role=role, player=p, usual=us,
                        rehearse=[dict(champion=rows[i][0], chance=round(float(pr[i]), 4), **evidence(h, p, role, rows[i][0], usual)) for i in order]))
    return out


def off_pool(cases, player, since):
    c = [x for x in cases if x["player"] == player and x["date"] >= since]
    return dict(off=sum(len(x["off"]) for x in c), late=sum(x["late"] for x in c))


def tendencies(games, series, teams, usual_size, since):
    """What each team repeats: its most frequent bans, and how often its players leave their usual five, by game number.

    Fearless series only. The usual five is taken as it stood before each series, so h only moves forward.
    """
    out = {t: dict(games=0, bans=Counter(), offPoolByGame={}) for t in teams}
    h = History(games)
    for s in series:
        if day(s["date"]) < since or not s["fearless"]:
            continue
        h.advance(day(s["date"]))
        for t in sorted(set(s["games"][0]["teams"]) & set(teams)):
            usual = {}
            for g in s["games"]:
                out[t]["games"] += 1
                out[t]["bans"].update({c for c in g["bans"].get(t, []) if c})
                count = out[t]["offPoolByGame"].setdefault(str(g["number"]), dict(picks=0, off=0))
                for team, player, _, champ, _ in g["picks"]:
                    if team == t:
                        if player not in usual:
                            usual[player] = h.usual(player, usual_size)
                        count["picks"] += 1
                        count["off"] += champ not in usual[player]
    for t in out:
        top = sorted(out[t]["bans"].items(), key=lambda x: (-x[1], x[0]))[:8]
        out[t]["bans"] = [dict(champion=c, count=n) for c, n in top]
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("raw"); ap.add_argument("out"); ap.add_argument("--team", default="Cloud9")
    ap.add_argument("--usual", type=int, default=5)
    # Ranked backups per player. The page shows the first five still available, so it needs spares
    # to fall back on as champions are picked during the series.
    ap.add_argument("--n", type=int, default=15)
    ap.add_argument("--past-from", default="2026-07-01"); ap.add_argument("--proof", help="JSON saved by backtest.py --save")
    a = ap.parse_args()
    games, _ = load_games(a.raw)
    series = by_series(games)
    cases = backtest.build(series, games, a.usual, "2025-02-01")
    X, y, when, _ = burn.cases(series, History(games), a.usual, "2025-02-01")

    # Past series use models trained only on what came before them.
    old_model = backtest.fit([c for c in cases if c["date"] < a.past_from], 1e-3)
    old_burn = burn.fit(X[when < a.past_from], y[when < a.past_from])
    h, past = History(games), []
    for s in series:
        g0 = s["games"][0]
        if a.team not in g0["teams"] or s["date"] < a.past_from or not s["fearless"]:
            continue
        h.advance(day(s["date"]))
        side = lambda keep: {r: (p, t) for t, p, r, _, _ in g0["picks"] if (t == a.team) == keep}
        opp = next(t for t in g0["teams"] if t != a.team)
        past.append(dict(id=s["id"], date=s["date"][:10], event=g0["event"], opponent=opp,
                         sheet=sheet(h, side(True), side(False), g0["league"], old_model, old_burn, a.usual, a.n),
                         theirSheet=sheet(h, side(False), side(True), g0["league"], old_model, old_burn, a.usual, a.n),
                         games=[dict(number=g["number"], won=any(w for t, _, _, _, w in g["picks"] if t == a.team),
                                     ours={r: c for t, p, r, c, _ in g["picks"] if t == a.team},
                                     theirs={r: c for t, p, r, c, _ in g["picks"] if t != a.team}) for g in s["games"]]))

    # The next series: everything known today.
    model, burner = backtest.fit(cases, 1e-3), burn.fit(X, y)
    h = History(games); last = games[-1]["date"]; h.advance(day(last) + 1)
    latest = {}
    for g in games:
        for t in g["teams"]:
            latest[t] = g
    mine = latest[a.team]
    line = lambda t: {r: (p, tt) for tt, p, r, _, _ in latest[t]["picks"] if tt == t}
    recent = [t for t, g in latest.items() if t != a.team and day(g["date"]) > day(last) - 200]
    met = Counter(t for g in games if a.team in g["teams"] for t in g["teams"] if t != a.team)
    home = {t for g in games[-4000:] if "Promotion" not in g["id"] and g["league"] == "League of Legends Championship Series" and day(g["date"]) > day(last) - 200 for t in g["teams"]}
    world = {t for g in games if "World Championship/" in g["id"] and day(g["date"]) > day(last) - 120 for t in g["teams"]}
    opps = sorted((t for t in recent if t in home | world), key=lambda t: (t not in home, -met[t], t))
    habits = tendencies(games, series, opps, a.usual, day(last) - 120)
    home_league = "League of Legends Championship Series"
    nxt = [dict(opponent=t, home=t in home, last=latest[t]["date"][:10],
                theirs={r: p for r, (p, _) in line(t).items()},
                sheet=sheet(h, line(a.team), line(t), home_league, model, burner, a.usual, a.n),
                theirSheet=sheet(h, line(t), line(a.team), home_league, model, burner, a.usual, a.n), tendencies=habits[t]) for t in opps]
    since = "2026-01-01"
    out = dict(team=a.team, through=last[:10], lineup_from=mine["date"][:10], games=len(games), series=len(series),
               need={p: off_pool(cases, p, since) for p, _ in line(a.team).values()}, next=nxt, past=past[::-1],
               proof=json.load(open(a.proof)) if a.proof else None)
    open(a.out, "w").write("window.PREP=" + json.dumps(out, separators=(",", ":"), ensure_ascii=False).replace("</", "<\\/") + ";\n")
    print(len(nxt), "opponents,", len(past), "past series")


if __name__ == "__main__":
    main()
