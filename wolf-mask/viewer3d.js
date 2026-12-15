/**
 * Zero-Dependency High-DPI Interactive 3D Canvas Viewer for Low Poly Wolf Masks
 * Features:
 *  - Smooth drag orbit, touch rotate, wheel zoom & animated camera presets
 *  - Flat low-poly faceted shading with key + rim + warm fill lighting
 *  - Exploded papercraft island animation (0..1) along each island's outward vector
 *  - Mountain/Valley fold line overlay & elastic strap anchor indicators
 *  - Interactive 2D hit-testing to hover/select papercraft islands directly on the 3D wolf
 */

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.WolfViewer3D = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function hexToRgb(hex) {
    const h = (hex || '#94a3b8').replace('#', '');
    if (h.length !== 6) return [148, 163, 184];
    return [
      parseInt(h.slice(0, 2), 16),
      parseInt(h.slice(2, 4), 16),
      parseInt(h.slice(4, 6), 16)
    ];
  }

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

  function pointInTriangle(px, py, a, b, c) {
    const v0x = c[0] - a[0], v0y = c[1] - a[1];
    const v1x = b[0] - a[0], v1y = b[1] - a[1];
    const v2x = px - a[0],   v2y = py - a[1];
    const d00 = v0x * v0x + v0y * v0y;
    const d01 = v0x * v1x + v0y * v1y;
    const d11 = v1x * v1x + v1y * v1y;
    const d20 = v2x * v0x + v2y * v0y;
    const d21 = v2x * v1x + v2y * v1y;
    const denom = d00 * d11 - d01 * d01;
    if (Math.abs(denom) < 1e-6) return false;
    const v = (d11 * d20 - d01 * d21) / denom;
    const w = (d00 * d21 - d01 * d20) / denom;
    return v >= 0 && w >= 0 && (v + w) <= 1;
  }

  class WolfViewer3D {
    constructor(canvas, callbacks = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.callbacks = callbacks;

      this.mesh = null;
      this.unfold = null;
      this.themeColors = {};
      this.islandOffsets = [];

      // Camera state
      this.yaw = 0.48;
      this.pitch = -0.12;
      this.targetYaw = 0.48;
      this.targetPitch = -0.12;
      this.zoom = 1.0;
      this.targetZoom = 1.0;
      this.autoRotate = false;

      // Display options
      this.explode = 0.0;
      this.showFolds = true;
      this.showStraps = true;
      this.colorByPart = false;
      this.highlightIslandIdx = -1;
      this.hoverIslandIdx = -1;

      // Hit-test cache (front-to-back sorted projected triangles)
      this.projectedTris = [];

      // Pointer drag state
      this.dragging = false;
      this.dragMoved = false;
      this.lastX = 0;
      this.lastY = 0;
      this.lastPinchDist = 0;

      this._bindEvents();
      this._rafId = null;
      this._lastTime = performance.now();
      this._loop = this._loop.bind(this);
      this._rafId = requestAnimationFrame(this._loop);
    }

    setData(mesh, unfold, themeColors) {
      this.mesh = mesh;
      this.unfold = unfold;
      this.themeColors = themeColors || {};
      this._computeIslandExplodeVectors();
    }

    setThemeColors(themeColors) {
      this.themeColors = themeColors || {};
    }

    setOptions(opts) {
      if (opts.explode != null) this.explode = opts.explode;
      if (opts.showFolds != null) this.showFolds = opts.showFolds;
      if (opts.showStraps != null) this.showStraps = opts.showStraps;
      if (opts.colorByPart != null) this.colorByPart = opts.colorByPart;
      if (opts.autoRotate != null) this.autoRotate = opts.autoRotate;
      if (opts.highlightIslandIdx !== undefined) this.highlightIslandIdx = opts.highlightIslandIdx;
    }

    setViewPreset(preset) {
      this.autoRotate = false;
      if (preset === 'front') {
        this.targetYaw = 0.0;
        this.targetPitch = -0.04;
      } else if (preset === 'threequarter') {
        this.targetYaw = 0.52;
        this.targetPitch = -0.12;
      } else if (preset === 'side') {
        this.targetYaw = 1.48;
        this.targetPitch = -0.04;
      } else if (preset === 'top') {
        this.targetYaw = -0.25;
        this.targetPitch = 0.68;
      } else if (preset === 'inside') {
        this.targetYaw = Math.PI - 0.35;
        this.targetPitch = 0.08;
      }
    }

    _computeIslandExplodeVectors() {
      this.islandOffsets = [];
      if (!this.mesh || !this.unfold) return;
      const center = this.mesh.bounds.center;

      for (const isl of this.unfold.islands) {
        let sx = 0, sy = 0, sz = 0, nx = 0, ny = 0, nz = 0, cnt = 0;
        for (const fid of isl.faces.keys()) {
          const f = this.mesh.faces[fid];
          sx += f.centroid[0];
          sy += f.centroid[1];
          sz += f.centroid[2];
          nx += f.normal[0];
          ny += f.normal[1];
          nz += f.normal[2];
          cnt++;
        }
        if (cnt === 0) {
          this.islandOffsets.push([0, 0, 0]);
          continue;
        }
        const cx = sx / cnt - center[0];
        const cy = sy / cnt - center[1];
        const cz = sz / cnt - center[2];
        // Blend radial direction from mask center with average island normal
        let vx = cx * 0.65 + (nx / cnt) * 45;
        let vy = cy * 0.65 + (ny / cnt) * 45;
        let vz = cz * 0.65 + (nz / cnt) * 45;
        const l = Math.hypot(vx, vy, vz) || 1;
        this.islandOffsets.push([vx / l, vy / l, vz / l]);
      }
    }

    _bindEvents() {
      const c = this.canvas;

      c.addEventListener('mousedown', (e) => {
        this.dragging = true;
        this.dragMoved = false;
        this.autoRotate = false;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
        if (this.callbacks.onInteract) this.callbacks.onInteract();
      });

      window.addEventListener('mousemove', (e) => {
        if (this.dragging) {
          const dx = e.clientX - this.lastX;
          const dy = e.clientY - this.lastY;
          if (Math.hypot(dx, dy) > 3) this.dragMoved = true;
          this.targetYaw += dx * 0.01;
          this.targetPitch = clamp(this.targetPitch + dy * 0.01, -1.25, 1.25);
          this.lastX = e.clientX;
          this.lastY = e.clientY;
        } else if (e.target === c) {
          const rect = c.getBoundingClientRect();
          const hit = this._pickIsland(e.clientX - rect.left, e.clientY - rect.top);
          if (hit !== this.hoverIslandIdx) {
            this.hoverIslandIdx = hit;
            c.style.cursor = hit >= 0 ? 'pointer' : 'grab';
            if (this.callbacks.onHoverIsland) this.callbacks.onHoverIsland(hit);
          }
        }
      });

      window.addEventListener('mouseup', (e) => {
        if (this.dragging && !this.dragMoved && e.target === c) {
          const rect = c.getBoundingClientRect();
          const hit = this._pickIsland(e.clientX - rect.left, e.clientY - rect.top);
          if (this.callbacks.onSelectIsland) this.callbacks.onSelectIsland(hit);
        }
        this.dragging = false;
      });

      c.addEventListener('mouseleave', () => {
        if (this.hoverIslandIdx !== -1) {
          this.hoverIslandIdx = -1;
          if (this.callbacks.onHoverIsland) this.callbacks.onHoverIsland(-1);
        }
      });

      c.addEventListener('wheel', (e) => {
        e.preventDefault();
        const factor = e.deltaY > 0 ? 0.92 : 1.08;
        this.targetZoom = clamp(this.targetZoom * factor, 0.62, 1.85);
      }, { passive: false });

      c.addEventListener('touchstart', (e) => {
        if (e.touches.length === 1) {
          this.dragging = true;
          this.dragMoved = false;
          this.autoRotate = false;
          this.lastX = e.touches[0].clientX;
          this.lastY = e.touches[0].clientY;
        } else if (e.touches.length === 2) {
          this.dragging = false;
          this.lastPinchDist = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
          );
        }
      }, { passive: true });

      c.addEventListener('touchmove', (e) => {
        if (e.touches.length === 1 && this.dragging) {
          e.preventDefault();
          const dx = e.touches[0].clientX - this.lastX;
          const dy = e.touches[0].clientY - this.lastY;
          if (Math.hypot(dx, dy) > 3) this.dragMoved = true;
          this.targetYaw += dx * 0.011;
          this.targetPitch = clamp(this.targetPitch + dy * 0.011, -1.25, 1.25);
          this.lastX = e.touches[0].clientX;
          this.lastY = e.touches[0].clientY;
        } else if (e.touches.length === 2) {
          e.preventDefault();
          const d = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
          );
          if (this.lastPinchDist > 0) {
            this.targetZoom = clamp(this.targetZoom * (d / this.lastPinchDist), 0.62, 1.85);
          }
          this.lastPinchDist = d;
        }
      }, { passive: false });

      c.addEventListener('touchend', () => {
        this.dragging = false;
        this.lastPinchDist = 0;
      });
    }

    _pickIsland(cssX, cssY) {
      // projectedTris is sorted back-to-front; check front-to-back
      for (let i = this.projectedTris.length - 1; i >= 0; i--) {
        const t = this.projectedTris[i];
        if (pointInTriangle(cssX, cssY, t.p0, t.p1, t.p2)) {
          return t.islandIdx;
        }
      }
      return -1;
    }

    _loop(now) {
      const dt = Math.min(0.05, (now - this._lastTime) / 1000);
      this._lastTime = now;

      if (this.autoRotate && !this.dragging) {
        this.targetYaw += dt * 0.48;
      }

      // Smooth damping
      const lerp = 1 - Math.pow(0.001, dt);
      this.yaw += (this.targetYaw - this.yaw) * lerp;
      this.pitch += (this.targetPitch - this.pitch) * lerp;
      this.zoom += (this.targetZoom - this.zoom) * lerp;

      this.render();
      this._rafId = requestAnimationFrame(this._loop);
    }

    render() {
      const c = this.canvas;
      const ctx = this.ctx;
      const rect = c.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = Math.round(rect.width * dpr);
      const ch = Math.round(rect.height * dpr);
      if (c.width !== cw || c.height !== ch) {
        c.width = cw;
        c.height = ch;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      const W = rect.width;
      const H = rect.height;

      // Subtle warm studio radial backdrop
      const bg = ctx.createRadialGradient(W * 0.5, H * 0.44, 24, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
      bg.addColorStop(0, '#fffdf9');
      bg.addColorStop(0.65, '#f4efe6');
      bg.addColorStop(1, '#e8dfd1');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Soft studio floor shadow ellipse
      ctx.save();
      const shadowGrad = ctx.createRadialGradient(W * 0.5, H * 0.85, 8, W * 0.5, H * 0.85, Math.min(W, H) * 0.32);
      shadowGrad.addColorStop(0, 'rgba(42, 34, 24, 0.14)');
      shadowGrad.addColorStop(1, 'rgba(42, 34, 24, 0)');
      ctx.fillStyle = shadowGrad;
      ctx.beginPath();
      ctx.ellipse(W * 0.5, H * 0.85, Math.min(W, H) * 0.32, Math.min(W, H) * 0.075, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (!this.mesh || !this.unfold) {
        ctx.restore();
        return;
      }

      const mesh = this.mesh;
      const unfold = this.unfold;
      const center = mesh.bounds.center;
      const maxDim = Math.max(mesh.bounds.width, mesh.bounds.height, mesh.bounds.depth);
      const baseScale = (Math.min(W, H) * 0.66 / maxDim) * this.zoom;
      const ox = W * 0.5;
      const oy = H * 0.49;

      const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
      const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);

      const project = (pt, offset) => {
        const x = pt[0] - center[0] + offset[0];
        const y = pt[1] - center[1] + offset[1];
        const z = pt[2] - center[2] + offset[2];
        const x1 = x * cy + z * sy;
        const z1 = -x * sy + z * cy;
        const y2 = y * cp - z1 * sp;
        const z2 = y * sp + z1 * cp;
        const dist = 820;
        const pf = dist / (dist - z2);
        return [ox + x1 * baseScale * pf, oy - y2 * baseScale * pf, z2, x1, y2];
      };

      // Three-point studio lighting vectors (normalized)
      const keyLight = [0.36, 0.56, 0.75];
      const rimLight = [-0.62, 0.42, -0.66];

      const explodeDist = this.explode * 62 * mesh.scaleFactor;
      const activeHL = this.highlightIslandIdx >= 0 ? this.highlightIslandIdx : this.hoverIslandIdx;

      const renderList = [];

      for (const f of mesh.faces) {
        const islIdx = unfold.faceToIsland.get(f.id);
        const isl = unfold.islands[islIdx];
        const offDir = this.islandOffsets[islIdx] || [0, 0, 0];
        const off = [offDir[0] * explodeDist, offDir[1] * explodeDist, offDir[2] * explodeDist];

        const p0 = project(mesh.vertices[f.verts[0]], off);
        const p1 = project(mesh.vertices[f.verts[1]], off);
        const p2 = project(mesh.vertices[f.verts[2]], off);

        // View-space face normal
        const ax = p1[3] - p0[3], ay = p1[4] - p0[4], az = p1[2] - p0[2];
        const bx = p2[3] - p0[3], by = p2[4] - p0[4], bz = p2[2] - p0[2];
        let nx = ay * bz - az * by;
        let ny = az * bx - ax * bz;
        let nz = ax * by - ay * bx;
        const nl = Math.hypot(nx, ny, nz) || 1;
        nx /= nl; ny /= nl; nz /= nl;

        const zAvg = (p0[2] + p1[2] + p2[2]) / 3;
        const isBack = nz < 0;

        let baseHex;
        if (isBack) {
          // Craft cardstock interior color (warm kraft/ivory inner wall)
          baseHex = '#cfc3b2';
        } else if (this.colorByPart && isl) {
          baseHex = isl.groupColor;
        } else {
          baseHex = this.themeColors[f.colorKey] || '#cbd5e1';
        }

        const baseRgb = hexToRgb(baseHex);
        const sNx = isBack ? -nx : nx;
        const sNy = isBack ? -ny : ny;
        const sNz = isBack ? -nz : nz;

        const keyDot = Math.max(0, sNx * keyLight[0] + sNy * keyLight[1] + sNz * keyLight[2]);
        const rimDot = Math.max(0, sNx * rimLight[0] + sNy * rimLight[1] + sNz * rimLight[2]);
        const ambient = isBack ? 0.36 : 0.44;
        const shade = ambient + keyDot * (isBack ? 0.34 : 0.62) + rimDot * 0.14;

        let r = clamp(Math.round(baseRgb[0] * shade), 0, 255);
        let g = clamp(Math.round(baseRgb[1] * shade), 0, 255);
        let b = clamp(Math.round(baseRgb[2] * shade), 0, 255);

        const isHighlighted = activeHL >= 0 && activeHL === islIdx;
        const isDimmed = activeHL >= 0 && activeHL !== islIdx;

        if (isHighlighted) {
          r = clamp(Math.round(r * 0.72 + 245 * 0.28), 0, 255);
          g = clamp(Math.round(g * 0.72 + 158 * 0.28), 0, 255);
          b = clamp(Math.round(b * 0.72 + 11 * 0.28), 0, 255);
        } else if (isDimmed) {
          r = Math.round(r * 0.85 + 240 * 0.15);
          g = Math.round(g * 0.85 + 236 * 0.15);
          b = Math.round(b * 0.85 + 228 * 0.15);
        }

        // Gather edge fold types for this face
        const edgeMeta = [];
        for (let ei = 0; ei < 3; ei++) {
          const u = f.verts[ei];
          const v = f.verts[(ei + 1) % 3];
          const eKey = u < v ? `${u}_${v}` : `${v}_${u}`;
          const e = mesh.edgeMap.get(eKey);
          const isIslandCut = e && e.kind === 'internal' && !(isl && isl.foldEdges.has(e.id));
          edgeMeta.push({
            foldType: e ? e.foldType : 'cut',
            kind: e ? e.kind : 'boundary',
            isIslandCut
          });
        }

        renderList.push({
          faceId: f.id,
          zAvg,
          p0, p1, p2,
          fill: `rgb(${r},${g},${b})`,
          isBack,
          islandIdx: islIdx,
          isHighlighted,
          edgeMeta
        });
      }

      renderList.sort((a, b) => a.zAvg - b.zAvg);
      this.projectedTris = renderList;

      // Index strap anchors by faceId so they draw in proper 3D depth order
      const anchorsByFace = new Map();
      if (this.showStraps && mesh.strapAnchors) {
        for (const anc of mesh.strapAnchors) {
          if (!anchorsByFace.has(anc.faceId)) anchorsByFace.set(anc.faceId, []);
          anchorsByFace.get(anc.faceId).push(anc);
        }
      }

      // Draw faces back-to-front
      for (const t of renderList) {
        ctx.beginPath();
        ctx.moveTo(t.p0[0], t.p0[1]);
        ctx.lineTo(t.p1[0], t.p1[1]);
        ctx.lineTo(t.p2[0], t.p2[1]);
        ctx.closePath();
        ctx.fillStyle = t.fill;
        ctx.fill();

        // Subtle crisp facet seam stroke
        ctx.strokeStyle = t.isHighlighted
          ? 'rgba(180, 83, 9, 0.85)'
          : (t.isBack ? 'rgba(92, 82, 70, 0.45)' : 'rgba(28, 35, 41, 0.28)');
        ctx.lineWidth = t.isHighlighted ? 1.4 : 0.75;
        ctx.stroke();

        // Optional fold-type overlay (Blue = Mountain, Terracotta = Valley, Dark = Seam/Boundary)
        if (this.showFolds && !t.isBack) {
          const pts = [t.p0, t.p1, t.p2];
          for (let ei = 0; ei < 3; ei++) {
            const em = t.edgeMeta[ei];
            const a = pts[ei], b = pts[(ei + 1) % 3];
            if (em.kind === 'boundary') {
              ctx.beginPath();
              ctx.setLineDash([]);
              ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)';
              ctx.lineWidth = 1.3;
              ctx.moveTo(a[0], a[1]);
              ctx.lineTo(b[0], b[1]);
              ctx.stroke();
            } else if (em.isIslandCut) {
              ctx.beginPath();
              ctx.setLineDash([]);
              ctx.strokeStyle = 'rgba(15, 23, 42, 0.48)';
              ctx.lineWidth = 1.1;
              ctx.moveTo(a[0], a[1]);
              ctx.lineTo(b[0], b[1]);
              ctx.stroke();
            } else if (em.foldType === 'mountain') {
              ctx.beginPath();
              ctx.setLineDash([5, 3]);
              ctx.strokeStyle = 'rgba(29, 78, 216, 0.72)';
              ctx.lineWidth = 1.05;
              ctx.moveTo(a[0], a[1]);
              ctx.lineTo(b[0], b[1]);
              ctx.stroke();
            } else if (em.foldType === 'valley') {
              ctx.beginPath();
              ctx.setLineDash([5, 2, 1.5, 2]);
              ctx.strokeStyle = 'rgba(194, 65, 12, 0.78)';
              ctx.lineWidth = 1.1;
              ctx.moveTo(a[0], a[1]);
              ctx.lineTo(b[0], b[1]);
              ctx.stroke();
            }
          }
          ctx.setLineDash([]);
        }

        // Draw any elastic strap anchor lying on this face (properly occluded by closer faces!)
        const faceAncs = anchorsByFace.get(t.faceId);
        if (faceAncs) {
          const offDir = this.islandOffsets[t.islandIdx] || [0, 0, 0];
          const off = [offDir[0] * explodeDist, offDir[1] * explodeDist, offDir[2] * explodeDist];
          for (const anc of faceAncs) {
            const pt = project(anc.pos, off);
            ctx.save();
            ctx.beginPath();
            ctx.arc(pt[0], pt[1], 4.6, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
            ctx.fill();
            ctx.lineWidth = 1.7;
            ctx.strokeStyle = '#dc2626';
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(pt[0], pt[1], 1.5, 0, Math.PI * 2);
            ctx.fillStyle = '#dc2626';
            ctx.fill();
            ctx.restore();
          }
        }
      }

      // Hover / Selected Part Floating Pill
      if (activeHL >= 0 && unfold.islands[activeHL]) {
        const isl = unfold.islands[activeHL];
        const tag = `${isl.code} ${isl.groupName}（第 ${isl.pageNumber} 頁）`;
        ctx.save();
        ctx.font = '600 12.5px "Noto Sans TC", sans-serif';
        const tw = ctx.measureText(tag).width;
        const bx = 14, by = H - 38;
        ctx.fillStyle = 'rgba(28, 35, 41, 0.88)';
        roundRect(ctx, bx, by, tw + 22, 26, 8);
        ctx.fill();
        ctx.fillStyle = '#fef3c7';
        ctx.fillText(tag, bx + 11, by + 17);
        ctx.restore();
      }

      ctx.restore();
    }

    destroy() {
      if (this._rafId) cancelAnimationFrame(this._rafId);
    }
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  return WolfViewer3D;
}));
