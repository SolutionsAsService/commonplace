// Mods, the world editor, share codes. node tools/scenario6.mjs
import { createSim, tick, snapshotHash } from '../src/sim.js';
import { compileMod, runMods, MOD_EXAMPLES } from '../src/mods.js';
import { applyEdit, applyEdits, encodeShare, decodeShare, WORLD_PRESETS } from '../src/worldedit.js';
import { genWorld, validate, rotWorld, T } from '../src/world.js';
import { DAY } from '../src/state.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const throws = src => { try { compileMod(src); return null; } catch (e) { return e.message; } };

// ---- mods: language and sandbox ----
for (const m of MOD_EXAMPLES) ok(!throws(m.src), `example "${m.name}" compiles`);
ok(/not closed|too early/.test(throws('(mod "x" (on daily (news "hi")')), 'an unclosed bracket is reported');
ok(/unknown function "fetch"/.test(throws('(mod "x" (on daily (fetch "http://evil")))')), 'a mod cannot call the network (unknown function)');
ok(/unknown function "eval"/.test(throws('(mod "x" (on daily (eval "1")))')), 'a mod cannot call eval');
ok(/unknown event/.test(throws('(mod "x" (on weekly (news "a")))')), 'an unknown event is reported');
ok(/too long/.test(throws('(mod "x" ' + '(news "a")'.repeat(900) + ')')), 'an oversized mod is refused');
ok(/one form/.test(throws('(news "hi")')), 'a script that is not a mod is refused');
{
  const s = createSim(1842, { mods: MOD_EXAMPLES.map(m => ({ name: m.name, src: m.src })) }), p = s.player;
  ok(s.mods.length === MOD_EXAMPLES.length && s.modLog.length === 0, `all ${s.mods.length} example mods load into the sim`);
  s.t = 4 * DAY + 18 * 60; const n0 = s.events.filter(e => e.kind === 'mod').length, m0 = s.npcs[3].mood; runMods(s, 'hourly');
  ok(s.events.filter(e => e.kind === 'mod').length === n0 + 1 && s.events.some(e => /Lanterns go up/.test(e.text)), 'Lantern Night posts news on Friday at 6 PM');
  s.t = 2 * DAY + 18 * 60; const n1 = s.events.length; runMods(s, 'hourly'); ok(s.events.length === n1, 'and not on other days');
  p.money = 10; let got = false; for (let i = 0; i < 80 && !got; i++) { runMods(s, 'daily'); got = p.money >= 50; }
  ok(got, `Landlord's Gift pays the player when broke (money ${p.money})`);
  const kid = s.npcs[5]; kid.money = 0; runMods(s, 'birth', { child: kid, mother: null, father: null }); ok(kid.money === 25 && s.events.some(e => /basket for/.test(e.text)), 'Baby Gifts reacts to a birth with the child\'s name');
  runMods(s, 'death', { person: kid }); ok(s.events.some(e => /remember .*aged/.test(e.text)), 'Remembering reacts to a death');
}
{
  const bad = [{ name: 'Loop', src: '(mod "Loop" (on daily (each p (people) (each q (people) (each r (people) (add-mood p 1))))))' }, { name: 'Bad need', src: '(mod "Bad need" (on daily (add-need (player) "bogus" 1)))' }];
  const s = createSim(1842, { mods: bad });
  for (let i = 0; i < 5; i++) runMods(s, 'daily');
  ok(s.modLog.some(x => /step budget/.test(x.text)) && s.modLog.some(x => /unknown need/.test(x.text)), 'a runaway loop and a bad call are caught and logged');
  ok(s.mods.every(m => m.faults === 3), 'a mod is switched off after 3 errors'); for (let i = 0; i < 1440; i++) tick(s); ok(s.npcs.length > 30, 'the town keeps running with broken mods');
  const c = createSim(1842, { mods: [{ name: 'Broken', src: '(mod "Broken" (on daily (nope)))' }] }); ok(c.mods.length === 0 && /Not loaded/.test(c.modLog[0].text), 'a mod with an unknown function never loads');
}
{
  const a = createSim(7, { mods: [MOD_EXAMPLES[1]] }), b = createSim(7, { mods: [MOD_EXAMPLES[1]] }), c = createSim(7);
  a.player.money = b.player.money = c.player.money = 5; for (let d = 0; d < 30; d++) { for (const s of [a, b, c]) { s.t += DAY; runMods(s, 'daily'); } }
  ok(snapshotHash(a) === snapshotHash(b), 'the same mod on the same seed replays the same'); ok(a.player.money !== c.player.money || a.events.length !== c.events.length, 'and a mod changes the outcome');
}

