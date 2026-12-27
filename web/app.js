import { available, burnedChance, onList } from "./series.js";
import { buildSheet } from "./sheet.js";
{
  const D = window.PREP, $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const pct = x => Math.round(x * 100) + "%";
  const name = p => p.replace(/ \(.*\)$/, "");
  const when = d => new Date(d + "T12:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  const SHOW = 5;                                   // backups on screen, and the length the check counts
  const KEY = "sixth-pick-v1", GONE = "sixth-pick-gone-v1";
  let before = "5", side = "ours", current, id, shown = [], picked = {}, gone = {};
  const read = k => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
  picked = read(KEY); gone = read(GONE);
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const list = () => gone[id] || [];
  const sheetNow = () => side === "ours" ? current.sheet : current.theirSheet;
  const goneSet = () => new Set(list());

  // Every champion that appears anywhere in the data: the search box accepts these.
  const pool = new Set();
  for (const s of [...D.next, ...D.past]) {
    for (const p of [...s.sheet, ...s.theirSheet]) { for (const u of p.usual) pool.add(u.champion); for (const r of p.rehearse) pool.add(r.champion); }
    for (const g of s.games || []) for (const side of [g.ours, g.theirs]) for (const c of Object.values(side)) if (c) pool.add(c);
  }
  const champs = [...pool].sort();
  const match = q => champs.find(c => c.toLowerCase() === q.trim().toLowerCase());
  $("champs").innerHTML = champs.map(c => `<option value="${esc(c)}"></option>`).join("");

  const option = (v, t) => `<option value="${v}">${esc(t)}</option>`;
  $("series").innerHTML =
    `<optgroup label="Next opponent, home league">${D.next.map((s, i) => s.home ? option("n" + i, name(s.opponent)) : "").join("")}</optgroup>` +
    `<optgroup label="Next opponent, international">${D.next.map((s, i) => s.home ? "" : option("n" + i, name(s.opponent))).join("")}</optgroup>` +
    `<optgroup label="Check a past series">${D.past.map((s, i) => option("p" + i, `${name(s.opponent)}, ${when(s.date)}`)).join("")}</optgroup>`;

  const why = r => {
    const own = r.officials ? `${r.officials} official${r.officials > 1 ? "s" : ""}, ${r.wins} won` : "Never in officials";
    const role = r.role_games ? `${r.role_games} pro games in this role lately` : "Rare in this role lately";
    const link = !r.officials && r.link ? `. ${r.link.players} pros play it alongside ${r.link.champion}` : "";
    return `${own}. ${role}${link}`;
  };

  // Champions a player really went to in games 3 to 5 that were outside the usual five.
  const offPool = (s, p) => s.games.filter(g => g.number >= 3).map(g => g[side][p.role]).filter(c => c && !p.usual.some(u => u.champion === c));

  function draw() {
    const v = $("series").value, past = v[0] === "p";
    current = (past ? D.past : D.next)[+v.slice(1)];
    id = past ? current.id : current.opponent;
    $("livenext").hidden = past; $("liveacts").hidden = past; $("livepast").hidden = !past;
    $("pickmsg").textContent = "";
    if (past) drawAfter();
    drawChips();
    drawBoard(past);
    drawHabits(past);
    $("past").hidden = !past;
    if (past) drawPast();
  }

  function drawBoard(past) {
    const out = goneSet();
    shown = sheetNow().map(p => available(p, out, SHOW));
    document.querySelectorAll("#before button").forEach(b => b.setAttribute("aria-pressed", b.dataset.b === before));
    $("side").innerHTML = [["ours", D.team], ["theirs", current.opponent]].map(([v, t]) =>
      `<button type="button" data-side="${v}" aria-pressed="${v === side}">${esc(name(t))}</button>`).join("");
    $("board").innerHTML = sheetNow().map((p, i) => {
      const a = shown[i], need = D.need[p.player], played = past ? offPool(current, p) : [];
      return `<article><h2>${esc(name(p.player))}</h2><p>${p.role}${need && need.late && !past ? `. Left the usual five in ${need.off} of ${need.late} late games in 2026` : ""}</p>
      <h3>Usual five, chance gone</h3>${a.usual.map(u => {
        const c = burnedChance(u, before, out);
        return `<div class="u${c >= .5 ? " hot" : ""}${u.isGone ? " out" : ""}"><span>${esc(u.champion)}</span><span>${u.isGone ? "gone" : pct(c)}</span><i><b style="width:${pct(c)}"></b></i></div>`;
      }).join("")}
      <h3>${side === "ours" ? "Rehearse these" : "Likely to fall back on"}</h3>${a.rehearse.map(r => {
        const k = [id, p.player, r.champion].join("|"), hit = played.includes(r.champion) && onList(p, r.champion, SHOW);
        return `<button type="button" class="r${hit ? " hit" : ""}" data-k="${esc(k)}" aria-pressed="${!!picked[k]}"><strong>${esc(r.champion)}</strong><small>${esc(why(r))}</small></button>`;
      }).join("")}</article>`;
    }).join("");
  }

  // What the opponent repeats. Only for a coming series: a past one would need its own cut-off date.
  function drawHabits(past) {
    const t = current.tendencies, on = side === "theirs" && !past && t.games > 0, MIN = 10;
    $("habits").hidden = !on;
    if (!on) return;
    const games = Object.entries(t.offPoolByGame).sort(([a], [b]) => a - b), few = games.filter(([, g]) => g.picks < MIN);
    $("habits").innerHTML = `<h2>What ${esc(name(current.opponent))} repeats</h2>
      <p class="note">From ${t.games} Fearless games in the 120 days before ${when(D.through)}.</p><div class="two">
      <div><h3>Most repeated bans</h3><ol>${t.bans.map(b => `<li><strong>${esc(b.champion)}</strong> banned in ${b.count} of ${t.games} games</li>`).join("")}</ol></div>
      <div><h3>Picks from outside the usual five</h3>${games.filter(([, g]) => g.picks >= MIN).map(([n, g]) =>
        `<div class="u"><span>Game ${n}</span><span>${pct(g.off / g.picks)}, ${g.off} of ${g.picks} picks</span><i><b style="width:${pct(g.off / g.picks)}"></b></i></div>`).join("")}
      ${few.length ? `<p class="note">${few.map(([n, g]) => `Game ${n} (${g.picks} picks)`).join(" and ")} left out: fewer than ${MIN} picks is too few to judge.</p>` : ""}</div></div>`;
  }

  function drawChips() {
    const l = list();
    $("chips").innerHTML = l.length
      ? l.map(c => `<li><button type="button" class="chip" data-c="${esc(c)}" aria-label="Remove ${esc(c)}"><b>${esc(c)}</b><span aria-hidden="true">&times;</span></button></li>`).join("")
      : `<li><p>No champions picked yet.</p></li>`;
  }

  function drawAfter() {
    const last = Math.max(0, current.games.length - 1);
    $("after").innerHTML = Array.from({ length: last + 1 }, (_, k) => option(k, k)).join("");
    $("after").value = String(Math.min(afterOf(), last));
  }

  // How many games of a past series the chips already cover.
  function afterOf() {
    const out = goneSet();
    let k = 0;
    for (const g of current.games) {
      const cs = [...Object.values(g.ours), ...Object.values(g.theirs)].filter(Boolean);
      if (cs.length && cs.every(c => out.has(c))) k = g.number; else break;
    }
    return Math.min(k, Math.max(0, current.games.length - 1));
  }

  function setAfter(k) {
    const seen = [];
    for (const g of current.games.slice(0, k)) for (const c of [...Object.values(g.ours), ...Object.values(g.theirs)]) if (c && !seen.includes(c)) seen.push(c);
    gone[id] = seen; save(GONE, gone);
    drawChips(); drawBoard(true); drawPast();
  }

  function add(champion) {
    const l = list();
    if (l.includes(champion)) { $("pickmsg").textContent = `${champion} is already picked.`; return; }
    gone[id] = l.concat(champion); save(GONE, gone);
    $("pickmsg").textContent = `${champion} added.`;
    drawChips(); drawBoard(false);
  }

  function drop(champion) {
    gone[id] = list().filter(c => c !== champion); save(GONE, gone);
    const past = $("series").value[0] === "p";
    drawChips(); drawBoard(past);
    if (past) { $("after").value = String(afterOf()); drawPast(); }
  }

  function drawPast() {
    let hit = 0, all = 0;
    const cell = (g, p) => {
      const c = g[side][p.role], off = g.number >= 3 && !p.usual.some(u => u.champion === c), ok = onList(p, c, SHOW);
      if (off) { all++; hit += ok; }
      return `<td class="${off ? "new " + (ok ? "hit" : "miss") : ""}">${esc(c || "")}</td>`;
    };
    const rows = current.games.map(g => `<tr><td>Game ${g.number}, ${g.won ? "won" : "lost"}</td>${sheetNow().map(p => cell(g, p)).join("")}</tr>`).join("");
    const line = all ? `${hit} of ${all} new champions in games 3 to 5 were on the list` : "Nobody left their usual five after game 2";
    $("past").innerHTML = `<h2>${line}</h2><p class="note">The sheet above uses only matches played before ${when(current.date)}. Bold marks a champion from outside the usual five in games 3 to 5: blue was on the list, red was not.</p>
    <div class="scroll"><table><thead><tr><th>${esc(D.team)} against ${esc(name(current.opponent))}</th>${sheetNow().map(p => `<th>${esc(name(p.player))}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table></div>`;
  }

  function proof() {
    const t = D.proof; if (!t) return;
    const m = t.test, simple = Object.entries(m.rate).filter(([k]) => k !== "model");
    $("proof").innerHTML = `<h2>How often the list is right</h2><dl>
      <div><dt>${pct(m.rate.model)}</dt><dd>of new late-game champions were on this list</dd></div>
      ${simple.map(([k, v]) => `<div><dt>${pct(v)}</dt><dd>for a same-length list of the ${esc(k)}</dd></div>`).join("")}
      <div><dt>${m.off_pool_picks.toLocaleString("en-US")}</dt><dd>champions checked, in ${m.series} series the method had not seen</dd></div></dl>
      <p class="note">This checks whether the list matches what players went on to play. It can't show that rehearsing them wins games, and it can't see scrims or solo queue.</p>`;
  }

  function fillSheet() {
    const s = buildSheet({ series: current, team: D.team, before, gone: goneSet(), picked });
    const record = r => r.officials ? `${r.wins} of ${r.officials} won` : "never in officials";
    const credit = s.date
      ? `Records from <a href="https://lol.fandom.com">Leaguepedia</a>, <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>. This sheet uses only matches played before ${esc(when(s.date))}. Not endorsed by Cloud9 or Riot Games.`
      : `Match records through ${esc(when(D.through))} from <a href="https://lol.fandom.com">Leaguepedia</a>, <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>; ${esc(D.games.toLocaleString("en-US"))} games since January 2024. Officials are counted from then. ${esc(name(D.team))}'s lineup is from its last official game, ${esc(when(D.lineup_from))}. Not endorsed by Cloud9 or Riot Games.`;
    const people = rows => `<table class="sheet-ours"><thead><tr>${rows.map(p =>
      `<th scope="col"><strong>${esc(name(p.player))}</strong><br>${esc(p.role)}</th>`).join("")}</tr></thead><tbody><tr>${rows.map(p =>
      `<td><strong class="sheet-list-title">Usual five, chance gone</strong>${p.usual.map(u =>
        `<div class="sheet-line"><span${u.isGone ? ' class="sheet-gone-champion"' : ""}>${esc(u.champion)}</span><span class="sheet-chance">${u.isGone ? "gone" : esc(pct(u.chance))}</span></div>`).join("")}
      <strong class="sheet-list-title">Rehearse</strong>${p.rehearse.map(r =>
        `<div class="sheet-line">${esc(r.champion)}, ${esc(record(r))}</div>`).join("")}</td>`).join("")}</tr></tbody></table>`;
    const opponents = rows => `<table class="sheet-theirs"><thead><tr><th scope="col">Player / role</th><th scope="col">Fallback 1</th><th scope="col">Fallback 2</th><th scope="col">Fallback 3</th></tr></thead><tbody>${rows.map(p =>
      `<tr><th scope="row"><strong>${esc(name(p.player))}</strong><br>${esc(p.role)}</th>${Array.from({ length: 3 }, (_, i) => {
        const r = p.fallback[i];
        return `<td>${r ? `${esc(r.champion)}, ${esc(record(r))}` : ""}</td>`;
      }).join("")}</tr>`).join("")}</tbody></table>`;
    $("sheet").innerHTML = `<h1>Sixth Pick: ${esc(name(s.team))} against ${esc(name(s.opponent))}</h1>
      <p class="sheet-sub">before game ${esc(s.before)}${s.date ? ` · ${esc(when(s.date))}` : ""}</p>
      ${s.gone.length ? `<p class="sheet-gone"><strong>Champions already gone:</strong> ${s.gone.map(esc).join(", ")}</p>` : ""}
      <h2>${esc(name(s.team))}</h2>${people(s.ours)}
      <h2>${esc(name(s.opponent))}</h2>${opponents(s.theirs)}
      ${s.date ? "" : `<h2>${esc(name(s.opponent))}'s most repeated bans</h2>${s.bans.length
        ? `<ul class="sheet-bans">${s.bans.map(b => `<li>${esc(b.champion)}, ${esc(b.count)} of ${esc(s.banGames)} games</li>`).join("")}</ul>`
        : "<p>No ban tendencies available.</p>"}`}
      <div class="sheet-bottom"><h2 class="sheet-notes-title">Notes</h2><ol class="sheet-notes"><li></li><li></li><li></li><li></li></ol>
      <p class="sheet-credit">${credit}</p></div>`;
  }

  $("f").addEventListener("submit", e => e.preventDefault());
  $("series").addEventListener("change", draw);
  $("before").addEventListener("click", e => { if (e.target.dataset.b) { before = e.target.dataset.b; draw(); } });
  $("side").addEventListener("click", e => {
    const v = e.target.dataset.side; if (!v) return;
    side = v; draw(); $("side").querySelector(`[data-side=${v}]`).focus();
  });
  $("board").addEventListener("click", e => {
    const b = e.target.closest(".r"); if (!b) return;
    const k = b.dataset.k; if (picked[k]) delete picked[k]; else picked[k] = 1;
    b.setAttribute("aria-pressed", !!picked[k]); save(KEY, picked);
  });
  $("pickf").addEventListener("submit", e => {
    e.preventDefault();
    const q = $("pick").value, c = match(q);
    if (!q.trim()) { $("pickmsg").textContent = "Type a champion name."; return; }
    if (!c) { $("pickmsg").textContent = `No champion called "${q.trim()}" in the data.`; return; }
    add(c); $("pick").value = ""; $("pick").focus();
  });
  $("pick").addEventListener("input", () => { if (match($("pick").value)) { $("pickmsg").textContent = ""; } });
  $("chips").addEventListener("click", e => { const b = e.target.closest(".chip"); if (b) drop(b.dataset.c); });
  $("after").addEventListener("change", e => setAfter(+e.target.value));
  $("undo").addEventListener("click", () => {
    const l = list(); if (!l.length) { $("pickmsg").textContent = "Nothing to undo."; return; }
    drop(l[l.length - 1]); $("pickmsg").textContent = `${l[l.length - 1]} removed.`;
  });
  $("newseries").addEventListener("click", () => {
    delete gone[id]; save(GONE, gone);
    $("pickmsg").textContent = "Cleared. New series.";
    drawChips(); drawBoard($("series").value[0] === "p");
  });
  $("copy").addEventListener("click", async () => {
    const text = (side === "ours" ? `Rehearse for ${name(current.opponent)}\n` : `${name(current.opponent)} may fall back on\n`) + shown.map(p => {
      const mine = p.rehearse.filter(r => picked[[id, p.player, r.champion].join("|")]);
      return `${name(p.player)} (${p.role}): ${(mine.length ? mine : p.rehearse.slice(0, 3)).map(r => r.champion).join(", ")}`;
    }).join("\n");
    try { await navigator.clipboard.writeText(text); $("copy").textContent = "Copied"; } catch { $("copy").textContent = "Copy blocked"; }
    setTimeout(() => $("copy").textContent = "Copy this list", 1500);
  });
  $("print").addEventListener("click", () => { fillSheet(); window.print(); });
  window.addEventListener("beforeprint", fillSheet);
  $("credit").innerHTML = `Match records through ${when(D.through)} from <a href="https://lol.fandom.com">Leaguepedia</a>, <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>, ${D.games.toLocaleString("en-US")} games since January 2024. Officials are counted from then. ${esc(D.team)}'s lineup is from its last official game, ${when(D.lineup_from)}. Not endorsed by Cloud9 or Riot Games.`;
  proof(); draw();
}
