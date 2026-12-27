"""Walk through the games in time order and describe, for each player and champion, what was known then."""
import math
from bisect import bisect_left
from collections import Counter, defaultdict
from datetime import datetime

NAMES = ["mine_30d", "mine_120d", "mine_ever", "ever_played", "days_since", "role_21d", "role_60d",
         "league_45d", "banned_21d", "similar", "team_role", "opponent_120d", "rare_x_role", "similar_x_new"]


def day(s):
    return datetime.fromisoformat(s).timestamp() / 86400


class History:
    """Everything played before a moment in time. Call advance(t) first, then ask."""

    def __init__(self, games):
        self.queue = sorted(games, key=lambda g: g["date"])
        self.i = 0
        self.player = defaultdict(lambda: defaultdict(list))   # player -> champion -> [day]
        self.wins = defaultdict(Counter)                       # player -> champion -> wins
        self.role = defaultdict(list)                          # role -> [(day, champion, league)]
        self.bans = []                                         # [(day, champion)]
        self.team_role = defaultdict(list)                     # (team, role) -> [(day, champion, player)]
        self.pool = defaultdict(lambda: defaultdict(set))      # role -> champion -> players who used it
        self.cache = {}

    def advance(self, t):
        while self.i < len(self.queue) and day(self.queue[self.i]["date"]) < t:
            g = self.queue[self.i]
            d = day(g["date"])
            for team, player, role, champ, won in g["picks"]:
                self.player[player][champ].append(d)
                self.wins[player][champ] += won
                self.role[role].append((d, champ, g["league"]))
                self.team_role[team, role].append((d, champ, player))
                self.pool[role][champ].add(player)
            for bs in g["bans"].values():
                self.bans += [(d, b) for b in bs]
            self.i += 1
        self.now = t
        self.cache = {}

    def mine(self, player, half_life):
        return {c: sum(0.5 ** ((self.now - d) / half_life) for d in ds) for c, ds in self.player[player].items()}

    def recent(self, key, rows, days):
        """Share of recent rows per champion, cached until time moves."""
        if key not in self.cache:
            start = bisect_left(rows, (self.now - days,))
            n = Counter(r[1] for r in rows[start:])
            tot = sum(n.values()) or 1
            self.cache[key] = {c: v / tot for c, v in n.items()}
        return self.cache[key]

    def role_share(self, role, days):
        return self.recent(("role", role, days), self.role[role], days)

    def usual(self, player, size):
        """The player's most used champions, recent games counting more."""
        m = self.mine(player, 120)
        return [c for c, _ in sorted(m.items(), key=lambda x: (-x[1], x[0]))[:size]]

    def candidates(self, player, role):
        c = set(self.role_share(role, 200)) | set(self.player[player])
        return sorted(c)

    def similar(self, player, role):
        """How often players who share this player's champions also use each other champion."""
        pool = self.pool[role]
        m = self.mine(player, 180)
        tot = sum(m.values()) or 1
        out = Counter()
        for own, w in m.items():
            a = pool.get(own, set()) - {player}
            for c, users in pool.items():
                if c != own:
                    both = len(a & users)
                    out[c] += w / tot * both / math.sqrt((len(a) + 3) * (len(users) + 3))
        return out

    def rows(self, player, role, team, opponent, league):
        """[(champion, feature list)] for every candidate champion."""
        m30, m120 = self.mine(player, 30), self.mine(player, 120)
        r21, r60 = self.role_share(role, 21), self.role_share(role, 60)
        key = ("league", league, role)
        if key not in self.cache:
            self.recent(key, [x for x in self.role[role][-3000:] if x[2] == league], 45)
        lg = self.cache[key]
        ban = self.recent("ban", self.bans, 21)
        sim = self.similar(player, role)
        tr = Counter()
        for d, c, p in self.team_role[team, role][-60:]:
            if p != player:
                tr[c] += 0.5 ** ((self.now - d) / 120)
        opp = self.mine(opponent, 120) if opponent else {}
        games = sum(len(v) for v in self.player[player].values())
        out = []
        for c in self.candidates(player, role):
            ds = self.player[player].get(c, [])
            lr21 = math.log(r21.get(c, 0) + 0.003)
            s = sim.get(c, 0)
            out.append((c, [
                math.log1p(m30.get(c, 0)), math.log1p(m120.get(c, 0)), math.log1p(len(ds)), float(bool(ds)),
                math.log1p(self.now - ds[-1]) if ds else 7.0, lr21, math.log(r60.get(c, 0) + 0.003),
                math.log(lg.get(c, 0) + 0.005), math.log(ban.get(c, 0) + 0.002), s, math.log1p(tr[c]),
                math.log1p(opp.get(c, 0)), lr21 / math.sqrt(games + 1), s * (not ds)]))
        return out
