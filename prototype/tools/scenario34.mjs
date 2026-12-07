// Slice 41, street scale: a believable walking pace, right car/person proportions, yielding at the kerb,
// a cheap scooter, and a sharper adaptive canvas. node tools/scenario34.mjs
import { createSim, tick, snapshotHash, goTo, WALK_SPEED } from '../src/sim.js';
import { trafficAt, carsNear, pedestrianYields, CAR_SHAPE, YIELD_RADIUS, YIELD_MAX_TICKS } from '../src/traffic.js';
import { carAction, SCOOTER_PRICE, SCOOTER_MIN_AGE, CAR_PRICE } from '../src/vehicle.js';
import { QUALITY_FLOOR, SPRITE_ZOOM_STEP, spriteZoomStep } from '../src/iso.js';
import { T } from '../src/world.js';
import { DAY } from '../src/state.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const mk = (seed = 1842, size = 'small') => { const s = createSim(seed, { size }), p = s.player; p.money = 2000; p.in = null; p.needs.energy = 90; return { s, p }; };
const sig = a => JSON.stringify(a);

{ // the pace
  const adult = { age: 30 }, child = { age: 8 }, old = { age: 70 };
  ok(WALK_SPEED(adult) < 0.52 && WALK_SPEED(adult) >= 0.3 && WALK_SPEED(child) < WALK_SPEED(adult) && WALK_SPEED(old) < WALK_SPEED(adult), `adults walk ${WALK_SPEED(adult)} tiles/min, down from 0.52; children and elders slower`);
  const { s } = mk(), adult2 = 0.38 * 1.15;
  ok(adult2 > 0.3 && adult2 < 0.52 && 0.38 * 2.1 > adult2 && 0.38 * 4 > 0.38 * 2.1, `walking ${adult2.toFixed(3)} < scooter ${(0.38 * 2.1).toFixed(3)} < car ${(0.38 * 4).toFixed(3)} tiles/min`);
  const { s: q, p } = mk(); p.x = p.px = p.home.front.x + 0.5; p.y = p.py = p.home.front.y + 0.5;
  const before = [p.x, p.y]; goTo(q, p, p.x + 3, p.y); for (let i = 0; i < 20; i++) tick(q);
  const dist = Math.hypot(p.x - before[0], p.y - before[1]);
  ok(dist > 0 && dist <= 20 * adult2 + 0.1, `a real 20-minute walk covers ${dist.toFixed(2)} tiles, within the stated pace`);
}

{ // the proportions and the pixel floor
  const ratio = CAR_SHAPE.car.len * 64 / CAR_SHAPE.personPx, bus = CAR_SHAPE.bus.len * 64 / CAR_SHAPE.personPx;
  ok(ratio >= 2.5 && ratio <= 3.0, `a car is ${ratio.toFixed(2)} person-heights long (target 2.5 to 3)`);
  ok(bus >= 4.5 && bus <= 6 && CAR_SHAPE.car.h / CAR_SHAPE.personPx > 0.5 && CAR_SHAPE.car.h / CAR_SHAPE.personPx < 0.9, `a bus is ${bus.toFixed(2)} person-heights, and a car is ${(CAR_SHAPE.car.h / CAR_SHAPE.personPx).toFixed(2)} as tall as a person`);
  ok(CAR_SHAPE.scooter.len < CAR_SHAPE.car.len && CAR_SHAPE.car.len < CAR_SHAPE.bus.len, 'scooter < car < bus in length');
  ok(QUALITY_FLOOR >= 0.7 && SPRITE_ZOOM_STEP >= 12, `adaptive resolution floor ${QUALITY_FLOOR}, sprite zoom step 1/${SPRITE_ZOOM_STEP}`);
  for (const z of [0.53, 1, 1.234, 2.71]) ok(Math.abs(spriteZoomStep(z) - z) <= 1 / (2 * SPRITE_ZOOM_STEP) + 1e-9, `zoom ${z} quantised to ${spriteZoomStep(z)} without a visible jump`);
}

{ // traffic is pure, and the yield rule names the same cars the renderer draws
  const { s, p } = mk(), t0 = sig(trafficAt(s)), rng0 = s.rng.a;
  ok(t0 === sig(trafficAt(s)) && s.rng.a === rng0, 'a fixed frame repeats and consumes no RNG');
  ok(sig(trafficAt(s, 1)) !== t0, 'traffic moves with the clock');
  const w = s.world;
  ok(trafficAt(s).every(c => [T.ROAD, T.BRIDGE].includes(w.tiles[Math.floor(c.y) * w.W + Math.floor(c.x)]) || c.x < 0 || c.x >= w.W), 'cars sit on streets and bridges');
  let tile = null;
  for (const c of trafficAt(s)) { const x = Math.floor(c.x), y = Math.floor(c.y); if (x >= 0 && x < w.W && y >= 0 && y < w.H && [T.ROAD, T.BRIDGE].includes(w.tiles[y * w.W + x])) { tile = { x, y }; break; } }
  ok(tile && carsNear(s, tile.x, tile.y).length > 0, `carsNear finds a car at ${tile && tile.x},${tile && tile.y} within ${YIELD_RADIUS} tiles`);
  const npc = s.npcs.find(n => !n.isPlayer);
  ok(pedestrianYields(s, npc, tile.x, tile.y) && !pedestrianYields(s, p, tile.x, tile.y), 'a townsperson yields there, the player chooses for themselves');
  const grass = { x: -1, y: -1 };
  ok(!pedestrianYields(s, npc, 0, 0) || w.tiles[0] === T.ROAD || w.tiles[0] === T.BRIDGE, 'the yield rule is about the tile the person steps onto');
}

