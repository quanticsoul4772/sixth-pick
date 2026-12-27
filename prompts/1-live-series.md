# Pi prompt 1: live series mode

Work only in this repository. Read `README.md`, `web/app.js`, `web/index.html`, `app/export.py` and `tests/accept/live.test.mjs` before changing anything.

**Goal.** During a series the coach taps champions as they are picked, and each player's rehearsal list updates to what is still available.

**Build**
1. `web/series.js`, a plain ES module with three pure functions:
   - `available(player, gone, n)`: `player` is one entry of a sheet and `gone` is a Set of champion names. Return a new object with the same fields, where `usual` keeps its order and each entry gains `isGone`, and `rehearse` is the first `n` entries that are not gone, in the original order.
   - `burnedChance(usualEntry, before, gone)`: 1 if the champion is gone, otherwise `usualEntry.gone[before]`.
   - `onList(player, champion, n)`: whether the champion is among the first `n` backups.
2. `app/export.py`: export 15 ranked backups per player by default. The page still shows 5, and the past-series check still counts only the first 5: use `onList(p, c, 5)` there and for the "played" mark. Without this the check would look far better than it is.
3. `web/app.js`: load as a module and use these functions. For a next opponent, show a "Champions picked so far" search box that adds a champion as a removable chip. It accepts any champion in the data, and a champion can be added once.
4. Keep the chips per opponent in localStorage. Add an Undo button and a "New series" button that clears them.
5. For a past series, add a "Show after game" control (0 to the last game but one) that fills the chips from the games already played. The check table stays as it is.

**Rules**
- No new dependencies, no framework, no build step.
- Do not change `app/features.py`, `app/backtest.py`, `app/burn.py` or anything in `tests/`.
- Text from the data goes through `esc()`.
- Works at 390 px wide with no sideways scroll, in light and dark. Buttons are at least 44 px tall and work from the keyboard.

**Done when all of these pass**

    python tests/test_pipeline.py
    python app/export.py data/raw web/data.js --proof data/proof.json
    node --test tests/accept/live.test.mjs

If you have no shell, these are run for you after you finish. Then stop and list the files you changed. Do not commit or push.
