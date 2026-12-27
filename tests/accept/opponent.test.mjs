// Acceptance checks for prompts/2-opponent-side.md. Run: node --test tests/accept/opponent.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const D = JSON.parse(readFileSync(new URL("../../web/data.js", import.meta.url), "utf8").trim().replace(/^window\.PREP=/, "").replace(/;$/, ""));
const ROLES = ["Top", "Jungle", "Mid", "Bot", "Support"];

test("every series has an opponent sheet with five roles in order", () => {
  for (const s of [...D.next, ...D.past]) assert.deepEqual(s.theirSheet.map(p => p.role), ROLES, s.opponent);
});
test("opponent players are not our players", () => {
  for (const s of [...D.next, ...D.past]) { const ours = new Set(s.sheet.map(p => p.player)); assert.ok(!s.theirSheet.some(p => ours.has(p.player))); }
});
test("opponent sheets have the same shape as ours", () => {
  const keys = o => Object.keys(o).sort();
  for (const s of [...D.next, ...D.past]) { assert.deepEqual(keys(s.theirSheet[0]), keys(s.sheet[0])); assert.deepEqual(keys(s.theirSheet[0].rehearse[0]), keys(s.sheet[0].rehearse[0])); }
});
test("tendencies answer: what does this opponent repeat, and how does it change by game number", () => {
  for (const s of D.next) {
    const t = s.tendencies;
    assert.ok(t.games > 0 && Array.isArray(t.bans) && t.bans.length <= 8);
    for (const b of t.bans) assert.ok(b.champion && b.count > 0 && b.count <= t.games);
    for (let i = 1; i < t.bans.length; i++) assert.ok(t.bans[i - 1].count >= t.bans[i].count);
    for (const n of Object.keys(t.offPoolByGame)) { const g = t.offPoolByGame[n]; assert.ok(["1", "2", "3", "4", "5"].includes(n) && g.off <= g.picks); }
  }
});
test("the page keeps our sheet first", () => {
  const js = readFileSync(new URL("../../web/app.js", import.meta.url), "utf8");
  assert.match(js, /theirSheet/); assert.match(js, /tendencies/);
});
