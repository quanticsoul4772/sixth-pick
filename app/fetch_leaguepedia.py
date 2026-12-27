"""Download public pro match records from Leaguepedia (CC BY-SA 3.0) into data/raw as JSON.

Usage: python fetch_leaguepedia.py OUTDIR [first_year]
Resumable: a tournament that is already saved is skipped. Waits when the wiki asks it to slow down.
"""
import json, re, sys, time, urllib.parse, urllib.request
from pathlib import Path

API = "https://lol.fandom.com/api.php"
PAUSE = 3


def query(tables, fields, where, order):
    rows, offset, wait = [], 0, 30
    while True:
        params = dict(action="cargoquery", format="json", limit="500", offset=str(offset),
                      tables=tables, fields=fields, where=where, order_by=order)
        req = urllib.request.Request(API + "?" + urllib.parse.urlencode(params),
                                     headers={"User-Agent": "draft-research/0.1"})
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                body = json.load(r)
        except (OSError, ValueError) as e:
            body = {"error": {"code": str(e)}}
        if "error" in body:
            if wait > 1000:
                raise RuntimeError(body["error"])
            print("  waiting", wait, "s:", body["error"].get("code"), flush=True)
            time.sleep(wait)
            wait *= 2
            continue
        page = [x["title"] for x in body["cargoquery"]]
        rows += page
        time.sleep(PAUSE)
        if len(page) < 500:
            return rows
        offset += 500


def main():
    out = Path(sys.argv[1])
    first = int(sys.argv[2]) if len(sys.argv) > 2 else 2024
    out.mkdir(parents=True, exist_ok=True)
    tours = query("Tournaments", "Name,OverviewPage,League,Region,Year,DateStart,Date,TournamentLevel",
                  f'Year>="{first}" AND TournamentLevel="Primary"', "DateStart")
    (out / "tournaments.json").write_text(json.dumps(tours))
    print(len(tours), "tournaments", flush=True)
    today = time.strftime("%Y-%m-%d")
    played = [t for t in tours if t["DateStart"] and t["DateStart"] <= today]
    for t in sorted(played, key=lambda t: t["DateStart"], reverse=True):
        page = t["OverviewPage"]
        f = out / (re.sub(r"\W+", "_", page) + ".json")
        if f.exists():
            continue
        where = 'OverviewPage="%s"' % page.replace('"', '\\"')
        players = query("ScoreboardPlayers", "GameId,MatchId,Link,Champion,Role,Team,Side,PlayerWin,DateTime_UTC",
                        where, "GameId,Side,Role_Number")
        bans = "".join(f",Team{t}{k}{i}" for k in ("Ban", "Pick") for t in (1, 2) for i in range(1, 6))
        drafts = query("PicksAndBansS7", "GameId,MatchId,Team1,Team2,Winner,N_GameInMatch" + bans, where, "GameId") if players else []
        f.write_text(json.dumps({"tournament": t, "players": players, "drafts": drafts}))
        print(page, len(players) // 10, "games", len(drafts), "drafts", flush=True)


if __name__ == "__main__":
    main()
