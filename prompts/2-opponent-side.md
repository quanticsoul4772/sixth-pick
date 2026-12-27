# Pi prompt 2: the opponent's side

Prompt 1 is done: `web/series.js` and the live series controls exist and must keep working for both teams. Read `app/export.py`, `app/features.py`, `web/app.js` and `tests/accept/opponent.test.mjs` first.

**Goal.** Answer the two questions the judges list: what does this opponent repeat, and how does their draft change in games 3, 4 and 5?

**Build**
1. `app/export.py`, for every entry of `next` and `past`:
   - `theirSheet`: call the existing `sheet()` with the two lineups swapped, using the same models. For `past`, use the models trained before the cut-off, as `sheet` already does.
   - Leave the role order as Top, Jungle, Mid, Bot, Support.
2. `app/export.py`, for every entry of `next`, `tendencies`, from the opponent's Fearless series in the last 120 days of data:
   - `games`: how many of their games were counted.
   - `bans`: up to 8 of `{champion, count}`, bans made by that opponent, most frequent first, ties by name.
   - `offPoolByGame`: for each game number that occurs, `{picks, off}`, where `off` counts picks outside that player's usual five as it stood before that series. Use one `History` that only moves forward in time.
3. `web/app.js`: a two-way switch, our team or the opponent, that swaps the five columns. Our team is the default. For the opponent the lower list is titled "Likely to fall back on".
4. Under the opponent's columns, show the most repeated bans as "banned in X of N games", and the share of picks outside the usual five for games 1 to 5 as five bars with the counts written beside them. Hide a bar with fewer than 10 picks and say why.

**Rules**
- Same rules as prompt 1.
- Every percentage on the page has its count next to it.
- Nothing after a past series' start date may affect its sheets.

**Done when all of these pass**

    python tests/test_pipeline.py
    python app/export.py data/raw web/data.js --proof data/proof.json
    node --test tests/accept/live.test.mjs
    node --test tests/accept/opponent.test.mjs

If you have no shell, these are run for you after you finish. Then stop and list the files you changed. Do not commit or push.
