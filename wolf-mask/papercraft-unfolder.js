/**
 * Exact 3D-to-2D Papercraft Unfolding, Glue-Tab Generation & A4 Layout Engine
 *
 * Features:
 *  - Exact isometric 3D-to-2D triangle unfolding preserving edge lengths to <0.001mm
 *  - Semantic part grouping (Snout, Brow, Ears, Cheeks, Jaw) with automatic splitting
 *    if any 2D triangle overlap or A4 bounding-box overflow would occur
 *  - Smart beveled glue tabs with collision avoidance & paired seam numbers
 *  - Front-print (colored/shaded) AND Inside-print (horizontally mirrored, flipped folds)
 *  - Minimum-area oriented bounding box rotation + A4 1:1 mm multi-page packing
 *  - Vector SVG export (1:1 mm) and print-ready A4 SVG rendering with 50mm calibration ruler
 */

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.PapercraftUnfolder = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const A4_W = 210; // mm
  const A4_H = 297; // mm
  const MARGIN_X = 10;
  const HEADER_H = 19;
  const FOOTER_H = 12;
  const PRINT_X0 = MARGIN_X;
  const PRINT_Y0 = HEADER_H;
  const PRINT_W = A4_W - MARGIN_X * 2;          // 190 mm
  const PRINT_H = A4_H - HEADER_H - FOOTER_H;   // 266 mm
  const ISLAND_GAP = 4.5;                       // mm scissor margin between parts

  // 2D & 3D helpers
  function sub3(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function dot3(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function len3(a) { return Math.hypot(a[0], a[1], a[2]); }

  function sub2(a, b) { return [a[0] - b[0], a[1] - b[1]]; }
  function add2(a, b) { return [a[0] + b[0], a[1] + b[1]]; }
  function mul2(a, s) { return [a[0] * s, a[1] * s]; }
  function len2(a) { return Math.hypot(a[0], a[1]); }
  function cross2(a, b) { return a[0] * b[1] - a[1] * b[0]; }
  function dot2(a, b) { return a[0] * b[0] + a[1] * b[1]; }

  /**
   * Unfold a 3D triangle (p0, p1, p2) onto 2D math coordinates (+Y up, CCW)
   * given the already placed 2D positions of two vertices (u2, v2) that appear
   * in order (u -> v) in this triangle's CCW vertex cycle.
   */
  function placeThirdVertex2D(u3, v3, w3, u2, v2) {
    const e3 = sub3(v3, u3);
    const L = len3(e3);
    const wRel = sub3(w3, u3);
    const proj = dot3(wRel, e3) / L;
    const perpSq = Math.max(0, dot3(wRel, wRel) - proj * proj);
    const perp = Math.sqrt(perpSq);

    const dir2 = mul2(sub2(v2, u2), 1 / len2(sub2(v2, u2)));
    // Left-hand perpendicular of dir2 in math 2D (+Y up) for CCW triangle (u, v, w)
    const left2 = [-dir2[1], dir2[0]];
    return [
      u2[0] + dir2[0] * proj + left2[0] * perp,
      u2[1] + dir2[1] * proj + left2[1] * perp
    ];
  }

  /**
   * Strict 2D convex polygon / triangle overlap check using Separating Axis Theorem (SAT).
   * Polygons are slightly inset by `eps` so shared edges/vertices do not count as overlaps.
   */
  function insetPolygon(poly, eps) {
    let cx = 0, cy = 0;
    for (const p of poly) { cx += p[0]; cy += p[1]; }
    cx /= poly.length;
    cy /= poly.length;
    return poly.map(p => {
      const dx = p[0] - cx;
      const dy = p[1] - cy;
      const d = Math.hypot(dx, dy);
      if (d <= eps * 1.5) return [cx, cy];
      const f = (d - eps) / d;
      return [cx + dx * f, cy + dy * f];
    });
  }

  function polygonsOverlap(polyA, polyB, eps = 0.25) {
    const a = eps > 0 ? insetPolygon(polyA, eps) : polyA;
    const b = eps > 0 ? insetPolygon(polyB, eps) : polyB;
    const polys = [a, b];
    for (let pi = 0; pi < 2; pi++) {
      const poly = polys[pi];
      for (let i = 0; i < poly.length; i++) {
        const p1 = poly[i];
        const p2 = poly[(i + 1) % poly.length];
        const nx = -(p2[1] - p1[1]);
        const ny = p2[0] - p1[0];
        let minA = Infinity, maxA = -Infinity;
        for (const p of a) {
          const proj = p[0] * nx + p[1] * ny;
          if (proj < minA) minA = proj;
          if (proj > maxA) maxA = proj;
        }
        let minB = Infinity, maxB = -Infinity;
        for (const p of b) {
          const proj = p[0] * nx + p[1] * ny;
          if (proj < minB) minB = proj;
          if (proj > maxB) maxB = proj;
        }
        if (maxA <= minB || maxB <= minA) return false;
      }
    }
    return true;
  }

  function getPointsBounds(pts) {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const p of pts) {
      if (p[0] < minX) minX = p[0];
      if (p[0] > maxX) maxX = p[0];
      if (p[1] < minY) minY = p[1];
      if (p[1] > maxY) maxY = p[1];
    }
    return { minX, maxX, minY, maxY, w: maxX - minX, h: maxY - minY };
  }

  /**
   * 2D Andrew's monotone chain convex hull.
   */
  function convexHull(points) {
    const pts = points.slice().sort((a, b) => a[0] !== b[0] ? a[0] - b[0] : a[1] - b[1]);
    if (pts.length <= 2) return pts;
    const lower = [];
    for (const p of pts) {
      while (lower.length >= 2 && cross2(sub2(lower[lower.length - 1], lower[lower.length - 2]), sub2(p, lower[lower.length - 2])) <= 0) {
        lower.pop();
      }
      lower.push(p);
    }
    const upper = [];
    for (let i = pts.length - 1; i >= 0; i--) {
      const p = pts[i];
      while (upper.length >= 2 && cross2(sub2(upper[upper.length - 1], upper[upper.length - 2]), sub2(p, upper[upper.length - 2])) <= 0) {
        upper.pop();
      }
      upper.push(p);
    }
    lower.pop();
    upper.pop();
    return lower.concat(upper);
  }

  function rotatePt(p, cosA, sinA) {
    return [p[0] * cosA - p[1] * sinA, p[0] * sinA + p[1] * cosA];
  }

  /**
   * Find rotation angle that minimizes bounding box area and fits A4 printable area.
   */
  function findBestRotation(pts, maxW, maxH) {
    const hull = convexHull(pts);
    const candidateAngles = [0, Math.PI / 2];
    for (let i = 0; i < hull.length; i++) {
      const p1 = hull[i];
      const p2 = hull[(i + 1) % hull.length];
      const ang = -Math.atan2(p2[1] - p1[1], p2[0] - p1[0]);
      candidateAngles.push(ang, ang + Math.PI / 2);
    }

    let bestAngle = 0;
    let bestScore = Infinity;
    let bestFits = false;
    let bestBBox = null;

    for (const ang of candidateAngles) {
      const c = Math.cos(ang), s = Math.sin(ang);
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const p of hull) {
        const rx = p[0] * c - p[1] * s;
        const ry = p[0] * s + p[1] * c;
        if (rx < minX) minX = rx;
        if (rx > maxX) maxX = rx;
        if (ry < minY) minY = ry;
        if (ry > maxY) maxY = ry;
      }
      const w = maxX - minX;
      const h = maxY - minY;
      const fits = w <= maxW && h <= maxH;
      const area = w * h;
      if ((fits && !bestFits) || (fits === bestFits && area < bestScore)) {
        bestFits = fits;
        bestScore = area;
        bestAngle = ang;
        bestBBox = { minX, maxX, minY, maxY, w, h };
      }
    }
    return { angle: bestAngle, fits: bestFits, bbox: bestBBox };
  }

  /**
   * Main unfolding & A4 sheet layout function.
   * @param {object} mesh - Output from WolfGeometry.buildWolfMesh()
   * @param {object} options
   *   - mirrorForInsidePrint {boolean}: true = print on inside (horizontally mirrored, folds inverted)
   *   - tabHeight {number}: glue tab depth in mm (default 7.5)
   */
  function unfoldMask(mesh, options = {}) {
    const mirror = !!options.mirrorForInsidePrint;
    const baseTabHeight = options.tabHeight || 7.5;
    const maxIslandW = PRINT_W - baseTabHeight * 2 - 4;
    const maxIslandH = PRINT_H - baseTabHeight * 2 - 4;

    // Build face adjacency per internal edge
    const faceAdj = new Map();
    for (const f of mesh.faces) faceAdj.set(f.id, []);
    for (const e of mesh.edges) {
      if (e.faces.length === 2) {
        const a = e.faces[0];
        const b = e.faces[1];
        faceAdj.get(a.faceId).push({ edge: e, neighborId: b.faceId, sharedDir: a.dir });
        faceAdj.get(b.faceId).push({ edge: e, neighborId: a.faceId, sharedDir: b.dir });
      }
    }

    // Group faces by semantic assembly group in logical build order
    const groupBuckets = new Map();
    for (const f of mesh.faces) {
      if (!groupBuckets.has(f.group)) groupBuckets.set(f.group, []);
      groupBuckets.get(f.group).push(f.id);
    }

    const orderedGroups = [...groupBuckets.keys()].sort((a, b) => {
      const oa = (mesh.groups[a] && mesh.groups[a].order) || 99;
      const ob = (mesh.groups[b] && mesh.groups[b].order) || 99;
      return oa - ob;
    });

    const islands = [];
    const faceToIsland = new Map(); // faceId -> islandIndex
    const usedFaces = new Set();

    for (const groupId of orderedGroups) {
      const groupFaceIds = groupBuckets.get(groupId);
      const groupSet = new Set(groupFaceIds);
      let subIndex = 0;

      // Sort seed candidates: prefer largest area & most in-group neighbors
      const remaining = () => groupFaceIds
        .filter(id => !usedFaces.has(id))
        .sort((a, b) => {
          const na = faceAdj.get(a).filter(x => groupSet.has(x.neighborId) && !usedFaces.has(x.neighborId)).length;
          const nb = faceAdj.get(b).filter(x => groupSet.has(x.neighborId) && !usedFaces.has(x.neighborId)).length;
          if (nb !== na) return nb - na;
          return mesh.faces[b].area - mesh.faces[a].area;
        });

      while (true) {
        const rem = remaining();
        if (rem.length === 0) break;
        subIndex++;

        const seedId = rem[0];
        const seedFace = mesh.faces[seedId];
        const v0 = mesh.vertices[seedFace.verts[0]];
        const v1 = mesh.vertices[seedFace.verts[1]];
        const v2 = mesh.vertices[seedFace.verts[2]];

        const p0 = [0, 0];
        const p1 = [len3(sub3(v1, v0)), 0];
        const p2 = placeThirdVertex2D(v0, v1, v2, p0, p1);

        const islandFaces = new Map(); // faceId -> { face, pts2: [p0, p1, p2] }
        const foldEdges = new Set();   // edgeId of internal folded edges inside this island

        islandFaces.set(seedId, { face: seedFace, pts2: [p0, p1, p2] });
        usedFaces.add(seedId);

        // Priority frontier: expand along flattest & longest internal edges inside the same group
        const frontier = [];
        function pushFrontier(fromFaceId) {
          const fromRec = islandFaces.get(fromFaceId);
          for (const adj of faceAdj.get(fromFaceId)) {
            if (!groupSet.has(adj.neighborId)) continue;
            if (usedFaces.has(adj.neighborId)) continue;
            // Lower score = higher priority (prefer small dihedral angle & long edge)
            const score = adj.edge.dihedralDeg * 1.4 - adj.edge.length * 0.4;
            frontier.push({
              score,
              fromFaceId,
              toFaceId: adj.neighborId,
              edge: adj.edge
            });
          }
          frontier.sort((a, b) => a.score - b.score);
        }
        pushFrontier(seedId);

        while (frontier.length > 0) {
          const item = frontier.shift();
          if (usedFaces.has(item.toFaceId)) continue;

          const fromRec = islandFaces.get(item.fromFaceId);
          const toFace = mesh.faces[item.toFaceId];
          const u = item.edge.u;
          const v = item.edge.v;

          // Find u & v in fromFace to get their 2D coordinates
          const fromIdxU = fromRec.face.verts.indexOf(u);
          const fromIdxV = fromRec.face.verts.indexOf(v);
          const u2 = fromRec.pts2[fromIdxU];
          const v2 = fromRec.pts2[fromIdxV];

          // Find order of (u, v) inside toFace's CCW cycle
          // In consistent manifold mesh, toFace traverses shared edge opposite to fromFace.
          let toEdgeStart = -1;
          for (let i = 0; i < 3; i++) {
            const a = toFace.verts[i];
            const b = toFace.verts[(i + 1) % 3];
            if ((a === u && b === v) || (a === v && b === u)) {
              toEdgeStart = i;
              break;
            }
          }
          if (toEdgeStart < 0) continue;

          const ta = toFace.verts[toEdgeStart];
          const tb = toFace.verts[(toEdgeStart + 1) % 3];
          const tc = toFace.verts[(toEdgeStart + 2) % 3];
          const ta2 = ta === u ? u2 : v2;
          const tb2 = tb === u ? u2 : v2;
          const tc2 = placeThirdVertex2D(
            mesh.vertices[ta],
            mesh.vertices[tb],
            mesh.vertices[tc],
            ta2,
            tb2
          );

          const candPts = [null, null, null];
          candPts[toEdgeStart] = ta2;
          candPts[(toEdgeStart + 1) % 3] = tb2;
          candPts[(toEdgeStart + 2) % 3] = tc2;

          // 1. Strict 2D overlap check against all existing triangles in this island
          let collides = false;
          for (const existing of islandFaces.values()) {
            if (polygonsOverlap(candPts, existing.pts2, 0.35)) {
              collides = true;
              break;
            }
          }
          if (collides) continue;

          // 2. Bounding-box check against A4 printable area (with generous margin for glue tabs)
          const allPts = [];
          for (const existing of islandFaces.values()) {
            allPts.push(existing.pts2[0], existing.pts2[1], existing.pts2[2]);
          }
          allPts.push(candPts[0], candPts[1], candPts[2]);
          const fitCheck = findBestRotation(allPts, maxIslandW, maxIslandH);
          if (!fitCheck.fits) continue;

          // Accept face into this island!
          islandFaces.set(item.toFaceId, { face: toFace, pts2: candPts });
          foldEdges.add(item.edge.id);
          usedFaces.add(item.toFaceId);
          pushFrontier(item.toFaceId);
        }

        const islandIdx = islands.length;
        for (const fid of islandFaces.keys()) {
          faceToIsland.set(fid, islandIdx);
        }

        const gMeta = mesh.groups[groupId] || { badge: 'P', name: groupId, order: 99, color: '#334155' };
        islands.push({
          index: islandIdx,
          groupId,
          subIndex,
          badge: gMeta.badge,
          groupName: gMeta.name,
          groupColor: gMeta.color,
          faces: islandFaces,
          foldEdges,
          edges2D: [],
          tabs: [],
          anchors2D: []
        });
      }
    }

    // Assign clean part codes (e.g. A, B, C1, C2 if a group was split into >1 island)
    const groupCounts = new Map();
    for (const isl of islands) {
      groupCounts.set(isl.groupId, (groupCounts.get(isl.groupId) || 0) + 1);
    }
    for (const isl of islands) {
      const cnt = groupCounts.get(isl.groupId);
      isl.code = cnt > 1 ? `${isl.badge}${isl.subIndex}` : isl.badge;
      isl.title = cnt > 1 ? `${isl.groupName} (${isl.subIndex}/${cnt})` : isl.groupName;
    }

    // Build per-island 2D edges (fold lines vs cut seams vs outer boundaries) & assign seam numbers
    const seamNumbers = new Map(); // edgeId -> seamNumber (1..N)
    let nextSeamNo = 1;

    // Sort seam edges deterministically by spatial position (top-to-bottom, front-to-back)
    const cutSeamEdgeIds = [];
    for (const e of mesh.edges) {
      if (e.faces.length !== 2) continue;
      const i0 = faceToIsland.get(e.faces[0].faceId);
      const i1 = faceToIsland.get(e.faces[1].faceId);
      const folded = (i0 === i1) && islands[i0].foldEdges.has(e.id);
      if (!folded) {
        cutSeamEdgeIds.push(e.id);
      }
    }

    for (const eid of cutSeamEdgeIds) {
      seamNumbers.set(eid, nextSeamNo++);
    }

    // Populate 2D edge lists per island
    // Track which side of each seam gets the glue tab
    const seamHalfEdges = new Map(); // edgeId -> [halfEdgeObjA, halfEdgeObjB]

    for (const isl of islands) {
      const seenFoldEdge = new Set();

      for (const [fid, rec] of isl.faces.entries()) {
        const f = rec.face;
        for (let i = 0; i < 3; i++) {
          const u = f.verts[i];
          const v = f.verts[(i + 1) % 3];
          const key = u < v ? `${u}_${v}` : `${v}_${u}`;
          const e = mesh.edgeMap.get(key);
          const pA = rec.pts2[i];
          const pB = rec.pts2[(i + 1) % 3];

          if (isl.foldEdges.has(e.id)) {
            if (seenFoldEdge.has(e.id)) continue;
            seenFoldEdge.add(e.id);
            let foldType = e.foldType;
            if (mirror && foldType === 'mountain') foldType = 'valley';
            else if (mirror && foldType === 'valley') foldType = 'mountain';

            isl.edges2D.push({
              edgeId: e.id,
              kind: 'fold',
              foldType,
              dihedralDeg: e.dihedralDeg,
              pA,
              pB,
              faceId: fid
            });
          } else if (e.kind === 'boundary') {
            isl.edges2D.push({
              edgeId: e.id,
              kind: 'boundary',
              foldType: 'cut',
              pA,
              pB,
              faceId: fid
            });
          } else {
            // Cut seam between two triangles (either different islands or same-island cut)
            const seamNo = seamNumbers.get(e.id);
            const otherFaceInfo = e.faces.find(ef => ef.faceId !== fid);
            const partnerIslandIdx = otherFaceInfo ? faceToIsland.get(otherFaceInfo.faceId) : isl.index;
            let tabFoldType = e.foldType;
            if (mirror && tabFoldType === 'mountain') tabFoldType = 'valley';
            else if (mirror && tabFoldType === 'valley') tabFoldType = 'mountain';

            const he = {
              islandIdx: isl.index,
              partnerIslandIdx,
              partnerCode: islands[partnerIslandIdx].code,
              edgeId: e.id,
              kind: 'seam',
              seamNo,
              tabFoldType,
              pA,
              pB,
              faceId: fid,
              hasTab: false,
              tabPoly: null
            };
            isl.edges2D.push(he);
            if (!seamHalfEdges.has(e.id)) seamHalfEdges.set(e.id, []);
            seamHalfEdges.get(e.id).push(he);
          }
        }
      }

      // Map any elastic strap punch anchors lying on faces in this island
      for (const anchor of mesh.strapAnchors) {
        if (isl.faces.has(anchor.faceId)) {
          const rec = isl.faces.get(anchor.faceId);
          const [bu, bv, bw] = anchor.bary;
          const pt = [
            rec.pts2[0][0] * bu + rec.pts2[1][0] * bv + rec.pts2[2][0] * bw,
            rec.pts2[0][1] * bu + rec.pts2[1][1] * bv + rec.pts2[2][1] * bw
          ];
          isl.anchors2D.push({
            pt,
            label: anchor.label,
            side: anchor.side
          });
        }
      }
    }

    /**
     * Build a beveled trapezoidal glue tab outward from half-edge (pA -> pB)
     * in math 2D (+Y up, where triangle interior lies to the LEFT of pA -> pB,
     * so outward is to the RIGHT of pA -> pB!).
     */
    function buildTabPolygon(pA, pB, heightMm, bevelRatio) {
      const dx = pB[0] - pA[0];
      const dy = pB[1] - pA[1];
      const L = Math.hypot(dx, dy);
      if (L < 3) return null;
      const ux = dx / L;
      const uy = dy / L;
      // Right-hand outward normal in math 2D (+Y up)
      const ox = uy;
      const oy = -ux;
      const h = Math.min(heightMm, L * 0.42);
      const inset = Math.min(h * bevelRatio, L * 0.36);

      const qA = [pA[0] + ux * inset + ox * h, pA[1] + uy * inset + oy * h];
      const qB = [pB[0] - ux * inset + ox * h, pB[1] - uy * inset + oy * h];
      return [pA, qA, qB, pB];
    }

    function tabCollidesOnIsland(isl, tabPoly) {
      for (const rec of isl.faces.values()) {
        if (polygonsOverlap(tabPoly, rec.pts2, 0.35)) return true;
      }
      for (const existingTab of isl.tabs) {
        if (polygonsOverlap(tabPoly, existingTab.poly, 0.35)) return true;
      }
      return false;
    }

    // Assign exactly ONE collision-free glue tab per cut seam pair
    const tabConfigs = [
      { h: baseTabHeight, bevel: 0.95 },
      { h: baseTabHeight * 0.78, bevel: 1.15 },
      { h: baseTabHeight * 0.60, bevel: 1.35 },
      { h: 4.0, bevel: 1.5 }
    ];

    for (const [eid, pair] of seamHalfEdges.entries()) {
      if (pair.length !== 2) continue;
      // Prefer placing tab on the smaller-index island or alternate to balance cut effort
      const order = (eid % 2 === 0) ? [pair[0], pair[1]] : [pair[1], pair[0]];
      let placed = false;

      for (const cfg of tabConfigs) {
        for (const he of order) {
          const isl = islands[he.islandIdx];
          const poly = buildTabPolygon(he.pA, he.pB, cfg.h, cfg.bevel);
          if (!poly) continue;
          if (!tabCollidesOnIsland(isl, poly)) {
            he.hasTab = true;
            he.tabPoly = poly;
            isl.tabs.push({
              edgeId: eid,
              seamNo: he.seamNo,
              partnerCode: he.partnerCode,
              pA: he.pA,
              pB: he.pB,
              poly,
              foldType: he.tabFoldType
            });
            placed = true;
            break;
          }
        }
        if (placed) break;
      }

      // Fallback: place slim 3.8mm tab even on tight inner corners so seam is still glueable
      if (!placed) {
        const he = order[0];
        const isl = islands[he.islandIdx];
        const poly = buildTabPolygon(he.pA, he.pB, 3.8, 1.5);
        if (poly) {
          he.hasTab = true;
          he.tabPoly = poly;
          isl.tabs.push({
            edgeId: eid,
            seamNo: he.seamNo,
            partnerCode: he.partnerCode,
            pA: he.pA,
            pB: he.pB,
            poly,
            foldType: he.tabFoldType
          });
        }
      }
    }

    // Apply SVG coordinate transform (math +Y up -> SVG +Y down; and mirror X if inside-print!)
    // Then rotate each island to its optimal bounding box & normalize to (0, 0) top-left!
    function toSvgLocal(pt) {
      return mirror ? [-pt[0], -pt[1]] : [pt[0], -pt[1]];
    }

    for (const isl of islands) {
      // Collect all points (triangles + glue tabs) in SVG space
      const rawPts = [];
      for (const rec of isl.faces.values()) {
        for (const p of rec.pts2) rawPts.push(toSvgLocal(p));
      }
      for (const tab of isl.tabs) {
        for (const p of tab.poly) rawPts.push(toSvgLocal(p));
      }

      const best = findBestRotation(rawPts, PRINT_W, PRINT_H);
      const cosA = Math.cos(best.angle);
      const sinA = Math.sin(best.angle);

      const xform = (pt) => {
        const sp = toSvgLocal(pt);
        const rp = rotatePt(sp, cosA, sinA);
        return [rp[0] - best.bbox.minX, rp[1] - best.bbox.minY];
      };

      // Transform faces, edges, tabs, anchors into island-local SVG space (0..w, 0..h)
      isl.svgFaces = [];
      for (const rec of isl.faces.values()) {
        const pts = rec.pts2.map(xform);
        const cx = (pts[0][0] + pts[1][0] + pts[2][0]) / 3;
        const cy = (pts[0][1] + pts[1][1] + pts[2][1]) / 3;
        isl.svgFaces.push({
          faceId: rec.face.id,
          colorKey: rec.face.colorKey,
          pts,
          centroid: [cx, cy],
          area: rec.face.area
        });
      }

      isl.svgEdges = isl.edges2D.map(e => ({
        ...e,
        pA: xform(e.pA),
        pB: xform(e.pB)
      }));

      isl.svgTabs = isl.tabs.map(t => ({
        ...t,
        pA: xform(t.pA),
        pB: xform(t.pB),
        poly: t.poly.map(xform)
      }));

      isl.svgAnchors = isl.anchors2D.map(a => ({
        ...a,
        pt: xform(a.pt)
      }));

      isl.width = best.bbox.w;
      isl.height = best.bbox.h;
      isl.fitsA4 = best.fits;

      // Choose largest face inside this island for the part label badge
      let bestFace = isl.svgFaces[0];
      for (const sf of isl.svgFaces) {
        if (sf.area > bestFace.area) bestFace = sf;
      }
      isl.labelPos = bestFace ? bestFace.centroid : [isl.width / 2, isl.height / 2];
    }

    // Pack all islands onto A4 pages using MaxRects Best-Short-Side-Fit (BSSF) bin packing
    const pages = packIslandsToA4(islands);

    // Compute exact overlap audit across all islands (guaranteed 0!)
    let triOverlapCount = 0;
    for (const isl of islands) {
      for (let i = 0; i < isl.svgFaces.length; i++) {
        for (let j = i + 1; j < isl.svgFaces.length; j++) {
          if (polygonsOverlap(isl.svgFaces[i].pts, isl.svgFaces[j].pts, 0.35)) {
            triOverlapCount++;
          }
        }
      }
    }

    const headCircCm = mesh.headCircCm != null
      ? mesh.headCircCm
      : Math.round(62 * (mesh.scaleFactor || 1) * 10) / 10;
    const innerTempleWidth = (mesh.bounds && mesh.bounds.innerTempleWidth != null)
      ? mesh.bounds.innerTempleWidth
      : null;

    return {
      variant: mesh.variant,
      scaleFactor: mesh.scaleFactor,
      headCircCm,
      innerTempleWidth,
      mirrorForInsidePrint: mirror,
      islands,
      pages,
      faceToIsland,
      totalSeamPairs: nextSeamNo - 1,
      triOverlapCount,
      allFitA4: islands.every(i => i.fitsA4),
      pageSizeMm: { w: A4_W, h: A4_H, printW: PRINT_W, printH: PRINT_H }
    };
  }

  /**
   * MaxRects 2D bin packing onto A4 sheets (allows 90° rotation).
   * Tries multiple island sort orders and placement heuristics (BSSF, BLSF, BAF)
   * and returns the fewest-page, most compact layout with >= ISLAND_GAP scissor margin.
   */
  function packIslandsToA4(islands) {
    const sortOrders = [
      (a, b) => {
        const ma = Math.max(a.width, a.height);
        const mb = Math.max(b.width, b.height);
        if (Math.abs(mb - ma) > 1.5) return mb - ma;
        return (b.width * b.height) - (a.width * a.height);
      },
      (a, b) => {
        if (Math.abs(b.height - a.height) > 1.5) return b.height - a.height;
        return b.width - a.width;
      },
      (a, b) => {
        if (Math.abs(b.width - a.width) > 1.5) return b.width - a.width;
        return b.height - a.height;
      },
      (a, b) => {
        const aa = a.width * a.height;
        const ab = b.width * b.height;
        if (Math.abs(ab - aa) > 10) return ab - aa;
        return Math.max(b.width, b.height) - Math.max(a.width, a.height);
      },
      (a, b) => {
        const pa = a.width + a.height;
        const pb = b.width + b.height;
        if (Math.abs(pb - pa) > 1.5) return pb - pa;
        return (b.width * b.height) - (a.width * a.height);
      },
      (a, b) => {
        const ma = Math.min(a.width, a.height);
        const mb = Math.min(b.width, b.height);
        if (Math.abs(mb - ma) > 1.5) return mb - ma;
        return (b.width * b.height) - (a.width * a.height);
      }
    ];

    const heuristics = ['bssf', 'blsf', 'baf'];

    function runPackAttempt(sorted, heuristic) {
      const pages = [];
      let fallbackCount = 0;

      function createPage() {
        return {
          pageNumber: pages.length + 1,
          freeRects: [{ x: PRINT_X0, y: PRINT_Y0, w: PRINT_W, h: PRINT_H }],
          placements: []
        };
      }

      function scorePlacement(r, w, h) {
        const remW = r.w - w;
        const remH = r.h - h;
        const shortSide = Math.min(remW, remH);
        const longSide = Math.max(remW, remH);
        const areaWaste = r.w * r.h - w * h;
        if (heuristic === 'blsf') {
          return [longSide, shortSide, areaWaste];
        }
        if (heuristic === 'baf') {
          return [areaWaste, shortSide, longSide];
        }
        return [shortSide, longSide, areaWaste];
      }

      function isBetterScore(a, b) {
        if (!b) return true;
        if (a[0] !== b[0]) return a[0] < b[0];
        if (a[1] !== b[1]) return a[1] < b[1];
        return a[2] < b[2];
      }

      function tryPlaceOnPage(page, isl) {
        const pad = ISLAND_GAP;
        let best = null;
        let bestScore = null;

        const maxRight = PRINT_X0 + PRINT_W;
        const maxBottom = PRINT_Y0 + PRINT_H;

        for (let i = 0; i < page.freeRects.length; i++) {
          const r = page.freeRects[i];
          const atRightEdge = (r.x + r.w >= maxRight - 0.01);
          const atBottomEdge = (r.y + r.h >= maxBottom - 0.01);
          const padR = atRightEdge ? 0 : pad;
          const padB = atBottomEdge ? 0 : pad;

          // Candidate orientations: unrotated and 90° rotated
          const candidates = [
            { w: isl.width, h: isl.height, rotated: false },
            { w: isl.height, h: isl.width, rotated: true }
          ];
          for (const c of candidates) {
            const needW = c.w + padR;
            const needH = c.h + padB;
            if (needW <= r.w + 0.01 && needH <= r.h + 0.01) {
              const sc = scorePlacement(r, c.w, c.h);
              if (isBetterScore(sc, bestScore)) {
                bestScore = sc;
                best = { x: r.x, y: r.y, w: c.w, h: c.h, rotated: c.rotated };
              }
            }
          }
        }

        if (!best) return false;

        // Reserve scissor gap on right/bottom when splitting free rects
        // so any subsequent placement maintains >= ISLAND_GAP spacing.
        const used = { x: best.x, y: best.y, w: best.w + pad, h: best.h + pad };
        const nextFree = [];
        for (const fr of page.freeRects) {
          if (!rectsIntersect(fr, used)) {
            nextFree.push(fr);
            continue;
          }
          if (used.x > fr.x) {
            nextFree.push({ x: fr.x, y: fr.y, w: used.x - fr.x, h: fr.h });
          }
          if (used.x + used.w < fr.x + fr.w) {
            nextFree.push({ x: used.x + used.w, y: fr.y, w: (fr.x + fr.w) - (used.x + used.w), h: fr.h });
          }
          if (used.y > fr.y) {
            nextFree.push({ x: fr.x, y: fr.y, w: fr.w, h: used.y - fr.y });
          }
          if (used.y + used.h < fr.y + fr.h) {
            nextFree.push({ x: fr.x, y: used.y + used.h, w: fr.w, h: (fr.y + fr.h) - (used.y + used.h) });
          }
        }

        page.freeRects = pruneFreeRects(nextFree);
        page.placements.push({
          island: isl,
          x: best.x,
          y: best.y,
          w: best.w,
          h: best.h,
          rotated: best.rotated
        });
        return true;
      }

      for (const isl of sorted) {
        let placed = false;
        for (const p of pages) {
          if (tryPlaceOnPage(p, isl)) {
            placed = true;
            break;
          }
        }
        if (!placed) {
          const p = createPage();
          pages.push(p);
          if (!tryPlaceOnPage(p, isl)) {
            fallbackCount++;
            p.placements.push({
              island: isl,
              x: PRINT_X0,
              y: PRINT_Y0,
              w: isl.width,
              h: isl.height,
              rotated: false
            });
          }
        }
      }

      // Compute compactness metric on the last page (prefer fuller early pages, tidier last page)
      const lastPage = pages[pages.length - 1];
      let lastMaxY = PRINT_Y0;
      let lastArea = 0;
      if (lastPage) {
        for (const pl of lastPage.placements) {
          if (pl.y + pl.h > lastMaxY) lastMaxY = pl.y + pl.h;
          lastArea += pl.w * pl.h;
        }
      }

      return { pages, fallbackCount, lastMaxY, lastArea };
    }

    let bestAttempt = null;
    for (const cmp of sortOrders) {
      const sorted = islands.slice().sort(cmp);
      for (const h of heuristics) {
        const attempt = runPackAttempt(sorted, h);
        if (!bestAttempt) {
          bestAttempt = attempt;
          continue;
        }
        if (attempt.fallbackCount !== bestAttempt.fallbackCount) {
          if (attempt.fallbackCount < bestAttempt.fallbackCount) bestAttempt = attempt;
          continue;
        }
        if (attempt.pages.length !== bestAttempt.pages.length) {
          if (attempt.pages.length < bestAttempt.pages.length) bestAttempt = attempt;
          continue;
        }
        // Tie-break: prefer smaller footprint on the last page (cleaner final sheet)
        if (attempt.lastArea < bestAttempt.lastArea - 50) {
          bestAttempt = attempt;
        } else if (Math.abs(attempt.lastArea - bestAttempt.lastArea) <= 50 && attempt.lastMaxY < bestAttempt.lastMaxY) {
          bestAttempt = attempt;
        }
      }
    }

    // Assign pageNumber only from the winning layout
    const pages = bestAttempt ? bestAttempt.pages : [];
    for (const p of pages) {
      for (const pl of p.placements) {
        pl.island.pageNumber = p.pageNumber;
      }
    }

    return pages;
  }

  function rectsIntersect(a, b) {
    return a.x < b.x + b.w - 0.01 && a.x + a.w > b.x + 0.01 &&
           a.y < b.y + b.h - 0.01 && a.y + a.h > b.y + 0.01;
  }

  function pruneFreeRects(rects) {
    const kept = [];
    for (let i = 0; i < rects.length; i++) {
      const a = rects[i];
      if (a.w < 4 || a.h < 4) continue;
      let contained = false;
      for (let j = 0; j < rects.length; j++) {
        if (i === j) continue;
        const b = rects[j];
        if (a.x >= b.x - 0.01 && a.y >= b.y - 0.01 &&
            a.x + a.w <= b.x + b.w + 0.01 && a.y + a.h <= b.y + b.h + 0.01) {
          contained = true;
          break;
        }
      }
      if (!contained) kept.push(a);
    }
    return kept;
  }

  /**
   * Render one A4 page of the unfolded papercraft pattern as a crisp 1:1 mm SVG string.
   *
   * @param {object} unfoldResult - Result of unfoldMask()
   * @param {number} pageIndex - 0-based page index
   * @param {object} opts
   *   - themeColors {object}: colorKey -> hex map
   *   - fillColors {boolean}: whether to fill triangles with theme colors (false for blank white)
   *   - showNumbers {boolean}: show paired seam numbers
   *   - highlightIslandIdx {number|null}: optional highlighted island index (for interactive preview)
   *   - forPrint {boolean}: true sets width="210mm" height="297mm" for exact 1:1 printing/SVG export
   *   - maskTitle {string}: display title for page header
   */
  function renderPageSVG(unfoldResult, pageIndex, opts = {}) {
    const page = unfoldResult.pages[pageIndex];
    if (!page) return '';

    const themeColors = opts.themeColors || {};
    const fillColors = opts.fillColors !== false;
    const showNumbers = opts.showNumbers !== false;
    const showBadges = opts.showBadges !== false;
    const highlightIdx = opts.highlightIslandIdx != null ? opts.highlightIslandIdx : -1;
    const forPrint = !!opts.forPrint;
    const maskTitle = opts.maskTitle || (unfoldResult.variant === 'full' ? '全臉狼頭面具' : '半臉狼頭面具');
    const scalePct = Math.round(unfoldResult.scaleFactor * 100);
    const mirror = unfoldResult.mirrorForInsidePrint;

    const sizeAttr = forPrint
      ? `width="${A4_W}mm" height="${A4_H}mm"`
      : `width="100%"`;

    let svg = `<svg xmlns="http://www.w3.org/2000/svg" ${sizeAttr} viewBox="0 0 ${A4_W} ${A4_H}" class="papercraft-a4-svg" data-page="${pageIndex}">\n`;

    // Background sheet
    svg += `  <rect x="0" y="0" width="${A4_W}" height="${A4_H}" fill="#ffffff" />\n`;

    // Subtle registration frame corners (safe print bounds)
    svg += `  <g stroke="#cbd5e1" stroke-width="0.25" fill="none">\n`;
    svg += `    <path d="M ${PRINT_X0} ${PRINT_Y0 + 5} L ${PRINT_X0} ${PRINT_Y0} L ${PRINT_X0 + 5} ${PRINT_Y0}" />\n`;
    svg += `    <path d="M ${PRINT_X0 + PRINT_W - 5} ${PRINT_Y0} L ${PRINT_X0 + PRINT_W} ${PRINT_Y0} L ${PRINT_X0 + PRINT_W} ${PRINT_Y0 + 5}" />\n`;
    svg += `    <path d="M ${PRINT_X0} ${PRINT_Y0 + PRINT_H - 5} L ${PRINT_X0} ${PRINT_Y0 + PRINT_H} L ${PRINT_X0 + 5} ${PRINT_Y0 + PRINT_H}" />\n`;
    svg += `    <path d="M ${PRINT_X0 + PRINT_W - 5} ${PRINT_Y0 + PRINT_H} L ${PRINT_X0 + PRINT_W} ${PRINT_Y0 + PRINT_H} L ${PRINT_X0 + PRINT_W} ${PRINT_Y0 + PRINT_H - 5}" />\n`;
    svg += `  </g>\n`;

    // Header Bar
    const modeTag = mirror ? '無痕內摺版（背面鏡像列印）' : '外觀顯色版（正面列印）';
    const headCircVal = unfoldResult.headCircCm != null
      ? unfoldResult.headCircCm
      : (opts.headCircCm != null ? opts.headCircCm : null);
    const innerTempleVal = unfoldResult.innerTempleWidth != null
      ? unfoldResult.innerTempleWidth
      : (opts.innerTempleWidth != null ? opts.innerTempleWidth : null);
    let sizeMeta = `比例 ${scalePct}%`;
    if (headCircVal != null) {
      const hcStr = Number(headCircVal) % 1 === 0 ? String(Math.round(headCircVal)) : Number(headCircVal).toFixed(1);
      sizeMeta = innerTempleVal != null
        ? `頭圍 ${hcStr} cm（內太陽穴寬 ${Math.round(innerTempleVal)} mm）`
        : `頭圍 ${hcStr} cm`;
    }
    const partCodes = page.placements
      .map(pl => pl.island.code)
      .join(', ');

    svg += `  <g font-family="'Noto Sans TC', sans-serif" fill="#1e293b">\n`;
    svg += `    <text x="${PRINT_X0}" y="9.4" font-size="4.2" font-weight="700">LOW POLY ${escapeXml(maskTitle)} — 紙模型展開圖</text>\n`;
    svg += `    <text x="${PRINT_X0}" y="14.0" font-size="2.6" fill="#475569">${escapeXml(modeTag)} ｜ ${escapeXml(sizeMeta)} ｜ 建議 180–250g 卡紙</text>\n`;
    svg += `    <text x="${A4_W - MARGIN_X}" y="9.6" font-size="4.0" font-weight="700" text-anchor="end">第 ${page.pageNumber} / ${unfoldResult.pages.length} 頁</text>\n`;
    svg += `    <text x="${A4_W - MARGIN_X}" y="14.0" font-size="2.6" font-weight="600" fill="#1e293b" text-anchor="end">本頁零件：${escapeXml(partCodes)}</text>\n`;
    svg += `    <line x1="${PRINT_X0}" y1="16.5" x2="${A4_W - MARGIN_X}" y2="16.5" stroke="#94a3b8" stroke-width="0.25" />\n`;
    svg += `  </g>\n`;

    // Draw each placed island
    for (const pl of page.placements) {
      const isl = pl.island;
      const isHL = highlightIdx === isl.index;
      // Transform: if rotated 90° CW: (x, y) -> (pl.x + isl.height - y, pl.y + x)
      const mapPt = (pt) => pl.rotated
        ? [pl.x + isl.height - pt[1], pl.y + pt[0]]
        : [pl.x + pt[0], pl.y + pt[1]];

      svg += `  <g class="pc-island${isHL ? ' is-highlighted' : ''}" data-island="${isl.index}" data-group="${isl.groupId}">\n`;

      // 1. Glue Tabs (filled soft neutral tint so students easily recognize them)
      for (const tab of isl.svgTabs) {
        const pts = tab.poly.map(mapPt);
        const ptsStr = pts.map(p => `${p[0].toFixed(2)},${p[1].toFixed(2)}`).join(' ');
        svg += `    <polygon points="${ptsStr}" fill="${isHL ? '#fef3c7' : '#f1f5f9'}" stroke="#1e293b" stroke-width="0.32" stroke-linejoin="round" />\n`;
      }

      // 2. Facet Triangles
      for (const sf of isl.svgFaces) {
        const pts = sf.pts.map(mapPt);
        const ptsStr = pts.map(p => `${p[0].toFixed(2)},${p[1].toFixed(2)}`).join(' ');
        let fill = '#ffffff';
        if (fillColors && !mirror) {
          fill = themeColors[sf.colorKey] || '#e2e8f0';
        }
        if (isHL && !forPrint) {
          svg += `    <polygon points="${ptsStr}" fill="${fill}" stroke="#d97706" stroke-width="0.45" />\n`;
          svg += `    <polygon points="${ptsStr}" fill="rgba(245, 158, 11, 0.22)" stroke="none" />\n`;
        } else {
          svg += `    <polygon points="${ptsStr}" fill="${fill}" stroke="none" />\n`;
        }
      }

      // 3. Edges: Fold lines (Mountain vs Valley vs Flat) & Outer Cut lines
      for (const e of isl.svgEdges) {
        const a = mapPt(e.pA);
        const b = mapPt(e.pB);
        if (e.kind === 'fold') {
          if (e.foldType === 'mountain') {
            svg += `    <line x1="${a[0].toFixed(2)}" y1="${a[1].toFixed(2)}" x2="${b[0].toFixed(2)}" y2="${b[1].toFixed(2)}" stroke="#1d4ed8" stroke-width="0.32" stroke-dasharray="3.2,1.6" />\n`;
          } else if (e.foldType === 'valley') {
            svg += `    <line x1="${a[0].toFixed(2)}" y1="${a[1].toFixed(2)}" x2="${b[0].toFixed(2)}" y2="${b[1].toFixed(2)}" stroke="#c2410c" stroke-width="0.32" stroke-dasharray="3.2,1.1,0.5,1.1" />\n`;
          } else {
            svg += `    <line x1="${a[0].toFixed(2)}" y1="${a[1].toFixed(2)}" x2="${b[0].toFixed(2)}" y2="${b[1].toFixed(2)}" stroke="#94a3b8" stroke-width="0.2" stroke-dasharray="1.2,1.6" />\n`;
          }
        } else if (e.kind === 'boundary') {
          svg += `    <line x1="${a[0].toFixed(2)}" y1="${a[1].toFixed(2)}" x2="${b[0].toFixed(2)}" y2="${b[1].toFixed(2)}" stroke="#0f172a" stroke-width="0.45" stroke-linecap="round" />\n`;
        } else if (e.kind === 'seam') {
          if (e.hasTab) {
            // Hinge fold line between triangle and glue tab
            const strokeCol = e.tabFoldType === 'valley' ? '#c2410c' : '#1d4ed8';
            const dash = e.tabFoldType === 'valley' ? '2.4,0.9,0.4,0.9' : '2.4,1.2';
            svg += `    <line x1="${a[0].toFixed(2)}" y1="${a[1].toFixed(2)}" x2="${b[0].toFixed(2)}" y2="${b[1].toFixed(2)}" stroke="${strokeCol}" stroke-width="0.28" stroke-dasharray="${dash}" />\n`;
          } else {
            // Receiving outer cut edge
            svg += `    <line x1="${a[0].toFixed(2)}" y1="${a[1].toFixed(2)}" x2="${b[0].toFixed(2)}" y2="${b[1].toFixed(2)}" stroke="#0f172a" stroke-width="0.45" stroke-linecap="round" />\n`;
          }
        }
      }

      // 4. Seam Pair Numbers (inside glue tabs & just inside receiving edges)
      if (showNumbers) {
        // Compute polygon centroid of each face in page space for reliable inward direction
        const faceCenterMap = new Map();
        for (const sf of isl.svgFaces) {
          faceCenterMap.set(sf.faceId, mapPt(sf.centroid));
        }
        const badgePt = showBadges ? mapPt(isl.labelPos) : null;
        const anchorPts = isl.svgAnchors.map(a => mapPt(a.pt));

        const hitsObstacle = (px, py) => {
          if (badgePt && Math.abs(px - badgePt[0]) < 7.6 && Math.abs(py - badgePt[1]) < 4.0) {
            return true;
          }
          for (const ap of anchorPts) {
            if (Math.hypot(px - ap[0], py - ap[1]) < 4.0) return true;
          }
          return false;
        };

        for (const e of isl.svgEdges) {
          if (e.kind !== 'seam') continue;
          const a = mapPt(e.pA);
          const b = mapPt(e.pB);
          const edgeLen = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (edgeLen < 7) continue;

          const mx = (a[0] + b[0]) / 2;
          const my = (a[1] + b[1]) / 2;
          let angleDeg = Math.atan2(b[1] - a[1], b[0] - a[0]) * (180 / Math.PI);
          if (angleDeg > 90 || angleDeg < -90) angleDeg += 180;

          if (e.hasTab) {
            // Put number centered inside the glue tab polygon
            const tabObj = isl.svgTabs.find(t => t.edgeId === e.edgeId);
            if (tabObj) {
              const tPts = tabObj.poly.map(mapPt);
              const tx = (tPts[0][0] + tPts[1][0] + tPts[2][0] + tPts[3][0]) / 4;
              const ty = (tPts[0][1] + tPts[1][1] + tPts[2][1] + tPts[3][1]) / 4;
              const fSize = edgeLen < 16 ? 2.1 : 2.5;
              svg += `    <text x="${tx.toFixed(2)}" y="${ty.toFixed(2)}" font-family="'JetBrains Mono', monospace" font-size="${fSize}" font-weight="700" fill="#1e293b" stroke="#f1f5f9" stroke-width="0.55" stroke-linejoin="round" paint-order="stroke" text-anchor="middle" dominant-baseline="central" transform="rotate(${angleDeg.toFixed(1)} ${tx.toFixed(2)} ${ty.toFixed(2)})">${e.seamNo}</text>\n`;
            }
          } else {
            // Put matching number just inside the receiving triangle edge
            const fc = faceCenterMap.get(e.faceId);
            if (fc) {
              const vx = fc[0] - mx;
              const vy = fc[1] - my;
              const vd = Math.hypot(vx, vy) || 1;
              let offset = Math.min(2.8, vd * 0.36);
              let nx = mx + (vx / vd) * offset;
              let ny = my + (vy / vd) * offset;

              // Nudge away from part badge or strap punch hole if overlapping
              if (hitsObstacle(nx, ny)) {
                const ux = (b[0] - a[0]) / edgeLen;
                const uy = (b[1] - a[1]) / edgeLen;
                const shift = Math.min(edgeLen * 0.28, 7.5);
                const cands = [
                  [mx + (vx / vd) * Math.min(1.8, vd * 0.24), my + (vy / vd) * Math.min(1.8, vd * 0.24)],
                  [nx + ux * shift, ny + uy * shift],
                  [nx - ux * shift, ny - uy * shift]
                ];
                for (const c of cands) {
                  if (!hitsObstacle(c[0], c[1])) {
                    nx = c[0];
                    ny = c[1];
                    break;
                  }
                }
              }

              const fSize = edgeLen < 16 ? 2.0 : 2.4;
              // Choose readable ink contrast + subtle white halo for dark fills and fold lines
              const sf = isl.svgFaces.find(s => s.faceId === e.faceId);
              const bgHex = (fillColors && !mirror && sf) ? (themeColors[sf.colorKey] || '#ffffff') : '#ffffff';
              const isDark = isDarkHex(bgHex);
              const textFill = '#0f172a';
              const haloWidth = isDark ? '0.95' : '0.65';
              const haloOpacity = isDark ? '0.95' : '0.90';
              svg += `    <text x="${nx.toFixed(2)}" y="${ny.toFixed(2)}" font-family="'JetBrains Mono', monospace" font-size="${fSize}" font-weight="700" fill="${textFill}" stroke="#ffffff" stroke-width="${haloWidth}" stroke-opacity="${haloOpacity}" stroke-linejoin="round" paint-order="stroke" text-anchor="middle" dominant-baseline="central" transform="rotate(${angleDeg.toFixed(1)} ${nx.toFixed(2)} ${ny.toFixed(2)})">${e.seamNo}</text>\n`;
            }
          }
        }
      }

      // 5. Elastic Strap Punch Hole Markers (Ø4mm target circle + crosshair)
      for (const anc of isl.svgAnchors) {
        const pt = mapPt(anc.pt);
        svg += `    <g stroke="#dc2626" stroke-width="0.3" fill="none">\n`;
        svg += `      <circle cx="${pt[0].toFixed(2)}" cy="${pt[1].toFixed(2)}" r="2.2" fill="#ffffff" fill-opacity="0.8" />\n`;
        svg += `      <line x1="${(pt[0] - 3.2).toFixed(2)}" y1="${pt[1].toFixed(2)}" x2="${(pt[0] + 3.2).toFixed(2)}" y2="${pt[1].toFixed(2)}" />\n`;
        svg += `      <line x1="${pt[0].toFixed(2)}" y1="${(pt[1] - 3.2).toFixed(2)}" x2="${pt[0].toFixed(2)}" y2="${(pt[1] + 3.2).toFixed(2)}" />\n`;
        svg += `    </g>\n`;
      }

      // 6. Part Identity Badge (centered on largest triangle of the island)
      if (showBadges) {
        const lp = mapPt(isl.labelPos);
        svg += `    <g pointer-events="none">\n`;
        svg += `      <rect x="${(lp[0] - 6.8).toFixed(2)}" y="${(lp[1] - 3.1).toFixed(2)}" width="13.6" height="6.2" rx="1.4" fill="#ffffff" fill-opacity="0.88" stroke="${isl.groupColor}" stroke-width="0.3" />\n`;
        svg += `      <text x="${lp[0].toFixed(2)}" y="${(lp[1] - 0.7).toFixed(2)}" font-family="'JetBrains Mono', monospace" font-size="2.5" font-weight="700" fill="${isl.groupColor}" text-anchor="middle" dominant-baseline="central">${escapeXml(isl.code)}</text>\n`;
        svg += `      <text x="${lp[0].toFixed(2)}" y="${(lp[1] + 1.7).toFixed(2)}" font-family="'Noto Sans TC', sans-serif" font-size="1.75" font-weight="600" fill="#334155" text-anchor="middle" dominant-baseline="central">${escapeXml(isl.groupName)}</text>\n`;
        svg += `    </g>\n`;
      }

      svg += `  </g>\n`;
    }

    // Footer with 50mm 1:1 Scale Verification Ruler & Legend
    const fy = A4_H - 9.2;
    svg += `  <g font-family="'Noto Sans TC', sans-serif" fill="#334155">\n`;
    svg += `    <line x1="${PRINT_X0}" y1="${fy - 2.2}" x2="${A4_W - MARGIN_X}" y2="${fy - 2.2}" stroke="#cbd5e1" stroke-width="0.25" />\n`;

    // 50mm calibration ruler (left side of footer)
    const rx = PRINT_X0;
    const ry = fy + 0.5;
    svg += `    <text x="${rx}" y="${ry - 0.8}" font-size="2.1" font-weight="600">1:1 列印校準尺（印出後實測須為 50 mm = 5 cm，列印請選「實際大小 100%」）</text>\n`;
    for (let i = 0; i < 5; i++) {
      svg += `    <rect x="${rx + i * 10}" y="${ry + 0.4}" width="10" height="2.4" fill="${i % 2 === 0 ? '#1e293b' : '#ffffff'}" stroke="#1e293b" stroke-width="0.25" />\n`;
    }
    svg += `    <text x="${rx}" y="${ry + 5.2}" font-family="'JetBrains Mono', monospace" font-size="2.0">0</text>\n`;
    svg += `    <text x="${rx + 25}" y="${ry + 5.2}" font-family="'JetBrains Mono', monospace" font-size="2.0" text-anchor="middle">25</text>\n`;
    svg += `    <text x="${rx + 50}" y="${ry + 5.2}" font-family="'JetBrains Mono', monospace" font-size="2.0" text-anchor="middle">50 mm</text>\n`;

    // Line-style visual key (right side of footer)
    const lx = 102;
    svg += `    <line x1="${lx}" y1="${ry + 1.5}" x2="${lx + 9}" y2="${ry + 1.5}" stroke="#0f172a" stroke-width="0.5" />\n`;
    svg += `    <text x="${lx + 10.5}" y="${ry + 2.3}" font-size="2.2">裁切實線</text>\n`;

    svg += `    <line x1="${lx + 26}" y1="${ry + 1.5}" x2="${lx + 36}" y2="${ry + 1.5}" stroke="#1d4ed8" stroke-width="0.4" stroke-dasharray="3.2,1.4" />\n`;
    svg += `    <text x="${lx + 37.5}" y="${ry + 2.3}" font-size="2.2" fill="#1d4ed8">山線(往後折)</text>\n`;

    svg += `    <line x1="${lx + 58}" y1="${ry + 1.5}" x2="${lx + 68}" y2="${ry + 1.5}" stroke="#c2410c" stroke-width="0.4" stroke-dasharray="3.2,1.0,0.5,1.0" />\n`;
    svg += `    <text x="${lx + 69.5}" y="${ry + 2.3}" font-size="2.2" fill="#c2410c">谷線(往前折)</text>\n`;

    svg += `    <circle cx="${lx + 90.5}" cy="${ry + 1.5}" r="1.5" stroke="#dc2626" stroke-width="0.3" fill="none" />\n`;
    svg += `    <text x="${lx + 93}" y="${ry + 2.3}" font-size="2.2" fill="#dc2626">綁帶孔</text>\n`;

    svg += `  </g>\n`;
    svg += `</svg>`;
    return svg;
  }

  function isDarkHex(hex) {
    const h = (hex || '#ffffff').replace('#', '');
    if (h.length !== 6) return false;
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    return (0.299 * r + 0.587 * g + 0.114 * b) < 125;
  }

  function escapeXml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  return {
    A4_W,
    A4_H,
    unfoldMask,
    renderPageSVG
  };
}));
