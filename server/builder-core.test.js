const assert = require("node:assert/strict"), test = require("node:test"), C = require("../builder-core.js");

test("generated homes have the rooms asked for and no serious problems", () => {
  for (const beds of [0, 1, 2, 3, 4, 6]) for (const seed of [1, 2, 3, 4]) {
    const p = C.plan({ beds, seed }), r = C.check(p.floor);
    assert.equal(p.floor.rooms.filter(x => x.atype === "bedroom").length, beds);
    assert.deepEqual(r.issues.filter(i => i.sev === "error").map(i => i.title), [], beds + " beds, seed " + seed);
    assert.ok(p.floor.rooms.every(x => C.openingsOf(p.floor, x).some(o => o.o.kind !== "window")), "every room can be entered");
  }
});

test("furnishing never overlaps, blocks doors or leaves the room, in any shape", () => {
  const shapes = [{ x: 300, y: 300, w: 300, h: 240 }, { poly: [{ x: 0, y: 0 }, { x: 320, y: 0 }, { x: 320, y: 150 }, { x: 160, y: 150 }, { x: 160, y: 300 }, { x: 0, y: 300 }] }, { poly: [{ x: 0, y: 300 }, { x: 260, y: 300 }, { x: 330, y: 0 }, { x: 40, y: 0 }] }];
  for (const s of shapes) for (const atype of ["living", "bedroom", "kitchen", "bath", "dining", "office", "studio"]) for (let seed = 1; seed < 5; seed++) {
    const f = C.newFloor("t"), r = { kind: "room", name: "R", atype, ...JSON.parse(JSON.stringify(s)) }; f.rooms.push(r); f.doors.push(C.autoDoor(f, r));
    const out = C.furnish(f, r, { seed }); assert.ok(out.length, atype);
    for (const o of out) { f.items = o.items; assert.ok(o.items.every(i => C.fits(r, i)), atype); assert.equal(C.check(f).issues.filter(i => ["overlap", "door", "outside"].includes(i.code)).length, 0, atype); }
  }
});

test("moving a blocking piece finds a valid place", () => {
  const p = C.plan({ beds: 2, seed: 5 }), f = p.floor, it = f.items.find(i => !C.FLAT[i.type]), d = f.doors[0]; it.x = d.x; it.y = d.y;
  assert.ok(C.check(f).issues.some(i => i.sev === "error")); const s = C.settle(f, it); assert.ok(s); Object.assign(it, s);
  assert.ok(!C.check(f).issues.some(i => i.sev === "error" && i.objs[0] === it));
});

test("understands plain requests", () => {
  assert.deepEqual([C.parse("2 bedroom apartment 85 m2").beds, C.parse("2 bedroom apartment 85 m2").area], [2, 85]);
  assert.equal(C.parse("studio 35sqm").beds, 0); assert.equal(C.parse("kitchen 12 x 10 ft").w.toFixed(2), "3.66");
  assert.deepEqual(C.parse("add two armchairs and a rug").items, [{ type: "Armchair", n: 2 }, { type: "Rug", n: 1 }]);
  assert.equal(C.parse("add a sofa to the living room").room, "living"); assert.equal(C.parse("hello"), null);
});

test("project validation is safe with hostile input and lossless with good input", () => {
  for (const bad of [null, 1, "x", [], { floors: 5 }, { floors: [null, 3, { rooms: "no", items: [null, { type: "__proto__" }, { type: "constructor" }] }] }]) assert.ok(C.sanitizeProject(bad).floors.length >= 1);
  assert.equal(C.sanitizeProject({ floors: [{ trace: { src: "javascript:alert(1)" } }] }).floors[0].trace, undefined);
  const p = C.plan({ beds: 3 }), one = C.sanitizeProject({ floors: [p.floor], SW: p.SW, SH: p.SH }); assert.deepEqual(C.sanitizeProject(JSON.parse(JSON.stringify(one))), one);
  assert.equal(one.floors[0].items.length, p.floor.items.length);
});

test("cost matches the published formula", () => {
  const f = C.newFloor("x"); f.items.push(C.makeItem("Sofa", 0, 0, 0)); assert.equal(C.estimate([f], {}).total, 2200);
  assert.equal(C.estimate([f], { mat: 1, tier: 2, del: 1 }).total.toFixed(2), (2200 * 1.25 * 1.5 * 1.12).toFixed(2));
});
