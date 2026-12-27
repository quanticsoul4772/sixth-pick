# Sixth Pick

In a Fearless series, a champion picked once is gone for everyone. By games 3 to 5, most picks come from outside a player's usual five. Sixth Pick tells a League of Legends coach which backup champions each player should rehearse before the series, and shows the match record behind each one.

## Run it

    pip install -r requirements.txt
    python app/fetch_leaguepedia.py data/raw 2024                       # about 30 minutes, resumable
    python app/backtest.py data/raw --test --save data/proof.json       # held-out score
    python app/export.py data/raw web/data.js --proof data/proof.json
    python -m http.server -d web 8000                                   # open http://localhost:8000
    python tests/test_pipeline.py
    node --test tests/accept/*.test.mjs

During a series, add champions as they are picked and the lists update.

## How it works

1. **Usual five.** A player's five most used champions, with recent games counting more.
2. **Chance gone.** A logistic model estimates how likely each one is to be picked by anyone before game 3, 4 or 5.
3. **Rehearse these.** A conditional logit ranks every other champion using the player's own record, what the role is playing, what is being banned, and what players with a similar pool use.
4. **The opponent.** The same sheet for their five players, their most repeated bans, and how often they leave their usual five in each game of a series.
5. **The printed page.** One button prints both sides, the bans and room for notes on a single sheet.
6. **The check.** Every series is scored with only the matches played before it. The list is compared with two simple lists of the same length: the role's most picked champions, and the player's own next most used.

The score says how often the list matches what players went on to play. It does not show that rehearsing those champions wins games. Scrims and solo queue are not in the data.

## Result

On 223 series from July to November 2026 that the method had not seen, 64% of picks in games 3 to 5 came from outside the player's usual five. The five-champion list contained 50% of those 2,074 picks, against 46% for each simple list. The lead is 3.6 points (95% interval 1.5 to 5.7).

## Built with

Junie, JetBrains' coding agent, built the printed coach sheet. `AI_SHOWCASE.md` says which agent wrote what and how it went.

## Data

Match records come from [Leaguepedia](https://lol.fandom.com) under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). `web/data.js` is derived from them and carries the same license. The code is MIT.

Sixth Pick is not endorsed by Cloud9 or Riot Games.
