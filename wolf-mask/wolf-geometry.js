/**
 * Low Poly Wolf Mask 3D Geometry Generator (Full-Face & Half-Face)
 * All base coordinates are in real-world millimeters (mm) at 100% scale
 * (fits junior high students to adults; scalable 85%–115%).
 *
 * Coordinate System:
 *   +X = Mask's right side (viewer's left when facing the mask)
 *   +Y = Up (forehead & upright ears)
 *   +Z = Forward (protruding snout)
 *   Origin (0, 0, 0) = Mid-point between eyes at cheek/temple reference depth
 */

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.WolfGeometry = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /**
   * Color themes for the low-poly faceted wolf masks.
   * Each region maps to a curated harmonious palette color.
   */
  const THEMES = {
    timber: {
      id: 'timber',
      name: '經典灰狼',
      subtitle: 'Timber Wolf',
      colors: {
        crown: '#5a646e',
        forehead: '#6e7a86',
        brow: '#444d56',
        snoutTop: '#808b96',
        snoutSide: '#c9cfd4',
        nose: '#1e242b',
        cheekUpper: '#98a3ad',
        cheekRuff: '#dde2e6',
        temple: '#4f5963',
        earOuter: '#49525c',
        earInner: '#d8c5b8',
        jawSide: '#b8c1c8',
        chin: '#e5e9ec',
        jawUnder: '#8c96a0'
      }
    },
    arctic: {
      id: 'arctic',
      name: '極地雪狼',
      subtitle: 'Arctic Wolf',
      colors: {
        crown: '#d7dfe6',
        forehead: '#e6ecf1',
        brow: '#bcc7d2',
        snoutTop: '#eef2f6',
        snoutSide: '#f8fafc',
        nose: '#252c34',
        cheekUpper: '#dce4eb',
        cheekRuff: '#ffffff',
        temple: '#c3ced8',
        earOuter: '#cad4de',
        earInner: '#ecdcd5',
        jawSide: '#e2e8ee',
        chin: '#f9fbfc',
        jawUnder: '#cfd8e1'
      }
    },
    obsidian: {
      id: 'obsidian',
      name: '暗影黑狼',
      subtitle: 'Shadow Wolf',
      colors: {
        crown: '#2a3038',
        forehead: '#38404a',
        brow: '#1f242b',
        snoutTop: '#434c58',
        snoutSide: '#5b6674',
        nose: '#121519',
        cheekUpper: '#3c4550',
        cheekRuff: '#6c7786',
        temple: '#232830',
        earOuter: '#20252c',
        earInner: '#8a6b5c',
        jawSide: '#4a5360',
        chin: '#667180',
        jawUnder: '#323942'
      }
    },
    copper: {
      id: 'copper',
      name: '赤狐赤狼',
      subtitle: 'Red Timber Wolf',
      colors: {
        crown: '#9e5034',
        forehead: '#b86240',
        brow: '#7d3d26',
        snoutTop: '#c46c46',
        snoutSide: '#f0e2d4',
        nose: '#241c1a',
        cheekUpper: '#d4825a',
        cheekRuff: '#f5ece3',
        temple: '#88432b',
        earOuter: '#6e3422',
        earInner: '#e8c4b0',
        jawSide: '#dec8b6',
        chin: '#f7f0e9',
        jawUnder: '#b58d76'
      }
    },
    blank: {
      id: 'blank',
      name: '純白著色版',
      subtitle: 'Blank DIY White',
      colors: {
        crown: '#ffffff',
        forehead: '#ffffff',
        brow: '#ffffff',
        snoutTop: '#ffffff',
        snoutSide: '#ffffff',
        nose: '#f0f0f0',
        cheekUpper: '#ffffff',
        cheekRuff: '#ffffff',
        temple: '#ffffff',
        earOuter: '#ffffff',
        earInner: '#f7f7f7',
        jawSide: '#ffffff',
        chin: '#ffffff',
        jawUnder: '#ffffff'
      }
    }
  };

  /**
   * Semantic assembly groups for papercraft unfolding & step-by-step guidance.
   */
  const GROUP_META = {
    snout:     { id: 'snout',     name: '鼻吻部',   order: 1, badge: 'A', color: '#0369a1' },
    brow:      { id: 'brow',      name: '額頭眉骨', order: 2, badge: 'B', color: '#2f6f4e' },
    ear_R:     { id: 'ear_R',     name: '右耳',     order: 3, badge: 'C', color: '#b45309' },
    ear_L:     { id: 'ear_L',     name: '左耳',     order: 4, badge: 'D', color: '#b45309' },
    cheek_R:   { id: 'cheek_R',   name: '右臉頰',   order: 5, badge: 'E', color: '#6d28d9' },
    cheek_L:   { id: 'cheek_L',   name: '左臉頰',   order: 6, badge: 'F', color: '#6d28d9' },
    jaw_front: { id: 'jaw_front', name: '下巴下顎', order: 7, badge: 'G', color: '#be123c' },
    jaw_R:     { id: 'jaw_R',     name: '右下顎毛', order: 8, badge: 'H', color: '#0f766e' },
    jaw_L:     { id: 'jaw_L',     name: '左下顎毛', order: 9, badge: 'I', color: '#0f766e' }
  };

  // Vector helpers
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function scale3(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
  function cross(a, b) {
    return [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0]
    ];
  }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function len(a) { return Math.hypot(a[0], a[1], a[2]); }
  function norm(a) {
    const l = len(a);
    return l > 1e-9 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 0, 1];
  }

  /**
   * Build the symmetric 3D wolf mask mesh.
   * @param {'full'|'half'} variant - Full-face or Half-face wolf mask
   * @param {number} scaleFactor - Uniform scale multiplier (default 1.0, range 0.85..1.15)
   */
  function buildWolfMesh(variant = 'full', scaleFactor = 1.0) {
    const isFull = variant === 'full';

    // Centerline vertices (x = 0)
    const centerVerts = {
      C_CROWN_BACK: [0, 88, -56],
      C_CROWN_TOP:  [0, 96, -10],
      C_BROW:       [0, 46, 36],
      C_BRIDGE_UP:  [0, 14, 48],
      C_BRIDGE_MID: [0, -6, 94],
      C_BRIDGE_TIP: [0, -20, 136],
      C_NOSE_TIP:   [0, -32, 146],
      C_NOSE_BOT:   [0, -44, 132],
      C_UPPER_LIP:  [0, -49, 110]
    };

    if (isFull) {
      centerVerts.C_LOWER_LIP  = [0, -52, 102];
      centerVerts.C_CHIN_FRONT = [0, -76, 98];
      centerVerts.C_CHIN_BOT   = [0, -94, 68];
      centerVerts.C_THROAT     = [0, -92, 34];
    }

    // Right-half vertices (x > 0); left half is generated by mirroring x -> -x
    const rightVerts = {
      // Slanted angular wolf eye opening (5-vertex pentagon cutout)
      E_IN:         [17, -3, 44],
      E_TOP_IN:     [26, 14, 39],
      E_TOP_OUT:    [55, 20, 21],
      E_OUT:        [62, 2, 15],
      E_BOT:        [37, -12, 35],

      // Sculpted brow & swept-back predatory forehead
      BROW_MID:     [36, 42, 34],
      BROW_OUT:     [68, 36, 10],
      FORE_IN:      [30, 78, 4],
      FORE_OUT:     [70, 70, -14],
      CROWN_SIDE:   [46, 84, -44],
      TEMPLE_BACK:  [84, 32, -36],

      // Tall alert forward-angled pointed wolf ear (with recessed inner-ear valley & 3D rear spine)
      EAR_BACK_OUT: [74, 66, -38],
      EAR_IN_MID:   [42, 126, 10],
      EAR_OUT_MID:  [82, 114, -10],
      EAR_BACK_MID: [66, 118, -28],
      EAR_INNER:    [54, 100, -10],
      EAR_TIP:      [66, 170, 0],

      // Long faceted wolf snout & upper lip
      MUZ_UP:       [22, -13, 82],
      MUZ_TIP:      [14, -26, 130],
      NOSE_SIDE:    [13, -37, 135],
      LIP_FRONT:    [17, -48, 106],
      LIP_MID:      [34, -43, 68],
      LIP_BACK:     [54, -36, 30],

      // Sweeping geometric cheek ruffs / temple rim
      CHEEK_TOP:    [86, 4, -8],
      CHEEK_FLARE:  [110, -22, -16],
      CHEEK_LOW:    [75, -42, 6],
      TEMPLE_LOW:   [86, -12, -36]
    };

    if (isFull) {
      rightVerts.JOWL_BACK   = [82, -52, -26];
      rightVerts.JOWL_FUR    = [96, -66, -4];
      rightVerts.JAW_CORNER  = [56, -72, 22];
      rightVerts.JAW_LIP_MID = [30, -47, 64];
      rightVerts.JAW_LIP_FR  = [15, -52, 97];
      rightVerts.CHIN_SIDE   = [22, -78, 84];
      rightVerts.JAW_UNDER   = [38, -88, 46];
    }

    // Build vertex array and name -> index lookup
    const vertices = [];
    const vIdx = {};
    const vNames = [];

    function addV(name, coords) {
      vIdx[name] = vertices.length;
      vNames.push(name);
      vertices.push([
        coords[0] * scaleFactor,
        coords[1] * scaleFactor,
        coords[2] * scaleFactor
      ]);
    }

    for (const [k, pos] of Object.entries(centerVerts)) {
      addV(k, pos);
    }
    for (const [k, pos] of Object.entries(rightVerts)) {
      addV(k + '_R', pos);
    }
    for (const [k, pos] of Object.entries(rightVerts)) {
      addV(k + '_L', [-pos[0], pos[1], pos[2]]);
    }

    /**
     * Right-side half-mesh triangles.
     * Every triangle is ordered CCW when viewed from OUTSIDE the mask!
     * Format: [v0, v1, v2, regionColorKey, groupBase]
     * Where groupBase ending in '_S' is replaced by '_R' / '_L' upon mirroring.
     */
    const rightHalfTris = [
      // === 1. Forehead, Crown & Fierce Brow Ridge (brow) ===
      ['C_CROWN_BACK', 'C_CROWN_TOP',  'CROWN_SIDE',  'crown',    'brow'],
      ['C_CROWN_TOP',  'FORE_IN',      'CROWN_SIDE',  'crown',    'brow'],
      ['C_CROWN_TOP',  'C_BROW',       'FORE_IN',     'forehead', 'brow'],
      ['C_BROW',       'BROW_MID',     'FORE_IN',     'forehead', 'brow'],
      ['C_BROW',       'C_BRIDGE_UP',  'E_TOP_IN',    'brow',     'brow'],
      ['C_BROW',       'E_TOP_IN',     'BROW_MID',    'brow',     'brow'],
      ['BROW_MID',     'E_TOP_IN',     'E_TOP_OUT',   'brow',     'brow'],
      ['BROW_MID',     'E_TOP_OUT',    'BROW_OUT',    'brow',     'brow'],
      ['FORE_IN',      'BROW_MID',     'BROW_OUT',    'forehead', 'brow'],
      ['FORE_IN',      'BROW_OUT',     'FORE_OUT',    'crown',    'brow'],

      // === 2. Long Wolf Snout & Nose Pad (snout) ===
      ['C_BRIDGE_UP',  'E_IN',         'E_TOP_IN',    'brow',     'snout'],
      ['C_BRIDGE_UP',  'C_BRIDGE_MID', 'E_IN',        'snoutTop', 'snout'],
      ['C_BRIDGE_MID', 'MUZ_UP',       'E_IN',        'snoutTop', 'snout'],
      ['C_BRIDGE_MID', 'C_BRIDGE_TIP', 'MUZ_UP',      'snoutTop', 'snout'],
      ['C_BRIDGE_TIP', 'MUZ_TIP',      'MUZ_UP',      'snoutTop', 'snout'],
      // Sculpted black wolf nose pad
      ['C_BRIDGE_TIP', 'C_NOSE_TIP',   'MUZ_TIP',     'nose',     'snout'],
      ['C_NOSE_TIP',   'NOSE_SIDE',    'MUZ_TIP',     'nose',     'snout'],
      ['C_NOSE_TIP',   'C_NOSE_BOT',   'NOSE_SIDE',   'nose',     'snout'],
      // Under-nose & upper lip
      ['C_NOSE_BOT',   'C_UPPER_LIP',  'LIP_FRONT',   'snoutSide','snout'],
      ['C_NOSE_BOT',   'LIP_FRONT',    'NOSE_SIDE',   'snoutSide','snout'],
      ['NOSE_SIDE',    'LIP_FRONT',    'MUZ_TIP',     'snoutSide','snout'],
      // Side muzzle wall
      ['MUZ_TIP',      'LIP_FRONT',    'LIP_MID',     'snoutSide','snout'],
      ['MUZ_TIP',      'LIP_MID',      'MUZ_UP',      'snoutSide','snout'],
      ['MUZ_UP',       'LIP_MID',      'E_BOT',       'snoutSide','snout'],
      ['MUZ_UP',       'E_BOT',        'E_IN',        'snoutSide','snout'],

      // === 3. Tall Pointed Wolf Ear (ear_S) ===
      // Inner recessed ear pocket (light inner-ear tint)
      ['FORE_IN',      'EAR_INNER',    'EAR_IN_MID',  'earInner', 'ear_S'],
      ['FORE_IN',      'FORE_OUT',     'EAR_INNER',   'earInner', 'ear_S'],
      ['FORE_OUT',     'EAR_OUT_MID',  'EAR_INNER',   'earInner', 'ear_S'],
      ['EAR_IN_MID',   'EAR_INNER',    'EAR_TIP',     'earInner', 'ear_S'],
      ['EAR_INNER',    'EAR_OUT_MID',  'EAR_TIP',     'earInner', 'ear_S'],
      // Outer & rear ear shell (dark outer fur)
      ['FORE_OUT',     'EAR_BACK_OUT', 'EAR_OUT_MID', 'earOuter', 'ear_S'],
      ['EAR_BACK_OUT', 'EAR_BACK_MID', 'EAR_OUT_MID', 'earOuter', 'ear_S'],
      ['EAR_OUT_MID',  'EAR_BACK_MID', 'EAR_TIP',     'earOuter', 'ear_S'],
      ['EAR_BACK_OUT', 'CROWN_SIDE',   'EAR_BACK_MID','earOuter', 'ear_S'],
      ['CROWN_SIDE',   'EAR_IN_MID',   'EAR_BACK_MID','earOuter', 'ear_S'],
      ['CROWN_SIDE',   'FORE_IN',      'EAR_IN_MID',  'earOuter', 'ear_S'],
      ['EAR_IN_MID',   'EAR_TIP',      'EAR_BACK_MID','earOuter', 'ear_S'],

      // === 4. Temple & Sweeping Cheek Ruff (cheek_S) ===
      ['FORE_OUT',     'BROW_OUT',     'TEMPLE_BACK', 'temple',     'cheek_S'],
      ['FORE_OUT',     'TEMPLE_BACK',  'EAR_BACK_OUT','temple',     'cheek_S'],
      ['BROW_OUT',     'E_TOP_OUT',    'E_OUT',       'cheekUpper', 'cheek_S'],
      ['BROW_OUT',     'E_OUT',        'CHEEK_TOP',   'cheekUpper', 'cheek_S'],
      ['BROW_OUT',     'CHEEK_TOP',    'TEMPLE_BACK', 'temple',     'cheek_S'],
      ['TEMPLE_BACK',  'CHEEK_TOP',    'TEMPLE_LOW',  'temple',     'cheek_S'],
      ['CHEEK_TOP',    'E_OUT',        'E_BOT',       'cheekUpper', 'cheek_S'],
      ['CHEEK_TOP',    'E_BOT',        'LIP_BACK',    'cheekUpper', 'cheek_S'],
      ['E_BOT',        'LIP_MID',      'LIP_BACK',    'snoutSide',  'cheek_S'],
      ['CHEEK_TOP',    'LIP_BACK',     'CHEEK_LOW',   'cheekRuff',  'cheek_S'],
      ['CHEEK_TOP',    'CHEEK_LOW',    'CHEEK_FLARE', 'cheekRuff',  'cheek_S'],
      ['CHEEK_TOP',    'CHEEK_FLARE',  'TEMPLE_LOW',  'cheekRuff',  'cheek_S']
    ];

    if (isFull) {
      // === 5. Full-Face Lower Cheek Tufts & Sculpted Jaw (jaw_S & jaw_front) ===
      rightHalfTris.push(
        // Lower cheek mane tufts (connects solidly to CHEEK_LOW, CHEEK_FLARE, TEMPLE_LOW, LIP_BACK)
        ['TEMPLE_LOW',  'CHEEK_FLARE',  'JOWL_BACK',   'temple',   'jaw_S'],
        ['CHEEK_FLARE', 'CHEEK_LOW',    'JOWL_FUR',    'cheekRuff','jaw_S'],
        ['CHEEK_FLARE', 'JOWL_FUR',     'JOWL_BACK',   'cheekRuff','jaw_S'],
        ['CHEEK_LOW',   'LIP_BACK',     'JAW_CORNER',  'jawSide',  'jaw_S'],
        ['CHEEK_LOW',   'JAW_CORNER',   'JOWL_FUR',    'cheekRuff','jaw_S'],
        ['JOWL_FUR',    'JAW_CORNER',   'JOWL_BACK',   'jawSide',  'jaw_S'],

        // Sculpted lower jaw & chin (with sleek breathing mouth slit between upper & lower lip)
        ['LIP_BACK',    'JAW_LIP_MID',  'JAW_CORNER',  'jawSide',  'jaw_front'],
        ['JAW_LIP_MID', 'JAW_LIP_FR',   'CHIN_SIDE',   'chin',     'jaw_front'],
        ['JAW_LIP_MID', 'CHIN_SIDE',    'JAW_CORNER',  'jawSide',  'jaw_front'],
        ['JAW_LIP_FR',  'C_LOWER_LIP',  'C_CHIN_FRONT','chin',     'jaw_front'],
        ['JAW_LIP_FR',  'C_CHIN_FRONT', 'CHIN_SIDE',   'chin',     'jaw_front'],
        ['C_CHIN_FRONT','C_CHIN_BOT',   'CHIN_SIDE',   'jawUnder', 'jaw_front'],
        ['CHIN_SIDE',   'C_CHIN_BOT',   'JAW_UNDER',   'jawUnder', 'jaw_front'],
        ['CHIN_SIDE',   'JAW_UNDER',    'JAW_CORNER',  'jawUnder', 'jaw_front'],
        ['C_CHIN_BOT',  'C_THROAT',     'JAW_UNDER',   'jawUnder', 'jaw_front']
      );
    }

    function resolveName(base, side) {
      if (base.startsWith('C_')) return base;
      return base + '_' + side;
    }

    function resolveGroup(groupBase, side) {
      if (groupBase.endsWith('_S')) {
        return groupBase.slice(0, -2) + '_' + side;
      }
      return groupBase;
    }

    const faces = [];
    // Add right-half faces
    for (const [a, b, c, colorKey, groupBase] of rightHalfTris) {
      faces.push({
        id: faces.length,
        verts: [
          vIdx[resolveName(a, 'R')],
          vIdx[resolveName(b, 'R')],
          vIdx[resolveName(c, 'R')]
        ],
        colorKey,
        group: resolveGroup(groupBase, 'R'),
        side: 'R'
      });
    }
    // Add left-half faces (mirrored X, reversed winding to preserve outward CCW normals!)
    for (const [a, b, c, colorKey, groupBase] of rightHalfTris) {
      faces.push({
        id: faces.length,
        verts: [
          vIdx[resolveName(a, 'L')],
          vIdx[resolveName(c, 'L')],
          vIdx[resolveName(b, 'L')]
        ],
        colorKey,
        group: resolveGroup(groupBase, 'L'),
        side: 'L'
      });
    }

    // Verify & enforce consistent outward orientation using topological BFS from a known outward anchor
    // Known anchor: triangle 0 ['C_CROWN_BACK', 'C_CROWN_TOP', 'CROWN_SIDE_R'] should point UP (+Y)
    enforceConsistentOrientation(vertices, faces);

    // Compute per-face normals, centroids, areas
    for (const f of faces) {
      const p0 = vertices[f.verts[0]];
      const p1 = vertices[f.verts[1]];
      const p2 = vertices[f.verts[2]];
      const cr = cross(sub(p1, p0), sub(p2, p0));
      const area = 0.5 * len(cr);
      f.normal = norm(cr);
      f.area = area;
      f.centroid = [
        (p0[0] + p1[0] + p2[0]) / 3,
        (p0[1] + p1[1] + p2[1]) / 3,
        (p0[2] + p1[2] + p2[2]) / 3
      ];
    }

    // Build edge adjacency map and compute exact dihedral fold angles
    const edgeMap = new Map();
    const edges = [];

    for (const f of faces) {
      for (let i = 0; i < 3; i++) {
        const u = f.verts[i];
        const v = f.verts[(i + 1) % 3];
        const key = u < v ? `${u}_${v}` : `${v}_${u}`;
        let e = edgeMap.get(key);
        if (!e) {
          e = {
            id: edges.length,
            key,
            u: Math.min(u, v),
            v: Math.max(u, v),
            length: len(sub(vertices[v], vertices[u])),
            faces: []
          };
          edgeMap.set(key, e);
          edges.push(e);
        }
        e.faces.push({ faceId: f.id, edgeIdx: i, dir: [u, v] });
      }
    }

    // Classify every edge: boundary / flat / mountain / valley
    for (const e of edges) {
      if (e.faces.length === 1) {
        e.kind = 'boundary';
        e.dihedralDeg = 0;
        e.foldType = 'cut';
      } else if (e.faces.length === 2) {
        e.kind = 'internal';
        const fA = faces[e.faces[0].faceId];
        const fB = faces[e.faces[1].faceId];
        const cosA = Math.max(-1, Math.min(1, dot(fA.normal, fB.normal)));
        const angleDeg = Math.acos(cosA) * (180 / Math.PI);
        e.dihedralDeg = angleDeg;

        // Find third vertex wB of fB not on edge (u, v)
        const [eu, ev] = e.faces[0].dir;
        const wBIdx = fB.verts.find(idx => idx !== eu && idx !== ev);
        const signed = dot(fA.normal, sub(vertices[wBIdx], vertices[eu]));

        if (angleDeg < 1.5) {
          e.foldType = 'flat';
        } else if (signed < 0) {
          // wB lies behind fA's outward plane => convex ridge => Mountain fold
          e.foldType = 'mountain';
        } else {
          // wB lies in front of fA's outward plane => concave crease => Valley fold
          e.foldType = 'valley';
        }
      } else {
        e.kind = 'non-manifold';
        e.dihedralDeg = 0;
        e.foldType = 'error';
      }
    }

    // Identify elastic strap anchor points (for both 3D preview & papercraft punch marks)
    const strapAnchors = [];
    const anchorFaces = isFull
      ? [
          { side: 'R', v1: 'TEMPLE_BACK_R', v2: 'TEMPLE_LOW_R', label: '上鬆緊帶孔(右)' },
          { side: 'L', v1: 'TEMPLE_BACK_L', v2: 'TEMPLE_LOW_L', label: '上鬆緊帶孔(左)' },
          { side: 'R', v1: 'TEMPLE_LOW_R',  v2: 'JOWL_BACK_R',  label: '下鬆緊帶孔(右)' },
          { side: 'L', v1: 'TEMPLE_LOW_L',  v2: 'JOWL_BACK_L',  label: '下鬆緊帶孔(左)' }
        ]
      : [
          { side: 'R', v1: 'TEMPLE_BACK_R', v2: 'TEMPLE_LOW_R', label: '鬆緊帶孔(右)' },
          { side: 'L', v1: 'TEMPLE_BACK_L', v2: 'TEMPLE_LOW_L', label: '鬆緊帶孔(左)' }
        ];

    for (const a of anchorFaces) {
      const i1 = vIdx[a.v1];
      const i2 = vIdx[a.v2];
      // Find the unique boundary face containing (i1, i2)
      const face = faces.find(f => f.verts.includes(i1) && f.verts.includes(i2));
      if (face) {
        const i3 = face.verts.find(idx => idx !== i1 && idx !== i2);
        const p1 = vertices[i1];
        const p2 = vertices[i2];
        const p3 = vertices[i3];
        // Place punch hole 10mm inward from midpoint of the rear temple boundary edge
        const mid = scale3(add(p1, p2), 0.5);
        const inward = norm(sub(p3, mid));
        const offsetMm = Math.min(11 * scaleFactor, len(sub(p3, mid)) * 0.35);
        const pos = add(mid, scale3(inward, offsetMm));
        // Also compute barycentric coordinates inside `face` so unfolder maps it cleanly to 2D!
        const bary = computeBarycentric(pos, vertices[face.verts[0]], vertices[face.verts[1]], vertices[face.verts[2]]);
        strapAnchors.push({
          faceId: face.id,
          side: a.side,
          label: a.label,
          pos,
          bary
        });
      }
    }

    // Bounding box & wearable dimension stats
    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;
    let minZ = Infinity, maxZ = -Infinity;
    for (const v of vertices) {
      if (v[0] < minX) minX = v[0];
      if (v[0] > maxX) maxX = v[0];
      if (v[1] < minY) minY = v[1];
      if (v[1] > maxY) maxY = v[1];
      if (v[2] < minZ) minZ = v[2];
      if (v[2] > maxZ) maxZ = v[2];
    }

    const innerTempleWidth = Math.abs(vertices[vIdx['TEMPLE_BACK_R']][0] - vertices[vIdx['TEMPLE_BACK_L']][0]);
    const eyeCenterDist = Math.abs(
      (vertices[vIdx['E_IN_R']][0] + vertices[vIdx['E_OUT_R']][0]) / 2 -
      (vertices[vIdx['E_IN_L']][0] + vertices[vIdx['E_OUT_L']][0]) / 2
    );

    const bounds = {
      minX, maxX, minY, maxY, minZ, maxZ,
      width: maxX - minX,
      height: maxY - minY,
      depth: maxZ - minZ,
      center: [(minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2],
      innerTempleWidth,
      eyeCenterDist
    };

    return {
      variant,
      name: isFull ? '全臉狼頭面具' : '半臉狼頭面具',
      enName: isFull ? 'Full-Face Wolf Mask' : 'Half-Face Wolf Mask',
      scaleFactor,
      vertices,
      vNames,
      vIdx,
      faces,
      edges,
      edgeMap,
      strapAnchors,
      bounds,
      groups: GROUP_META
    };
  }

  /**
   * Ensure all connected faces have consistent outward orientation.
   * Uses BFS across shared edges so every internal edge is traversed in
   * opposite directions by its two adjacent faces.
   */
  function enforceConsistentOrientation(vertices, faces) {
    // Check anchor face 0 ('C_CROWN_BACK', 'C_CROWN_TOP', 'CROWN_SIDE_R') normal points upward (+Y)
    const f0 = faces[0];
    const n0 = cross(
      sub(vertices[f0.verts[1]], vertices[f0.verts[0]]),
      sub(vertices[f0.verts[2]], vertices[f0.verts[0]])
    );
    if (n0[1] < 0) {
      // Flip anchor face so normal points upward/outward
      const tmp = f0.verts[1];
      f0.verts[1] = f0.verts[2];
      f0.verts[2] = tmp;
    }

    // Build undirected edge -> list of faceIds
    const adj = new Map();
    for (const f of faces) {
      for (let i = 0; i < 3; i++) {
        const u = f.verts[i];
        const v = f.verts[(i + 1) % 3];
        const k = u < v ? `${u}_${v}` : `${v}_${u}`;
        if (!adj.has(k)) adj.set(k, []);
        adj.get(k).push(f.id);
      }
    }

    const visited = new Set([0]);
    const queue = [0];

    while (queue.length > 0) {
      const curId = queue.shift();
      const cur = faces[curId];
      for (let i = 0; i < 3; i++) {
        const u = cur.verts[i];
        const v = cur.verts[(i + 1) % 3];
        const k = u < v ? `${u}_${v}` : `${v}_${u}`;
        const neighbors = adj.get(k) || [];
        for (const nbId of neighbors) {
          if (visited.has(nbId)) continue;
          const nb = faces[nbId];
          // In consistent orientation, nb must traverse (v -> u), NOT (u -> v)
          let sameDir = false;
          for (let j = 0; j < 3; j++) {
            if (nb.verts[j] === u && nb.verts[(j + 1) % 3] === v) {
              sameDir = true;
              break;
            }
          }
          if (sameDir) {
            const tmp = nb.verts[1];
            nb.verts[1] = nb.verts[2];
            nb.verts[2] = tmp;
          }
          visited.add(nbId);
          queue.push(nbId);
        }
      }
    }
  }

  function computeBarycentric(p, a, b, c) {
    const v0 = sub(b, a);
    const v1 = sub(c, a);
    const v2 = sub(p, a);
    const d00 = dot(v0, v0);
    const d01 = dot(v0, v1);
    const d11 = dot(v1, v1);
    const d20 = dot(v2, v0);
    const d21 = dot(v2, v1);
    const denom = d00 * d11 - d01 * d01;
    if (Math.abs(denom) < 1e-9) return [1 / 3, 1 / 3, 1 / 3];
    const v = (d11 * d20 - d01 * d21) / denom;
    const w = (d00 * d21 - d01 * d20) / denom;
    const u = 1 - v - w;
    return [u, v, w];
  }

  return {
    THEMES,
    GROUP_META,
    buildWolfMesh
  };
}));
