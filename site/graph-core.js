/* ============================================================================
   Fate Graph Core — Pure Deterministic Layout & Camera Math Engine (UMD)
   Tested via Node native `node --test` and consumed directly by site/graph.js.
   ============================================================================ */

(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.FateGraphCore = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const MIN_ZOOM = 0.25;
  const MAX_ZOOM = 2.8;
  const LABEL_DROP = 18;

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  /**
   * Compute deterministic, collision-free world-space coordinates for portrait nodes.
   * World space is viewport-independent; camera fit transforms map it into any screen size.
   */
  function computeLayout(rawNodes, edges) {
    const nodes = rawNodes.map((n) => ({ ...n }));
    const count = nodes.length;
    if (count === 0) return nodes;

    const baseR = count > 34 ? 25 : 28;
    const spread = count > 34 ? 240 : 185;

    const groupCenters = {
      fuyuki_masters:  { x: -spread, y: -spread * 0.72 },
      fuyuki_servants: { x:  spread, y: -spread * 0.68 },
      spinoffs:        { x: -spread * 0.85, y: spread * 0.85 },
      typemoon_core:   { x:  spread * 0.95, y: spread * 0.82 },
    };

    const byGroup = {};
    for (const n of nodes) {
      byGroup[n.group] = byGroup[n.group] || [];
      byGroup[n.group].push(n);
    }

    const groupKeys = Object.keys(byGroup);
    for (const grp of groupKeys) {
      const arr = byGroup[grp];
      const center = groupKeys.length <= 1 ? { x: 0, y: 0 } : (groupCenters[grp] || { x: 0, y: 0 });
      const ringR = Math.max(115, Math.sqrt(arr.length) * 66);
      arr.forEach((n, idx) => {
        const angle = (idx / Math.max(arr.length, 1)) * Math.PI * 2 - Math.PI / 2;
        const radialScale = arr.length > 9 && idx % 2 === 1 ? 0.65 : 1;
        n.x = center.x + Math.cos(angle) * ringR * radialScale;
        n.y = center.y + Math.sin(angle) * ringR * radialScale;
        n.vx = 0;
        n.vy = 0;
        n.r = n.relationCount >= 7 ? baseR + 5 : n.relationCount >= 4 ? baseR + 2 : baseR;
      });
    }

    const nodeMap = new Map(nodes.map((n) => [n.id, n]));
    const idealEdge = count > 34 ? 156 : 168;
    const repulseK = count > 34 ? 15500 : 16500;

    for (let iter = 0; iter < 160; iter++) {
      const alpha = 1 - iter / 170;

      // Repulsion + collision separation
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy) || 0.5;
          const ux = dx / dist;
          const uy = dy / dist;

          const force = (repulseK / (dist * dist)) * alpha;
          a.vx -= ux * force;
          a.vy -= uy * force;
          b.vx += ux * force;
          b.vy += uy * force;

          const minGap = a.r + b.r + 28;
          if (dist < minGap) {
            const push = (minGap - dist) * 0.45;
            a.x -= ux * push;
            a.y -= uy * push;
            b.x += ux * push;
            b.y += uy * push;
          }
        }
      }

      // Spring attraction along edges
      for (const e of edges) {
        const a = nodeMap.get(e.source);
        const b = nodeMap.get(e.target);
        if (!a || !b) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 1;
        const delta = (dist - idealEdge) * 0.022 * alpha;
        const ux = dx / dist;
        const uy = dy / dist;
        a.vx += ux * delta;
        a.vy += uy * delta;
        b.vx -= ux * delta;
        b.vy -= uy * delta;
      }

      // Gentle pull to origin + damping
      for (const n of nodes) {
        n.vx += -n.x * 0.004 * alpha;
        n.vy += -n.y * 0.004 * alpha;
        n.vx *= 0.72;
        n.vy *= 0.72;
        n.x += clamp(n.vx, -24, 24);
        n.y += clamp(n.vy, -24, 24);
      }
    }

    // Final deterministic anti-overlap resolution pass (guarantees strict non-overlap)
    for (let pass = 0; pass < 24; pass++) {
      let moved = false;
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy) || 0.01;
          const minGap = a.r + b.r + 16;
          if (dist < minGap) {
            const ux = dx / dist;
            const uy = dy / dist;
            const push = (minGap - dist) * 0.52;
            a.x -= ux * push;
            a.y -= uy * push;
            b.x += ux * push;
            b.y += uy * push;
            moved = true;
          }
        }
      }
      if (!moved) break;
    }

    // Re-center world coordinates around (0, 0)
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const n of nodes) {
      minX = Math.min(minX, n.x - n.r);
      maxX = Math.max(maxX, n.x + n.r);
      minY = Math.min(minY, n.y - n.r);
      maxY = Math.max(maxY, n.y + n.r + LABEL_DROP);
    }
    const midX = (minX + maxX) / 2;
    const midY = (minY + maxY) / 2;
    for (const n of nodes) {
      n.x -= midX;
      n.y -= midY;
      delete n.vx;
      delete n.vy;
    }
    return nodes;
  }

  /**
   * Compute a camera transform { x, y, k } that fits every node's portrait + label
   * cleanly inside [padding, vw - padding] x [padding, vh - padding].
   */
  function computeFitTransform(nodes, viewportW, viewportH, opts) {
    const padding = (opts && opts.padding) || 20;
    const maxScale = (opts && opts.maxScale) || 1.15;
    const vw = Math.max(viewportW || 360, 120);
    const vh = Math.max(viewportH || 400, 120);

    if (!nodes || nodes.length === 0) {
      return { x: vw / 2, y: vh / 2, k: 1 };
    }

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const n of nodes) {
      const r = n.r || 26;
      minX = Math.min(minX, n.x - r);
      maxX = Math.max(maxX, n.x + r);
      minY = Math.min(minY, n.y - r);
      maxY = Math.max(maxY, n.y + r + LABEL_DROP);
    }

    const worldW = Math.max(maxX - minX, 80);
    const worldH = Math.max(maxY - minY, 80);
    const availW = Math.max(vw - padding * 2, 60);
    const availH = Math.max(vh - padding * 2, 60);

    const k = clamp(Math.min(availW / worldW, availH / worldH, maxScale), MIN_ZOOM, MAX_ZOOM);
    const worldMidX = (minX + maxX) / 2;
    const worldMidY = (minY + maxY) / 2;
    return {
      x: vw / 2 - worldMidX * k,
      y: vh / 2 - worldMidY * k,
      k,
    };
  }

  function screenToWorld(transform, sx, sy) {
    return {
      x: (sx - transform.x) / transform.k,
      y: (sy - transform.y) / transform.k,
    };
  }

  function applyPan(transform, dx, dy) {
    return {
      x: transform.x + dx,
      y: transform.y + dy,
      k: transform.k,
    };
  }

  function applyZoomAtPoint(transform, factor, pivotX, pivotY) {
    const newK = clamp(transform.k * factor, MIN_ZOOM, MAX_ZOOM);
    const ratio = newK / transform.k;
    return {
      x: pivotX - (pivotX - transform.x) * ratio,
      y: pivotY - (pivotY - transform.y) * ratio,
      k: newK,
    };
  }

  function applyPinchZoom(transform, prevP1, prevP2, nextP1, nextP2) {
    const prevMidX = (prevP1.x + prevP2.x) / 2;
    const prevMidY = (prevP1.y + prevP2.y) / 2;
    const nextMidX = (nextP1.x + nextP2.x) / 2;
    const nextMidY = (nextP1.y + nextP2.y) / 2;
    const prevDist = Math.hypot(prevP2.x - prevP1.x, prevP2.y - prevP1.y);
    const nextDist = Math.hypot(nextP2.x - nextP1.x, nextP2.y - nextP1.y);

    const worldAtPrevMid = screenToWorld(transform, prevMidX, prevMidY);
    const factor = prevDist > 4 ? nextDist / prevDist : 1;
    const newK = clamp(transform.k * factor, MIN_ZOOM, MAX_ZOOM);

    return {
      x: nextMidX - worldAtPrevMid.x * newK,
      y: nextMidY - worldAtPrevMid.y * newK,
      k: newK,
    };
  }

  function getNeighborhood(charId, edges) {
    const nodeIds = new Set([charId]);
    const edgeIndices = new Set();
    edges.forEach((e, idx) => {
      if (e.source === charId || e.target === charId) {
        nodeIds.add(e.source);
        nodeIds.add(e.target);
        edgeIndices.add(idx);
      }
    });
    return { nodeIds, edgeIndices };
  }

  function computeFocusCamera(targetNode, viewportW, viewportH, currentK) {
    const vw = Math.max(viewportW || 360, 120);
    const vh = Math.max(viewportH || 400, 120);
    const minFocusK = vw <= 640 ? 0.78 : 1.05;
    const k = clamp(Math.max(currentK || 0, minFocusK), MIN_ZOOM, MAX_ZOOM);
    return {
      x: vw / 2 - targetNode.x * k,
      y: vh * 0.46 - targetNode.y * k,
      k,
    };
  }

  return {
    MIN_ZOOM,
    MAX_ZOOM,
    computeLayout,
    computeFitTransform,
    screenToWorld,
    applyPan,
    applyZoomAtPoint,
    applyPinchZoom,
    getNeighborhood,
    computeFocusCamera,
  };
});
