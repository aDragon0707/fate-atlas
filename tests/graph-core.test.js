const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const characters = JSON.parse(fs.readFileSync(path.join(ROOT, "data/characters.json"), "utf8"));
const relations = JSON.parse(fs.readFileSync(path.join(ROOT, "data/relations.json"), "utf8"));

// Attach relationCount just like build_site.py does
const relCount = new Map();
for (const r of relations) {
  relCount.set(r.source, (relCount.get(r.source) || 0) + 1);
  relCount.set(r.target, (relCount.get(r.target) || 0) + 1);
}
const allNodes = characters.map((c) => ({ ...c, relationCount: relCount.get(c.id) || 0 }));
const fuyukiNodes = allNodes.filter((c) => c.group === "fuyuki_masters" || c.group === "fuyuki_servants");
const fuyukiIds = new Set(fuyukiNodes.map((n) => n.id));
const fuyukiEdges = relations.filter((r) => fuyukiIds.has(r.source) && fuyukiIds.has(r.target));

const GraphCore = require("../site/graph-core.js");

test("Slice 1a: computeLayout places all Fuyuki & Full-Atlas nodes without overlapping portraits", () => {
  for (const [label, nodes, edges] of [
    ["fuyuki-28", fuyukiNodes, fuyukiEdges],
    ["all-50", allNodes, relations],
  ]) {
    const laidOut = GraphCore.computeLayout(nodes, edges);
    assert.equal(laidOut.length, nodes.length, `${label} node count preserved`);

    for (let i = 0; i < laidOut.length; i++) {
      const a = laidOut[i];
      assert.ok(Number.isFinite(a.x) && Number.isFinite(a.y) && a.r > 0, `${label} finite coords`);
      for (let j = i + 1; j < laidOut.length; j++) {
        const b = laidOut[j];
        const dist = Math.hypot(b.x - a.x, b.y - a.y);
        const minGap = a.r + b.r + 6;
        assert.ok(
          dist >= minGap,
          `${label} overlap detected between ${a.id} and ${b.id}: dist=${dist.toFixed(1)} < ${minGap}`
        );
      }
    }
  }
});

test("Slice 1b: computeFitTransform fits 100% of nodes inside 390x500 mobile and 1440x780 desktop viewports", () => {
  const laidOut = GraphCore.computeLayout(fuyukiNodes, fuyukiEdges);
  for (const [label, vw, vh] of [
    ["mobile-390x500", 390, 500],
    ["desktop-1440x780", 1440, 780],
  ]) {
    const pad = 16;
    const t = GraphCore.computeFitTransform(laidOut, vw, vh, { padding: pad });
    assert.ok(t.k > 0 && Number.isFinite(t.x) && Number.isFinite(t.y), `${label} valid transform`);

    for (const n of laidOut) {
      const sx = n.x * t.k + t.x;
      const sy = n.y * t.k + t.y;
      const sr = n.r * t.k;
      const labelDrop = 18 * t.k;
      assert.ok(sx - sr >= pad - 1, `${label} ${n.id} clipped left: ${(sx - sr).toFixed(1)}`);
      assert.ok(sx + sr <= vw - pad + 1, `${label} ${n.id} clipped right: ${(sx + sr).toFixed(1)} > ${vw - pad}`);
      assert.ok(sy - sr >= pad - 1, `${label} ${n.id} clipped top: ${(sy - sr).toFixed(1)}`);
      assert.ok(sy + sr + labelDrop <= vh - pad + 1, `${label} ${n.id} clipped bottom: ${(sy + sr + labelDrop).toFixed(1)} > ${vh - pad}`);
    }
  }
});

test("Slice 2a: applyPan shifts screen projection linearly without altering zoom", () => {
  const t0 = { x: 120, y: 80, k: 0.65 };
  const t1 = GraphCore.applyPan(t0, -35, 42);
  assert.equal(t1.x, 85);
  assert.equal(t1.y, 122);
  assert.equal(t1.k, 0.65);
});

test("Slice 2b: applyZoomAtPoint keeps world point under cursor/finger anchored", () => {
  const t0 = { x: 195, y: 250, k: 0.5 };
  const pivot = { x: 110, y: 180 };
  const worldBefore = GraphCore.screenToWorld(t0, pivot.x, pivot.y);

  const t1 = GraphCore.applyZoomAtPoint(t0, 1.8, pivot.x, pivot.y);
  const worldAfter = GraphCore.screenToWorld(t1, pivot.x, pivot.y);

  assert.ok(Math.abs(t1.k - 0.9) < 1e-6);
  assert.ok(Math.abs(worldAfter.x - worldBefore.x) < 1e-6, "world X stays anchored");
  assert.ok(Math.abs(worldAfter.y - worldBefore.y) < 1e-6, "world Y stays anchored");
});

test("Slice 2c: applyPinchZoom tracks two-finger spread & midpoint drag smoothly", () => {
  const t0 = { x: 200, y: 260, k: 0.5 };
  const prevP1 = { x: 140, y: 220 };
  const prevP2 = { x: 240, y: 220 }; // dist = 100, mid = (190, 220)
  const nextP1 = { x: 110, y: 250 };
  const nextP2 = { x: 310, y: 250 }; // dist = 200 (2x zoom), mid = (210, 250)

  const worldAtPrevMid = GraphCore.screenToWorld(t0, 190, 220);
  const t1 = GraphCore.applyPinchZoom(t0, prevP1, prevP2, nextP1, nextP2);
  const worldAtNextMid = GraphCore.screenToWorld(t1, 210, 250);

  assert.ok(Math.abs(t1.k - 1.0) < 1e-6, "zoom doubled cleanly");
  assert.ok(Math.abs(worldAtNextMid.x - worldAtPrevMid.x) < 1e-5, "pinch midpoint X glued");
  assert.ok(Math.abs(worldAtNextMid.y - worldAtPrevMid.y) < 1e-5, "pinch midpoint Y glued");
});

test("Slice 3a: getNeighborhood collects exact 1-hop neighbors and incident edges for Artoria", () => {
  const nb = GraphCore.getNeighborhood("artoria-pendragon", fuyukiEdges);
  assert.ok(nb.nodeIds.has("artoria-pendragon"));
  assert.ok(nb.nodeIds.has("emiya-shirou"));
  assert.ok(nb.nodeIds.has("emiya-kiritsugu"));
  assert.ok(nb.nodeIds.has("gilgamesh"));
  assert.ok(nb.edgeIndices.size >= 8, "Artoria should have rich Fuyuki edges");
});

test("Slice 3b: computeFocusCamera centers focused character prominently in visible 390x500 & 1440x780 viewports", () => {
  const laidOut = GraphCore.computeLayout(fuyukiNodes, fuyukiEdges);
  const artoria = laidOut.find((n) => n.id === "artoria-pendragon");

  for (const [label, vw, vh, minReadableK] of [
    ["mobile-390x500", 390, 500, 0.72],
    ["desktop-1440x780", 1440, 780, 0.95],
  ]) {
    const t = GraphCore.computeFocusCamera(artoria, vw, vh);
    const sx = artoria.x * t.k + t.x;
    const sy = artoria.y * t.k + t.y;
    assert.ok(Math.abs(sx - vw / 2) < 1, `${label} target horizontally centered`);
    assert.ok(Math.abs(sy - vh * 0.46) < 2, `${label} target positioned cleanly above bottom focus pill`);
    assert.ok(t.k >= minReadableK, `${label} zoom ${t.k.toFixed(2)} >= ${minReadableK}`);
  }
});
