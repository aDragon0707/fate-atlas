const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const works = JSON.parse(fs.readFileSync(path.join(ROOT, "data/works.json"), "utf8"));
const characters = JSON.parse(fs.readFileSync(path.join(ROOT, "data/characters.json"), "utf8"));
const workSlugs = new Set(works.map((w) => w.slug));
const charIds = new Set(characters.map((c) => c.id));

const TimelineXY = require("../site/timeline-xy.js");

test("XY Timeline data has valid tracks, chronological eras, and zero broken work/character refs", () => {
  const { tracks, eras, events, links } = TimelineXY.getSchema();
  assert.equal(tracks.length, 5, "5 parallel worldline tracks on Y axis");
  assert.ok(eras.length >= 10, "nonlinear chronological X ticks");
  assert.ok(events.length >= 14, "rich set of plotted historical event dots");

  const trackIds = new Set(tracks.map((t) => t.id));
  const eventIds = new Set();

  for (const ev of events) {
    assert.ok(!eventIds.has(ev.id), `unique event id ${ev.id}`);
    eventIds.add(ev.id);
    assert.ok(trackIds.has(ev.track), `${ev.id} valid Y track`);
    assert.ok(ev.xIndex >= 0 && ev.xIndex <= eras.length - 1, `${ev.id} valid X coordinate`);
    assert.ok(workSlugs.has(ev.workSlug), `${ev.id} valid workSlug ${ev.workSlug}`);
    for (const cid of ev.characters) {
      assert.ok(charIds.has(cid), `${ev.id} valid character ${cid}`);
    }
  }

  for (const lk of links) {
    assert.ok(eventIds.has(lk.from), `link from ${lk.from} exists`);
    assert.ok(eventIds.has(lk.to), `link to ${lk.to} exists`);
  }
});

test("computePlotGeometry maps every event dot cleanly inside SVG bounds with zero exact collisions", () => {
  const geom = TimelineXY.computePlotGeometry(1120, 400);
  assert.ok(geom.points.length >= 14);
  const seenCoords = new Set();

  for (const pt of geom.points) {
    assert.ok(pt.cx >= geom.plotLeft && pt.cx <= geom.plotRight, `${pt.id} X inside plot`);
    assert.ok(pt.cy >= geom.plotTop && pt.cy <= geom.plotBottom, `${pt.id} Y inside plot`);
    const key = `${Math.round(pt.cx)}:${Math.round(pt.cy)}`;
    assert.ok(!seenCoords.has(key), `no overlapping dot coordinates at ${key} (${pt.id})`);
    seenCoords.add(key);
  }
});