// ---- the world editor ----
const w = genWorld(1842, 'small'), nearFront = (x, y) => w.bldgs.some(b => Math.abs(b.front.x - x) <= 1 && Math.abs(b.front.y - y) <= 1);
const free = []; for (let y = 0; y < w.H; y++) for (let x = 0; x < w.W; x++) if (w.tiles[y * w.W + x] === T.GRASS && !nearFront(x, y) && !w.lamps.some(l => l.x === x && l.y === y) && !w.benches.some(l => l.x === x && l.y === y)) free.push([x, y]);
const [fx, fy] = free[Math.floor(free.length / 2)], road = w.roads[0].o === 'h' ? [3, w.roads[0].y] : [w.roads[0].x, 3];
ok(applyEdit(w, { op: 'tile', x: fx, y: fy, t: 'sand' }).ok && w.tiles[fy * w.W + fx] === T.SAND, 'paint grass as sand');
ok(!applyEdit(w, { op: 'tile', x: road[0], y: road[1], t: 'grass' }).ok, 'roads cannot be repainted');
ok(!applyEdit(w, { op: 'tile', x: -1, y: 2, t: 'grass' }).ok && !applyEdit(w, { op: 'tile', x: 2, y: 2, t: 'lava' }).ok, 'bad coordinates and bad tiles are refused');
const d = w.bldgs[1].front; ok(!applyEdit(w, { op: 'tree', x: d.x, y: d.y }).ok, 'a tree cannot block a doorway');
ok(applyEdit(w, { op: 'tree', x: fx, y: fy }).ok && w.tiles[fy * w.W + fx] === T.TREE && w.trees.some(t => t.x === fx && t.y === fy) && validate(w).ok, 'a tree can be planted and the town still works');
ok(rotWorld(w, 1).trees.length === w.trees.length, 'rotation sees the new tree'); applyEdits(w, []); ok(rotWorld(w, 1)._rot !== undefined, 'the rotation cache can be reset');
ok(applyEdit(w, { op: 'tree', x: fx, y: fy, on: false }).ok && w.tiles[fy * w.W + fx] === T.GRASS, 'a tree can be cleared');
const shop = w.bldgs.find(b => b.kind === 'cafe');
ok(applyEdit(w, { op: 'name', bid: shop.id, name: 'Blue <b>Door</b> Cafe' }).ok && shop.name === 'Blue bDoorb Cafe', `a name is cleaned (${shop.name})`);
ok(applyEdit(w, { op: 'color', bid: shop.id, wall: '#336699', accent: '#ffcc00' }).ok && shop.wall === '#336699', 'recolour a building'); ok(!applyEdit(w, { op: 'color', bid: shop.id, wall: 'red' }).ok, 'bad colours are refused');
ok(applyEdit(w, { op: 'floors', bid: shop.id, n: 2 }).ok && shop.floors === 2 && !applyEdit(w, { op: 'floors', bid: shop.id, n: 9 }).ok, 'floors change within 1 to 3');
const hall = w.bldgs.find(b => b.kind === 'hall'); ok(!applyEdit(w, { op: 'kind', bid: hall.id, kind: 'cafe' }).ok, 'the town hall cannot be converted');
{
  const h = genWorld(1842, 'small'), houses = h.bldgs.filter(b => b.kind === 'house'); let n = 0;
  for (const b of houses) { const r = applyEdit(h, { op: 'kind', bid: b.id, kind: 'cafe' }); if (r.ok) n++; else { ok(/would not work/.test(r.text), `converting too many houses is refused with a reason (${r.text})`); break; } }
  ok(n >= 1 && validate(h).ok, `${n} houses converted before the town stopped working, and it is still valid`);
}
{
  const edits = [{ op: 'pop', n: 30 }, { op: 'founded', year: 1700 }, { op: 'tile', x: fx, y: fy, t: 'park' }, { op: 'name', bid: 3, name: 'Edited Place' }];
  const a = createSim(1842, { edits }), b = createSim(1842, { edits });
  ok(a.npcs.length <= 40 && a.npcs.length < createSim(1842).npcs.length, `population edit: ${a.npcs.length} people`); ok(a.history.founded === 1700, 'founded year edit changes the history');
  ok(a.world.bldgs[3].name === 'Edited Place' && a.world.tiles[fy * a.world.W + fx] === T.PARK, 'look edits apply after the town is populated');
  ok(snapshotHash(a) === snapshotHash(b), 'the same edit list replays the same');
  const k = createSim(1842, { edits: [{ op: 'kind', bid: genWorld(1842, 'small').bldgs.find(x => x.kind === 'house').id, kind: 'bakery' }] }); ok(k.world.bldgs.filter(x => x.kind === 'bakery').length === createSim(1842).world.bldgs.filter(x => x.kind === 'bakery').length + 1 && k.editReport.rejected.length === 0, 'a house becomes a bakery before people are placed');
  for (let i = 0; i < 1440; i++) tick(k); ok(k.npcs.every(n => Number.isFinite(n.x)), 'the edited town runs a day');
  const bad = createSim(1842, { edits: [{ op: 'tile', x: road[0], y: road[1], t: 'grass' }, { op: 'nope' }, null] }); ok(bad.editReport.rejected.length === 3, 'bad edits in a list are refused, not fatal');
}

