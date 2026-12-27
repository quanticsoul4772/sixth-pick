# Junie prompt: two fixes to the printed sheet

Change only `web/app.js` and `web/index.html`.

1. In our table the chance of one player touches the champion of the next ("79% Jarvan IV"), so it can be read against the wrong name. Give the five columns a clear gap of at least 18px and a thin vertical rule between them. Label the first list "Usual five, chance gone". Nothing may be cut off, and it must still fit on one page in the worst case.
2. For a past series the credit says two different things about dates. For a past series it must say only: records from Leaguepedia with the licence link, "This sheet uses only matches played before <date>.", and the not-endorsed line. Keep the credit for a coming series as it is.

Finish as in `prompts/3-print-sheet.md`: run the tests and both syntax checks, list the changed files, do not commit.
