// Records the captioned demo video from the real page, one still per step.
//   node video/record.mjs OUT.mp4      needs playwright and ffmpeg
// Edit the shot and card lines to change the script. Every state shown comes from clicking the live page.
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, extname, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT || "playwright");
const root = join(dirname(fileURLToPath(import.meta.url)), "..", "web"), out = process.argv[2], tmp = mkdtempSync(join(tmpdir(), "video-"));
const type = { ".html": "text/html", ".js": "text/javascript" };
const FRAME = `<style>body{margin:0;background:#06151d;overflow:hidden}iframe{border:0;width:1280px;height:624px;display:block;background:#fff}p{margin:0;height:96px;display:flex;align-items:center;justify-content:center;text-align:center;padding:0 50px;color:#fff;font:600 28px/1.25 Archivo,Arial,sans-serif}
div{position:absolute;inset:0;background:#19b0ee;color:#06151d;display:grid;align-content:center;padding:0 105px;font:800 64px/1.05 "Archivo Narrow",Archivo,Arial,sans-serif}img{position:absolute;top:0;left:0;width:1280px;height:624px;object-fit:cover;object-position:top;background:#fff}div small{font:500 30px/1.35 Archivo,Arial,sans-serif;margin-top:36px;max-width:1400px}</style><iframe src="/index.html"></iframe><p></p><div hidden></div><img hidden><style>[hidden]{display:none!important}</style>`;
const server = createServer((q, r) => {
  const path = q.url.split("?")[0];
  try { const b = path === "/" ? FRAME : readFileSync(join(root, path)); r.setHeader("content-type", type[extname(path)] || "text/html"); r.end(b); } catch { r.statusCode = 404; r.end(); }
}).listen(0);
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5, colorScheme: "light" });
await page.goto(`http://localhost:${server.address().port}/`);
const app = page.frames().find(f => f.url().endsWith("index.html")); await app.waitForSelector("article");
const shots = [];
const D = JSON.parse(readFileSync(join(root, "data.js"), "utf8").trim().replace(/^window\.PREP=/, "").replace(/;$/, ""));

async function shot(caption, seconds) {
  await page.evaluate(c => { document.querySelector("p").textContent = c; document.querySelector("div").hidden = true; document.querySelector("img").hidden = true; }, caption);
  await snap(seconds);
}
async function card(title, text, seconds) {
  await page.evaluate(([a, b]) => { document.querySelector("img").hidden = true; const d = document.querySelector("div"); d.hidden = false; d.textContent = a; const s = document.createElement("small"); s.textContent = b; d.append(s); }, [title, text]);
  await snap(seconds);
}
// The printed sheet: the same page, laid out for paper.
async function paper(caption, seconds, part) {
  const p = await browser.newPage({ viewport: { width: 816, height: 1056 }, deviceScaleFactor: 2 });
  await p.goto(`http://localhost:${server.address().port}/index.html`); await p.waitForSelector("article");
  await p.emulateMedia({ media: "print" }); await p.evaluate(() => dispatchEvent(new Event("beforeprint")));
  await p.addStyleTag({ content: "@media print{#sheet{padding:26px 29px!important}}" });
  const src = "data:image/png;base64," + (await p.screenshot()).toString("base64"); await p.close();
  await page.evaluate(([c, s, where]) => { document.querySelector("p").textContent = c; const i = document.querySelector("img"); i.src = s; i.style.objectPosition = where; i.hidden = false; return i.decode(); }, [caption, src, part]);
  await snap(seconds);
}
async function snap(seconds) { const f = join(tmp, `${shots.length}.jpg`); await page.screenshot({ path: f, type: "jpeg", quality: 92 }); shots.push([f, seconds]); }
const to = y => app.evaluate(v => scrollTo(0, v), y);
const see = async (sel, gap = 20) => to(await app.evaluate(([s, g]) => document.querySelector(s).getBoundingClientRect().top + scrollY - g, [sel, gap]));
const ring = sel => app.evaluate(s => { document.querySelectorAll("[data-ring]").forEach(e => { e.style.outline = ""; e.removeAttribute("data-ring"); }); const e = s && document.querySelector(s); if (e) { e.style.outline = "5px solid #e2371f"; e.style.outlineOffset = "3px"; e.dataset.ring = 1; } }, sel);
const add = async c => { await app.fill("#pick", c); await app.press("#pick", "Enter"); await app.evaluate(() => document.activeElement.blur()); };

