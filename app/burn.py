"""Chance that one of a player's usual champions is already used up (picked by anyone) before a later game."""
import math
import numpy as np
from sklearn.linear_model import LogisticRegression
from dataset import ROLES
from features import day

BEFORE = (3, 4, 5)      # "gone before game 3 / 4 / 5"


def describe(h, champ, player, role, opponent_players, before):
    """Numbers known before the series. opponent_players: [(player, role)]."""
    m = h.mine(player, 60); tot = sum(m.values()) + 2
    meta = sum(h.role_share(r, 30).get(champ, 0) for r in ROLES)
    ban = h.recent("ban", h.bans, 21).get(champ, 0)
    opp = 0.0
    for p, _ in opponent_players:
        o = h.mine(p, 60)
        opp = max(opp, o.get(champ, 0) / (sum(o.values()) + 2))
    a, b, c = m.get(champ, 0) / tot, meta, opp
    return [a, math.sqrt(a), b, math.sqrt(b), c, math.sqrt(c), math.sqrt(ban), math.log(before - 1), math.sqrt(b) * math.log(before - 1)]


def cases(series, h, usual_size, start):
    """One row per usual champion and game number, for series that got that far. Pass a fresh History."""
    X, y, when, ids = [], [], [], []
    for s in series:
        if s["date"] < start or not s["fearless"]:
            continue
        h.advance(day(s["date"]))
        g0 = s["games"][0]
        for team, player, role, _, _ in g0["picks"]:
            opp = [(p, r) for t, p, r, _, _ in g0["picks"] if t != team]
            for champ in h.usual(player, usual_size):
                for b in BEFORE:
                    if len(s["games"]) < b:
                        break
                    gone = any(champ == p[3] for g in s["games"] if g["number"] < b for p in g["picks"])
                    X.append(describe(h, champ, player, role, opp, b)); y.append(gone); when.append(s["date"]); ids.append(s["id"])
    return np.array(X), np.array(y), np.array(when), ids


def fit(X, y):
    return LogisticRegression(max_iter=2000).fit(X, y)


def report(model, X, y):
    p = model.predict_proba(X)[:, 1]
    base = np.full(len(y), y.mean())
    bins = [(round(float(p[k].mean()), 2), round(float(y[k].mean()), 2), int(k.sum()))
            for lo in np.arange(0, 1, .2) if (k := (p >= lo) & (p < lo + .2)).sum() > 20]
    return dict(rows=len(y), brier=round(float(((p - y) ** 2).mean()), 4), brier_constant=round(float(((base - y) ** 2).mean()), 4),
                said_vs_happened=bins)
