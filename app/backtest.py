"""Score the rehearsal list on series it has not seen, next to simpler lists of the same length.

For every player in a no-repeat (Fearless) series: hide the series, list N fallback champions outside
the player's usual picks, then check the off-pool champions they really played in games 3 to 5.
"""
import argparse, json, random
from collections import defaultdict
import numpy as np
from scipy.optimize import minimize
from dataset import by_series, load_games
from features import NAMES, History, day


def build(series, games, usual_size, start, late=3):
    h, out = History(games), []
    for s in series:
        if s["date"] < start or not s["fearless"]:
            continue
        h.advance(day(s["date"]))
        g0 = s["games"][0]
        lineup = {(t, r): p for t, p, r, _, _ in g0["picks"]}
        actual = defaultdict(list)
        for g in s["games"]:
            for t, p, r, c, w in g["picks"]:
                if g["number"] >= late:
                    actual[p].append(c)
        for (team, role), player in lineup.items():
            if player not in actual:
                continue
            usual = h.usual(player, usual_size)
            off = [c for c in actual[player] if c not in usual]
            rows = [x for x in h.rows(player, role, team, next((p for (t, r), p in lineup.items() if r == role and t != team), None), g0["league"]) if x[0] not in usual]
            champs = [c for c, _ in rows]
            m = h.mine(player, 120)
            meta = h.role_share(role, 45)
            out.append(dict(series=s["id"], date=s["date"], league=g0["league"], team=team, player=player, role=role, late=len(actual[player]),
                            off=off, champs=champs, X=np.array([x for _, x in rows], dtype=np.float32).reshape(-1, len(NAMES)),
                            own=np.array([m.get(c, 0) for c in champs]), meta=np.array([meta.get(c, 0) for c in champs]),
                            played=sum(len(v) for v in h.player[player].values())))
    return out


def fit(cases, l2):
    """Conditional logit: which candidate did the player actually go to?"""
    A = np.vstack([c["X"] for c in cases]); mu, sd = A.mean(0), A.std(0) + 1e-6
    items = [((c["X"] - mu) / sd, [c["champs"].index(o) for o in c["off"] if o in c["champs"]]) for c in cases]
    items = [x for x in items if x[1]]
    Z = np.vstack([x for x, _ in items]); sizes = [len(x) for x, _ in items]; idx = np.r_[0, np.cumsum(sizes)[:-1]]
    grp = np.repeat(np.arange(len(items)), sizes); y = np.zeros(len(Z)); k = np.zeros(len(items))
    for i, (_, hit) in enumerate(items):
        for j in hit: y[idx[i] + j] += 1
        k[i] = len(hit)

    def loss(w):
        u = Z @ w
        m = np.maximum.reduceat(u, idx); e = np.exp(u - m[grp]); s = np.add.reduceat(e, idx); p = e / s[grp]
        n = k.sum()
        return -(y @ u - k @ (m + np.log(s))) / n + l2 * w @ w, Z.T @ (p * k[grp] - y) / n + 2 * l2 * w
    w = minimize(loss, np.zeros(Z.shape[1]), jac=True, method="L-BFGS-B").x
    return dict(w=w, mu=mu, sd=sd)


def score(model, X):
    return ((X - model["mu"]) / model["sd"]) @ model["w"]


def top(case, values, n):
    return [case["champs"][i] for i in sorted(range(len(values)), key=lambda i: (-values[i], case["champs"][i]))[:n]]


def lists(case, model, n):
    own_then_meta = case["own"] * 1000 + case["meta"]
    return {"model": top(case, score(model, case["X"]), n), "role's most picked": top(case, case["meta"], n),
            "player's own next picks": top(case, own_then_meta, n)}


def evaluate(cases, model, n):
    """Hit rate per list, plus a series-level bootstrap interval on the lead over the better simple list."""
    per = defaultdict(lambda: defaultdict(lambda: [0, 0]))
    for c in cases:
        for name, l in lists(c, model, n).items():
            cell = per[name][c["series"]]
            cell[0] += sum(o in l for o in c["off"]); cell[1] += len(c["off"])
    rate = {k: sum(a for a, _ in v.values()) / max(1, sum(b for _, b in v.values())) for k, v in per.items()}
    best = max((k for k in rate if k != "model"), key=rate.get)
    ids, rng, diffs = list(per["model"]), random.Random(0), []
    a = np.array([[per["model"][i][0], per[best][i][0], per["model"][i][1]] for i in ids], float)
    for _ in range(2000):
        s = a[np.random.default_rng(rng.randrange(1 << 30)).integers(0, len(a), len(a))].sum(0)
        diffs.append((s[0] - s[1]) / s[2])
    return dict(off_pool_picks=int(a[:, 2].sum()), series=len(ids), rate={k: round(v, 4) for k, v in rate.items()},
                lead=round(rate["model"] - rate[best], 4), lead_95=[round(float(x), 4) for x in np.percentile(diffs, [2.5, 97.5])], versus=best)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("raw"); ap.add_argument("--usual", type=int, default=5); ap.add_argument("--n", type=int, default=5)
    ap.add_argument("--train-from", default="2025-02-01"); ap.add_argument("--valid-from", default="2026-03-15")
    ap.add_argument("--test-from", default="2026-07-01"); ap.add_argument("--test", action="store_true"); ap.add_argument("--save", help="write the held-out result here")
    a = ap.parse_args()
    games, dropped = load_games(a.raw)
    cases = build(by_series(games), games, a.usual, a.train_from)
    tr = [c for c in cases if c["date"] < a.valid_from]; va = [c for c in cases if a.valid_from <= c["date"] < a.test_from]
    te = [c for c in cases if c["date"] >= a.test_from]
    print(len(games), "games", dropped, "players x series:", len(tr), len(va), len(te))
    print("share of game 3-5 picks outside usual pool:", round(sum(len(c["off"]) for c in va) / sum(c["late"] for c in va), 3))
    best = max((fit(tr, l) for l in (1e-4, 1e-3, 1e-2)), key=lambda m: evaluate(va, m, a.n)["rate"]["model"])
    print("valid", json.dumps(evaluate(va, best, a.n)))
    print({n: round(float(w), 2) for n, w in zip(NAMES, best["w"])})
    if a.test:
        final = fit(tr + va, 1e-3)
        result = dict(test_from=a.test_from, usual=a.usual, n=a.n, test=evaluate(te, final, a.n),
                      outside_usual=round(sum(len(c["off"]) for c in te) / sum(c["late"] for c in te), 4),
                      cloud9=evaluate([c for c in te if c["team"] == "Cloud9"], final, a.n))
        print("TEST", json.dumps(result, indent=1))
        if a.save:
            open(a.save, "w").write(json.dumps(result, indent=1))
