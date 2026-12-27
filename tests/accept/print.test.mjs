// Acceptance checks for prompts/3-print-sheet.md. Run: node --test tests/accept/print.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildSheet } from "../../web/sheet.js";
const read = p => readFileSync(new URL("../../web/" + p, import.meta.url), "utf8");
const D = JSON.parse(read("data.js").trim().replace(/^window\.PREP=/, "").replace(/;$/, ""));
const make = (series, more = {}) => buildSheet({ series, team: D.team, before: "5", gone: new Set(), picked: {}, ...more });
const all = [...D.next, ...D.past], first = D.next[0];

test("every series gives five players a side, three champions each", () => {
  for (const s of all) {
    const r = make(s);
    assert.equal(r.team, "Cloud9"); assert.equal(r.opponent, s.opponent); assert.equal(r.before, "5"); assert.equal(r.date, s.date ?? null);
    assert.deepEqual(r.ours.map(p => p.player), s.sheet.map(p => p.player)); assert.deepEqual(r.theirs.map(p => p.player), s.theirSheet.map(p => p.player));
    r.ours.forEach((p, i) => assert.deepEqual(p.rehearse.map(x => x.champion), s.sheet[i].rehearse.slice(0, 3).map(x => x.champion)));
    r.theirs.forEach((p, i) => assert.deepEqual(p.fallback.map(x => x.champion), s.theirSheet[i].rehearse.slice(0, 3).map(x => x.champion)));
  }
});
test("records and chances are copied from the data", () => {
  for (const before of ["3", "4", "5"]) {
    const p = make(first, { before }).ours[2], q = first.sheet[2];
    assert.deepEqual(p.usual, q.usual.map(u => ({ champion: u.champion, chance: u.gone[before], isGone: false })));
    assert.deepEqual(p.rehearse[0], { champion: q.rehearse[0].champion, officials: q.rehearse[0].officials, wins: q.rehearse[0].wins, ticked: false });
  }
  const f = make(first).theirs[0].fallback[0], g = first.theirSheet[0].rehearse[0];
  assert.deepEqual(f, { champion: g.champion, officials: g.officials, wins: g.wins });
});
test("champions already picked leave both sides", () => {
  const u = first.sheet[2].usual[0].champion, r = first.sheet[2].rehearse[0].champion, t = first.theirSheet[2].rehearse[0].champion;
  const s = make(first, { gone: new Set([u, r, t]) });
  assert.deepEqual(s.gone, [...new Set([u, r, t])].sort());
  assert.deepEqual(s.ours[2].usual[0], { champion: u, chance: 1, isGone: true });
  assert.ok(!s.ours.some(p => p.rehearse.some(x => [u, r, t].includes(x.champion)))); assert.ok(!s.theirs.some(p => p.fallback.some(x => [u, r, t].includes(x.champion))));
  assert.equal(s.ours[2].rehearse.length, 3); assert.equal(s.theirs[2].fallback.length, 3);
});
test("ticked champions replace the default three, in ranked order, unless gone", () => {
  const p = first.sheet[1], a = p.rehearse[4].champion, b = p.rehearse[1].champion, key = c => [first.opponent, p.player, c].join("|");
  const picked = { [key(a)]: 1, [key(b)]: 1 };
  assert.deepEqual(make(first, { picked }).ours[1].rehearse.map(x => [x.champion, x.ticked]), [[b, true], [a, true]]);
  assert.deepEqual(make(first, { picked, gone: new Set([b]) }).ours[1].rehearse.map(x => x.champion), [a]);
  assert.equal(make(first, { picked }).ours[0].rehearse.length, 3);
  assert.equal(make(first, { picked, gone: new Set([a, b]) }).ours[1].rehearse.length, 3);
});
test("a past series uses its own id for ticks and has no bans", () => {
  const s = D.past[0], p = s.sheet[0], c = p.rehearse[2].champion, r = make(s, { picked: { [[s.id, p.player, c].join("|")]: 1 } });
  assert.deepEqual(r.ours[0].rehearse.map(x => x.champion), [c]); assert.deepEqual(r.bans, []); assert.equal(r.banGames, 0);
});
test("bans are the first five, with the games behind them", () => {
  const r = make(first); assert.deepEqual(r.bans, first.tendencies.bans.slice(0, 5)); assert.equal(r.banGames, first.tendencies.games);
});
test("inputs are not changed", () => {
  const before = JSON.stringify(first), gone = new Set(["Ahri"]), picked = {}; make(first, { gone, picked });
  assert.equal(JSON.stringify(first), before); assert.deepEqual([...gone], ["Ahri"]); assert.deepEqual(picked, {});
});
test("the page has the button, the section and print styles", () => {
  const html = read("index.html"), js = read("app.js");
  assert.match(html, /Print one page/); assert.match(html, /id="sheet"/); assert.match(html, /@media print/);
  assert.match(js, /buildSheet/); assert.match(js, /beforeprint/); assert.match(js, /window\.print\(\)/);
});