const t = D.proof.test, pct = x => Math.round(x * 100) + "%";
const past = D.past.findIndex(s => s.games.length >= 4), ps = D.past[past];

await card("Sixth Pick", "In a Fearless series, a champion picked once is gone for both teams. So what does each player rehearse for games 3, 4 and 5?", 8);
await card(`${pct(D.proof.outside_usual)} of late picks`, `In ${t.series} pro series, that share of picks in games 3 to 5 came from outside the player's usual five champions.`, 8);
await ring("#series"); await shot("Choose the next opponent", 5);
await ring("article:nth-child(3)"); await see("#board"); await shot("Each player's usual five, and the chance each one is gone before game 5", 8);
await ring("article:nth-child(3) .r"); await shot("Then five backups to rehearse, with the record behind each one", 9);
await to(0); await app.click('[data-b="3"]'); await ring("article:nth-child(3)"); await see("#board"); await shot("Before game 3, fewer of them are likely to be gone", 5);
await to(0); await app.click('[data-b="5"]'); await ring("#pick"); await shot("During the series, add champions as they are picked", 5);
const mid = D.next[0].sheet[2];
for (const c of [mid.usual[0].champion, mid.rehearse[0].champion]) { await add(c); await ring("#chips"); await shot(`${c} is gone`, 4); }
await ring("article:nth-child(3)"); await see("#board"); await shot("Every list moves on to what is still available", 8);
const them = D.next[0].opponent, t0 = D.next[0].tendencies, ban = t0.bans[0];
await to(0); await app.click('[data-side="theirs"]'); await ring("#side"); await shot(`Switch to ${them}'s players`, 4);
await ring("article:nth-child(3)"); await see("#board"); await shot("The same for the opponent: what each player is likely to fall back on", 8);
await ring("#habits ol"); await see("#habits"); await shot(`What they repeat: ${ban.champion} banned in ${ban.count} of ${t0.games} games`, 8);
await ring("#habits .two > div:last-child"); await shot("And how often they leave their usual five, game by game, with the counts", 8);
await to(0); await app.click('[data-side="ours"]');
await ring(null); await app.selectOption("#series", "p" + past); await to(0); await ring("#series"); await shot("Check it against a real series Cloud9 already played", 6);
await ring(null); await see("#past"); await shot("The sheet used only earlier matches. Blue was on the list, red was missed", 10);
await see("#proof"); await shot(`On series it had never seen, the list held ${pct(t.rate.model)} of new late picks. Simple lists held ${pct(Math.max(...Object.entries(t.rate).filter(([k]) => k !== "model").map(([, v]) => v)))}`, 10);
await app.selectOption("#series", "n0"); await to(0); await ring("#print"); await shot("One button prints a page for the review room", 5);
await paper("Both teams on one sheet, built by Junie, the JetBrains coding agent", 7, "top");
await paper("With the bans they repeat and room for notes", 5, "50% 62%");
await card("Sixth Pick", "Know what to practice before the champions are gone.\nMatch records: Leaguepedia, CC BY-SA 3.0. Not endorsed by Cloud9 or Riot Games.", 7);

await browser.close(); server.close();
const listFile = join(tmp, "list.txt");
writeFileSync(listFile, shots.map(([f, s]) => `file '${f}'\nduration ${s}`).join("\n") + `\nfile '${shots.at(-1)[0]}'\n`);
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", listFile, "-vf", "fps=10,format=yuv420p", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-movflags", "+faststart", out]);
console.log(shots.length, "shots,", shots.reduce((a, [, s]) => a + s, 0), "seconds,", tmp);
