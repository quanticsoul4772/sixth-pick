"""Run: python tests/test_pipeline.py  (made-up games only, no download needed)"""
import json, random, sys, tempfile, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent / "app"))
import numpy as np
import backtest, burn
from dataset import ROLES, by_series, load_games
from features import NAMES, History, day

CH = {r: [f"{r}{i}" for i in range(14)] for r in ROLES}


def make(n=40, seed=1):
    rng, out = random.Random(seed), []
    for s in range(n):
        locked = set()
        for g in range(1, 6):
            picks = []
            for t in ("Red", "Blue"):
                for r in ROLES:
                    c = rng.choice([c for c in CH[r] if c not in locked]); locked.add(c)
                    picks.append((t, f"{t}-{r}", r, c, t == "Red"))
            out.append(dict(id=f"s{s}_{g}", date=f"2026-{1 + s // 28:02d}-{1 + s % 28:02d} {10 + g}:00:00", series=f"s{s}", number=g,
                            event="E", league="L", teams=["Blue", "Red"], bans={}, picks=picks))
    return out


class Pipeline(unittest.TestCase):
    def test_future_is_invisible(self):
        games = make(); cut = games[100]["date"]
        a, b = History(games), History([g for g in games if g["date"] < cut])
        for h in (a, b): h.advance(day(cut))
        self.assertEqual(a.rows("Red-Top", "Top", "Red", "Blue-Top", "L"), b.rows("Red-Top", "Top", "Red", "Blue-Top", "L"))

    def test_series_never_sees_itself(self):
        games = make(); s = by_series(games)[-1]
        changed = [dict(g, picks=[(t, p, r, "X" + c, w) for t, p, r, c, w in g["picks"]]) if g["series"] == s["id"] else g for g in games]
        x = [c for c in backtest.build(by_series(games), games, 5, "2026-01-01") if c["series"] == s["id"]]
        y = [c for c in backtest.build(by_series(changed), changed, 5, "2026-01-01") if c["series"] == s["id"]]
        for p, q in zip(x, y):
            self.assertEqual(p["champs"], q["champs"]); np.testing.assert_array_equal(p["X"], q["X"])

    def test_lists_are_same_length_and_outside_usual(self):
        games = make(); cases = backtest.build(by_series(games), games, 5, "2026-01-20")
        m = backtest.fit(cases, 1e-3); h = History(games)
        for c in cases:
            h.advance(day(c["date"])); usual = h.usual(c["player"], 5)
            for l in backtest.lists(c, m, 5).values():
                self.assertEqual(len(l), 5); self.assertEqual(len(set(l)), 5); self.assertFalse(set(l) & set(usual))

    def test_model_finds_a_planted_signal(self):
        rng = np.random.default_rng(0); cases = []
        for i in range(300):
            X = rng.normal(size=(20, len(NAMES))).astype(np.float32); names = [f"c{j}" for j in range(20)]
            cases.append(dict(X=X, champs=names, off=[names[int(X[:, 5].argmax())]]))
        self.assertGreater(backtest.fit(cases, 1e-4)["w"][5], 1)

    def test_repeats_mean_not_fearless(self):
        g = make(1); g[1]["picks"] = g[0]["picks"]
        self.assertFalse(by_series(g)[0]["fearless"]); self.assertTrue(by_series(make(1))[0]["fearless"])

    def test_gone_label(self):
        games = make(3); s = by_series(games)
        X, y, when, ids = burn.cases(s, History(games), 5, "2026-01-02")
        self.assertEqual(len(X), len(y)); self.assertTrue(set(y) <= {True, False})

    def test_bad_rosters_are_counted_not_used(self):
        with tempfile.TemporaryDirectory() as d:
            row = dict(GameId="g_1", MatchId="g", Link="p", Champion="A", Role="Top", Team="T", Side="1", PlayerWin="Yes", **{"DateTime UTC": "2026-01-01 00:00:00"})
            Path(d, "x.json").write_text(json.dumps(dict(tournament=dict(Name="N", League="L"), players=[row], drafts=[])))
            self.assertEqual(load_games(d), ([], {"incomplete roster": 1}))


if __name__ == "__main__":
    unittest.main()
