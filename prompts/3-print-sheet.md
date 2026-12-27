# Junie prompt: a one-page sheet coaches can print

Read `web/index.html`, `web/app.js`, `web/series.js` and `tests/accept/print.test.mjs` first.

**Goal.** A coach presses one button and gets a single printed page to take into the review room: what our players rehearse, what the opponent's players are likely to fall back on, and what the opponent keeps banning.

**Build**

1. `web/sheet.js`, no DOM, exporting `buildSheet({ series, team, before, gone, picked })`. `series` is one entry of `PREP.next` or `PREP.past`, `before` is "3", "4" or "5", `gone` is a Set of champions already picked, and `picked` is the object of ticked champions, whose keys are `[id, player, champion].join("|")` with `id = series.id || series.opponent`. It returns:
   - `team`, `opponent`, `before`, `date` (the past series' date, or null), `gone` (sorted array)
   - `ours`: for each entry of `series.sheet`, `{ role, player, usual, rehearse }`. `usual` is `{ champion, chance, isGone }` for each usual pick, where `chance` comes from `burnedChance`. `rehearse` is the player's ticked champions that are still available, in ranked order. If none are ticked, it is the first three still available. Each is `{ champion, officials, wins, ticked }`.
   - `theirs`: for each entry of `series.theirSheet`, `{ role, player, fallback }`, the first three champions still available as `{ champion, officials, wins }`.
   - `bans`: the first five of `series.tendencies.bans` and `banGames`, its `games`. For a past series there are no tendencies: `[]` and 0.
   - It must not change its inputs.
2. A "Print one page" button right after "Copy this list". It fills a `<section id="sheet">` from `buildSheet` and calls `window.print()`. Also refill the section on the `beforeprint` event, so Ctrl+P gives the same page. The section is hidden on screen.
3. Print styles: only `#sheet` is printed. Black text on white, readable without colour. It must fit on ONE page in both Letter and A4 portrait, for every series, with at least 10px text. Order on the page: title "Sixth Pick: Cloud9 against FlyQuest" with "before game 5" and the past date if there is one; champions already gone, if any; a table of our five players (role and player, usual five with chance gone, rehearse with "7 of 13 won"); a table of their five players with fallbacks; bans as "Nocturne, 13 of 25 games"; four ruled lines headed "Notes"; the Leaguepedia credit with its licence and "Not endorsed by Cloud9 or Riot Games."
   Write 0 officials as "never in officials".

**Done when** `node --test tests/accept/*.test.mjs` passes and `node --check` accepts `web/app.js` and `web/sheet.js`. Then list the files you changed and stop.
