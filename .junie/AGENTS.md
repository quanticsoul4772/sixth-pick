# Sixth Pick: guidelines for Junie

- Plain HTML, CSS and ES modules in `web/`. No packages, no build step, no network requests.
- Pure logic goes in its own small module without DOM access, like `web/series.js`. `web/app.js` does the DOM work.
- Escape every value put into HTML with the existing `esc`. Show player and team names through `name`.
- Reuse the colours and font already defined in `web/index.html`.
- Never edit `tests/`, `app/`, `web/data.js`, `web/series.js` or `video/`.
- Every percentage or claim on a page shows the count or source behind it where the data has one.
- Run `node --test tests/accept/*.test.mjs` and `node --check web/app.js` before you finish. Do not commit.
