# How AI agents built Sixth Pick

Three coding agents worked on this project, each on parts with their own tests:

- **Claude** wrote the data pipeline, the models, the page, the opponent's side and every acceptance test.
- **Pi** wrote live series mode.
- **Junie**, JetBrains' coding agent, wrote the printed coach sheet: `web/sheet.js`, and its button, content and print styles in `web/app.js` and `web/index.html`. It ran as Junie CLI 26.12.2 on the free Junie Lite model.

## What working with Junie looked like

The task came with 8 acceptance tests written first and locked, plus short guidelines in `.junie/AGENTS.md`. Junie read the code, wrote the feature, and ran the tests itself. It took three passes.

| Pass | Asked for | Result |
|---|---|---|
| 1 | The one-page sheet | All 21 acceptance tests passed. On paper, the text was 10px and a third of the page was empty. |
| 2 | Readable text, tables named by team, room for notes | 13px text and still one page. But one player's percentage sat right against the next player's champion, so "79% Jarvan IV" could be read together. |
| 3 | A gap and a rule between players, clearer dates on past series | Fixed. |

**What we learned.** Passing tests did not mean the page was usable. Both real problems were found by printing the sheet and looking at it, so each went back to Junie as a concrete request. After pass 3 we printed all 36 series in Letter and A4, first as they are and then with 40 champions gone and up to five ticked per player. Every one fit on one page.

The prompts are in `prompts/3-print-sheet.md`, `4-print-sheet-feedback.md` and `5-print-sheet-fixes.md`. Junie's own output from each pass is in `.junie/runs/`.
