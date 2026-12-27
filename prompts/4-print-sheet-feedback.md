# Junie prompt: make the printed sheet readable across a table

The printed page works, but its text is small and the bottom third of the page is empty. Change only `web/app.js`, `web/index.html` and `web/sheet.js`.

1. Body text at least 13px in print, player names 16px, title 26px. It must still fit on ONE page in Letter and A4 portrait in the worst case: 40 champions gone and five ticked champions for each of our players.
2. `buildSheet` returns at most five ticked champions per player.
3. Name the two tables by team, for example "Cloud9" and "FlyQuest", not "Our players" and "Their players". Head the bans "FlyQuest's most repeated bans". Leave the whole bans part out for a past series.
4. In our table, put each usual pick on its own line with its chance aligned right, and "gone" instead of 100% for a picked champion, struck through. In their table, put the three fallbacks side by side in three columns, so that each player takes one row. Show the record as "Olaf, 2 of 3 won". No dashes between champion and record.
5. For a past series, the credit must say that the sheet uses only matches played before that date. Keep the Leaguepedia credit and licence.
6. The four note lines share the space left at the bottom of the page and are at least 24px apart.

Finish as in `prompts/3-print-sheet.md`: run the tests and both syntax checks, list the changed files, do not commit.
