// Acceptance checks for prompts/1-live-series.md. Run: node --test tests/accept/live.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const { available, burnedChance, onList } = await import("../../web/series.js");
const D = JSON.parse(readFileSync(new URL("../../web/data.js", import.meta.url), "utf8").trim().replace(/^window\.PREP=/, "").replace(/;$/, ""));

const player = { role: "Mid", player: "P", usual: ["A", "B", "C", "D", "E"].map(champion => ({ champion, gone: { 3: .4, 4: .5, 5: .6 } })),
  rehearse: ["F", "G", "H", "I", "J", "K", "L"].map(champion => ({ champion })) };

test("gone champions leave the list and the next ones move up in order", () => {
  assert.deepEqual(available(player, new Set(["F", "H"]), 5).rehearse.map(r => r.champion), ["G", "I", "J", "K", "L"]);
});
test("with nothing gone the list is the first five", () => {
  assert.deepEqual(available(player, new Set(), 5).rehearse.map(r => r.champion), ["F", "G", "H", "I", "J"]);
});
test("usual picks keep their order and say whether they are gone", () => {
  assert.deepEqual(available(player, new Set(["B"]), 5).usual.map(u => [u.champion, u.isGone]), [["A", false], ["B", true], ["C", false], ["D", false], ["E", false]]);
});
test("a short list is returned short, never padded", () => {
  assert.equal(available(player, new Set(["F", "G", "H", "I"]), 5).rehearse.length, 3);
});
test("the input is not changed", () => {
  const before = JSON.stringify(player); available(player, new Set(["A", "F"]), 5); assert.equal(JSON.stringify(player), before);
});
test("a champion marked gone shows 100%, any other keeps its estimate", () => {
  assert.equal(burnedChance(player.usual[0], "4", new Set(["A"])), 1); assert.equal(burnedChance(player.usual[0], "4", new Set()), .5);
});
test("the data file holds at least 15 ranked backups per player, none of them a usual pick", () => {
  for (const s of [...D.next, ...D.past]) for (const p of s.sheet) {
    assert.ok(p.rehearse.length >= 15, `${s.opponent} ${p.player}: ${p.rehearse.length}`);
    assert.ok(!p.rehearse.some(r => p.usual.some(u => u.champion === r.champion)));
  }
});
test("only the first n backups count as being on the list", () => {
  assert.equal(onList(player, "J", 5), true); assert.equal(onList(player, "K", 5), false); assert.equal(onList(player, "A", 5), false);
});