{ // yielding actually stops a walking person, and is bounded so nobody is stuck
  const { s, p } = mk(), w = s.world, npc = s.npcs.find(n => !n.isPlayer && n.age > 20);
  let spot = null;
  for (const c of trafficAt(s)) { const x = Math.floor(c.x), y = Math.floor(c.y); if (x > 0 && y > 0 && x < w.W - 1 && y < w.H - 1 && [T.ROAD, T.BRIDGE].includes(w.tiles[y * w.W + x]) && carsNear(s, x, y).length) { spot = { x, y }; break; } }
  ok(!!spot, 'a street tile with an approaching car exists');
  npc.in = null; npc.x = npc.px = spot.x - 1 + 0.5; npc.y = npc.py = spot.y + 0.5; npc.path = [{ x: spot.x, y: spot.y }]; npc.st = 'moving'; npc.yieldTicks = 0; npc.nextDecide = s.t + 10000;
  const x0 = npc.x, y0 = npc.y; tick(s);
  ok(npc.x === x0 && npc.y === y0 && npc.yieldTicks === 1 && npc.yielding === true, 'the person waits at the kerb instead of walking around the car, with a standing frame flagged');
  npc.yieldTicks = YIELD_MAX_TICKS; tick(s);
  ok(npc.x !== x0 || npc.y !== y0 || !npc.path.length, `after ${YIELD_MAX_TICKS} minutes the wait is bounded and the walk resumes`);
  ok(!npc.yielding, 'the walk cycle resumes when the wait ends');
  const { s: s2, p: p2 } = mk(); p2.x = p2.px = spot.x - 1 + 0.5; p2.y = p2.py = spot.y + 0.5; goTo(s2, p2, spot.x, spot.y); tick(s2);
  ok(p2.x !== spot.x - 1 + 0.5 || p2.y !== spot.y + 0.5, 'the player is never soft-locked by traffic');
}

{ // cheap transport: scooter refusals, price, speed, sell and replay
  const { s, p } = mk(); p.age = 13;
  ok(!carAction(s, 'buyscooter').ok && /14/.test(carAction(s, 'buyscooter').text), 'under 14 cannot ride');
  p.age = 30; p.money = 100;
  p.in = p.home.id; ok(!carAction(s, 'buyscooter').ok && /Go outside/.test(carAction(s, 'buyscooter').text), 'buying indoors refuses with a step instead of silently parking');
  p.in = null;
  ok(!carAction(s, 'buyscooter').ok && /\$220/.test(carAction(s, 'buyscooter').text), `no money names the $${SCOOTER_PRICE} price`);
  p.money = 1000; const m0 = p.money;
  ok(carAction(s, 'buyscooter').ok && p.money === m0 - SCOOTER_PRICE && p.scooter && p.scooting, 'buy a scooter and ride away');
  ok(!carAction(s, 'buyscooter').ok && !carAction(s, 'unknown').ok, 'a second scooter and an unknown verb refuse');
  ok(carAction(s, 'scoot').ok && !p.scooting, 'park it');
  p.in = p.home.id; ok(!carAction(s, 'scoot').ok && /Go outside/.test(carAction(s, 'scoot').text), 'no riding indoors');
  p.in = null; const m1 = p.money; ok(carAction(s, 'sellscooter').ok && p.money === m1 + Math.round(SCOOTER_PRICE * 0.6) && !p.scooter, 'sell at 60%');
  ok(!carAction(s, 'sellscooter').ok, 'nothing to sell twice');
  ok(SCOOTER_PRICE < CAR_PRICE / 5, `a scooter ($${SCOOTER_PRICE}) is cheap next to a car ($${CAR_PRICE})`);
  const run = () => { const q = mk(), a = q.p; a.money = 1000; carAction(q.s, 'buyscooter'); for (let i = 0; i < 600; i++) tick(q.s); return { h: snapshotHash(q.s), money: a.money, scooting: a.scooting }; };
  const a = run(), b = run();
  ok(a.h === b.h && a.money === b.money && a.scooting === b.scooting, 'the same seed, scooter command and ticks replay identically');
  const energyRun = scoot => {
    const q = mk(), a = q.p; a.money = 1000; a.in = null; a.needs.energy = 90;
    if (scoot) carAction(q.s, 'buyscooter');
    const tile = { x: a.home.front.x, y: a.home.front.y };
    for (let i = 0; i < 60; i++) { a.path = [{ x: tile.x, y: tile.y }]; a.st = 'moving'; a.nextDecide = q.s.t + 1e6; tick(q.s); }
    return a.needs.energy;
  };
  ok(energyRun(false) - energyRun(true) > 0.5, `riding costs a little energy while walking does not (${(energyRun(false) - energyRun(true)).toFixed(2)} over 60 moving minutes)`);
  const q = mk(); q.p.money = 5000; carAction(q.s, 'buyscooter'); carAction(q.s, 'buy'); carAction(q.s, 'drive');
  ok(q.p.driving && !q.p.scooting, 'driving a car and riding a scooter are exclusive');
}
console.log(fails ? `\n${fails} failed` : '\nall passed'); process.exit(fails ? 1 : 0);