// ---- share codes ----
{
  const cfg = { seed: 4242, size: 'city', theme: 'desert', edits: [{ op: 'pop', n: 100 }], mods: [{ name: 'Baby Gifts', src: MOD_EXAMPLES[2].src }] }, code = encodeShare(cfg), back = decodeShare(code);
  ok(code.startsWith('CP1.') && back.ok && JSON.stringify(back.config) === JSON.stringify(cfg), `a share code round-trips (${code.length} characters)`);
  ok(!decodeShare('hello').ok && !decodeShare('CP1.@@@').ok && !decodeShare(encodeShare({ ...cfg, theme: 'lava' })).ok && !decodeShare(encodeShare({ ...cfg, size: 'galaxy' })).ok && !decodeShare(encodeShare({ ...cfg, seed: -5 })).ok, 'garbage, an unknown theme, an unknown size and a bad seed are refused');
  ok(!decodeShare(encodeShare({ ...cfg, edits: new Array(500).fill({ op: 'pop', n: 20 }) })).ok && !decodeShare(encodeShare({ ...cfg, mods: new Array(9).fill(cfg.mods[0]) })).ok, 'too many edits or mods are refused');
  ok(decodeShare(encodeShare({ ...cfg, edits: [{ op: 'rm -rf' }, { op: 'pop', n: 20 }] })).config.edits.length === 1, 'unknown edit kinds are dropped');
}
{
  let good = 0; for (const p of WORLD_PRESETS) { try { const s = createSim(p.seed, { size: p.size, theme: p.theme, warm: 30 }); if (validate(s.world).ok && s.npcs.length > 20) good++; } catch (e) { console.log(p.id, e.message); } }
  ok(good === WORLD_PRESETS.length, `all ${WORLD_PRESETS.length} world presets generate valid towns`);
}
process.exit(fails ? 1 : 0);
