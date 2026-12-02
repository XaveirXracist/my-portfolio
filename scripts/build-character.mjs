#!/usr/bin/env node
/**
 * Procedural stylized 3D bust generator for Lucky Sain ("xaveirr").
 *
 * Builds a clean, designer-toy / Pixar-inspired 3D bust in Three.js geometry
 * primitives + analytic sculpting and writes a real binary glTF 2.0 (.glb)
 * directly with @gltf-transform/core (embedded PNG textures, PBR materials,
 * vertex colors, morph targets, and named animation rig hierarchy).
 *
 * Run: node scripts/build-character.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Document, NodeIO } from "@gltf-transform/core";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");
const TEX_DIR = path.join(__dirname, "character", "textures");
const OUT_GLB = path.join(ROOT, "public", "models", "lucky.glb");

// ---------------------------------------------------------------------------
// Deterministic PRNG (Mulberry32) so every build is 100% reproducible
// ---------------------------------------------------------------------------
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function gauss(d, sigma) {
  return Math.exp(-(d * d) / (2 * sigma * sigma));
}

function hexToLinearRGB(hex) {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
}

// ---------------------------------------------------------------------------
// Ensure sticker / bandage / blush PNG textures exist
// ---------------------------------------------------------------------------
function ensureTextures() {
  const required = [
    "bandage.png",
    "sticker-figma.png",
    "sticker-pr.png",
    "sticker-ae.png",
    "sticker-claude.png",
    "sticker-antigravity.png",
    "blush.png",
  ];
  const missing = required.filter((f) => !fs.existsSync(path.join(TEX_DIR, f)));
  if (missing.length > 0) {
    const psScript = path.join(__dirname, "character", "generate-textures.ps1");
    if (fs.existsSync(psScript)) {
      console.log("Generating missing textures via PowerShell System.Drawing...");
      execFileSync(
        "powershell",
        ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", psScript],
        { stdio: "inherit" },
      );
    } else {
      throw new Error(`Missing textures (${missing.join(", ")}) and generator script not found.`);
    }
  }
}

// ---------------------------------------------------------------------------
// Geometry helpers (keeps geometries indexed for compact GLB < 2.5 MB)
// ---------------------------------------------------------------------------
function ensureAttributes(geo, defaultHex = "#ffffff", keepUV = false) {
  const g = geo.clone();
  if (!g.getAttribute("normal")) {
    g.computeVertexNormals();
  }
  const posCount = g.getAttribute("position").count;
  if (!g.getIndex()) {
    const idx = posCount > 65535 ? new Uint32Array(posCount) : new Uint16Array(posCount);
    for (let i = 0; i < posCount; i++) idx[i] = i;
    g.setIndex(new THREE.BufferAttribute(idx, 1));
  }
  if (keepUV) {
    if (!g.getAttribute("uv")) {
      g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(posCount * 2), 2));
    }
  } else if (g.getAttribute("uv")) {
    g.deleteAttribute("uv");
  }
  if (!g.getAttribute("color")) {
    const [r, gr, b] = hexToLinearRGB(defaultHex);
    const arr = new Float32Array(posCount * 3);
    for (let i = 0; i < posCount; i++) {
      arr[i * 3] = r;
      arr[i * 3 + 1] = gr;
      arr[i * 3 + 2] = b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  }
  // Remove any extra attributes so mergeGeometries never complains
  const allowed = keepUV
    ? ["position", "normal", "uv", "color"]
    : ["position", "normal", "color"];
  for (const key of Object.keys(g.attributes)) {
    if (!allowed.includes(key)) {
      g.deleteAttribute(key);
    }
  }
  return g;
}

function paintVertexColor(geo, colorFn) {
  const pos = geo.getAttribute("position");
  const norm = geo.getAttribute("normal");
  const arr = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    colorFn(
      c,
      pos.getX(i),
      pos.getY(i),
      pos.getZ(i),
      norm ? norm.getX(i) : 0,
      norm ? norm.getY(i) : 1,
      norm ? norm.getZ(i) : 0,
    );
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  return geo;
}

function mergeList(geos, keepUV = false) {
  const normalized = geos.map((g) => ensureAttributes(g, "#ffffff", keepUV));
  const merged = mergeGeometries(normalized, false);
  for (const g of normalized) g.dispose();
  if (!merged) throw new Error("Failed to merge geometries");
  return merged;
}

/**
 * Convert a Three.js BufferGeometry to a glTF-Transform Primitive.
 * Flips V coordinate (1 - v) to match glTF top-left UV origin.
 */
function geometryToPrimitive(doc, buffer, geo, material, morphTargets = null) {
  const prim = doc.createPrimitive().setMaterial(material);

  const posAttr = geo.getAttribute("position");
  const normAttr = geo.getAttribute("normal");
  const uvAttr = geo.getAttribute("uv");
  const colAttr = geo.getAttribute("color");
  const indexAttr = geo.getIndex();

  const posArr = new Float32Array(posAttr.array.length);
  posArr.set(posAttr.array);
  prim.setAttribute(
    "POSITION",
    doc.createAccessor().setType("VEC3").setArray(posArr).setBuffer(buffer),
  );

  if (normAttr) {
    const normArr = new Float32Array(normAttr.array.length);
    normArr.set(normAttr.array);
    prim.setAttribute(
      "NORMAL",
      doc.createAccessor().setType("VEC3").setArray(normArr).setBuffer(buffer),
    );
  }

  if (uvAttr && material.getBaseColorTexture()) {
    const uvArr = new Float32Array(uvAttr.count * 2);
    for (let i = 0; i < uvAttr.count; i++) {
      uvArr[i * 2] = uvAttr.getX(i);
      uvArr[i * 2 + 1] = 1.0 - uvAttr.getY(i);
    }
    prim.setAttribute(
      "TEXCOORD_0",
      doc.createAccessor().setType("VEC2").setArray(uvArr).setBuffer(buffer),
    );
  }

  if (colAttr) {
    const colArr = new Float32Array(colAttr.count * 3);
    for (let i = 0; i < colAttr.count; i++) {
      colArr[i * 3] = colAttr.getX(i);
      colArr[i * 3 + 1] = colAttr.getY(i);
      colArr[i * 3 + 2] = colAttr.getZ(i);
    }
    prim.setAttribute(
      "COLOR_0",
      doc.createAccessor().setType("VEC3").setArray(colArr).setBuffer(buffer),
    );
  }

  if (indexAttr) {
    const maxIdx = posAttr.count - 1;
    const idxArr =
      maxIdx > 65535
        ? new Uint32Array(indexAttr.array)
        : new Uint16Array(indexAttr.array);
    prim.setIndices(
      doc.createAccessor().setType("SCALAR").setArray(idxArr).setBuffer(buffer),
    );
  }

  if (morphTargets && morphTargets.length > 0) {
    for (const mt of morphTargets) {
      const target = doc.createPrimitiveTarget(mt.name);
      target.setAttribute(
        "POSITION",
        doc.createAccessor().setType("VEC3").setArray(mt.positionDelta).setBuffer(buffer),
      );
      if (mt.normalDelta) {
        target.setAttribute(
          "NORMAL",
          doc.createAccessor().setType("VEC3").setArray(mt.normalDelta).setBuffer(buffer),
        );
      }
      prim.addTarget(target);
    }
  }

  return prim;
}

function countTriangles(geo) {
  if (geo.index) return geo.index.count / 3;
  return geo.getAttribute("position").count / 3;
}

// ---------------------------------------------------------------------------
// Analytic Head Sculpting Function (Head-local space, pivot at top of neck)
// Head local Y: ~ -0.04 (chin) to +0.72 (top of skull)
// ---------------------------------------------------------------------------
const HEAD_CENTER_Y = 0.34;
const EYE_X = 0.132;
const EYE_Y = 0.345;
const EYE_Z = 0.258;
const EYE_RADIUS = 0.064;

/**
 * Given a unit direction vector (dx, dy, dz) from the head sculpt center,
 * returns the sculpted point on the head surface in Head-local coordinates.
 */
function sculptHeadDirection(dx, dy, dz) {
  // Base stylized cranium + jaw ellipsoid
  let rx = 0.348;
  let ry = 0.395;
  let rz = 0.352;

  // Taper jaw / chin cleanly below mid-face (dy < 0)
  const lowerT = smoothstep(0.15, -0.92, dy);
  const frontFactor = smoothstep(-0.25, 0.65, dz);
  const sideFactor = Math.abs(dx);

  // Subtle masculine jaw angle & clean chin taper
  const jawWidthScale = 1.0 - lowerT * (0.28 + 0.16 * smoothstep(-0.35, -0.95, dy));
  rx *= jawWidthScale;

  // Narrow temples slightly, fuller upper cranium & back of skull
  const upperCranium = smoothstep(0.1, 0.72, dy);
  rx *= 1.0 + upperCranium * 0.04;
  rz *= 1.0 + smoothstep(0.05, 0.55, dy) * smoothstep(0.0, -0.7, dz) * 0.06;

  // Chin prominence at bottom-front
  const chinBump =
    gauss(dx / 0.34, 1.0) *
    gauss((dy + 0.86) / 0.24, 1.0) *
    smoothstep(0.15, 0.75, dz);

  let x = dx * rx;
  let y = HEAD_CENTER_Y + dy * ry;
  let z = dz * rz;

  // Apply chin projection & slight downward definition
  z += chinBump * 0.055;
  y -= chinBump * 0.018;

  // Slightly flatten front forehead and face plane for clean Pixar-like appeal
  if (dz > 0.2) {
    // Cheekbone fullness (malar prominence)
    const cheekL =
      gauss((x - 0.195) / 0.095, 1.0) *
      gauss((y - 0.245) / 0.085, 1.0) *
      frontFactor;
    const cheekR =
      gauss((x + 0.195) / 0.095, 1.0) *
      gauss((y - 0.245) / 0.085, 1.0) *
      frontFactor;
    z += (cheekL + cheekR) * 0.028;
    x += (cheekL - cheekR) * 0.016;

    // Brow ridge above eyes
    const brow =
      gauss((y - 0.435) / 0.042, 1.0) *
      smoothstep(0.28, 0.08, Math.abs(x)) *
      frontFactor;
    z += brow * 0.022;

    // Gentle eye-socket recesses centered at each eye
    const sockL =
      gauss((x - EYE_X) / 0.078, 1.0) *
      gauss((y - EYE_Y) / 0.064, 1.0) *
      frontFactor;
    const sockR =
      gauss((x + EYE_X) / 0.078, 1.0) *
      gauss((y - EYE_Y) / 0.064, 1.0) *
      frontFactor;
    z -= (sockL + sockR) * 0.058;

    // Sculpted nose bridge + rounded tip + alar wings
    const bridgeT = smoothstep(0.395, 0.26, y) * smoothstep(0.19, 0.26, y);
    const noseBridge =
      gauss(x / 0.036, 1.0) *
      gauss((y - 0.305) / 0.068, 1.0) *
      frontFactor;
    const noseTip =
      gauss(x / 0.040, 1.0) *
      gauss((y - 0.242) / 0.034, 1.0) *
      frontFactor;
    const wingL =
      gauss((x - 0.042) / 0.026, 1.0) *
      gauss((y - 0.233) / 0.022, 1.0) *
      frontFactor;
    const wingR =
      gauss((x + 0.042) / 0.026, 1.0) *
      gauss((y - 0.233) / 0.022, 1.0) *
      frontFactor;

    z += noseBridge * 0.048 + noseTip * 0.068 + (wingL + wingR) * 0.025 + bridgeT * gauss(x / 0.032, 1.0) * 0.012;
    y -= noseTip * 0.008;

    // Subtle nostril underside indentation
    const nostrilL =
      gauss((x - 0.024) / 0.014, 1.0) *
      gauss((y - 0.214) / 0.011, 1.0) *
      frontFactor;
    const nostrilR =
      gauss((x + 0.024) / 0.014, 1.0) *
      gauss((y - 0.214) / 0.011, 1.0) *
      frontFactor;
    z -= (nostrilL + nostrilR) * 0.014;

    // Subtle mouth pillow / barrel fullness so lips sit naturally on face
    const mouthBarrel =
      gauss(x / 0.105, 1.0) *
      gauss((y - 0.12) / 0.068, 1.0) *
      frontFactor;
    z += mouthBarrel * 0.022;

    // Subtle concave mouth pocket right behind lips so open mouth shows inner cavity
    const mouthPocket =
      gauss(x / 0.068, 1.0) *
      gauss((y - 0.112) / 0.028, 1.0) *
      frontFactor;
    z -= mouthPocket * 0.030;

    // Subtle chin cleft indentation below lower lip (labiomental groove)
    const labioGroove =
      gauss(x / 0.072, 1.0) *
      gauss((y - 0.058) / 0.024, 1.0) *
      frontFactor;
    z -= labioGroove * 0.015;
  }

  // Slight tuck under jaw back so neck blends cleanly
  const subJaw = smoothstep(0.05, -0.82, dy) * smoothstep(0.25, -0.45, dz);
  y += subJaw * 0.06;
  z += subJaw * 0.04 * (1 - sideFactor * 0.5);

  return new THREE.Vector3(x, y, z);
}

/**
 * Sample the front face surface at a target (targetX, targetY) using a fast
 * iterative solver over the analytic sculpt function, returning { point, normal }.
 * This allows bandage, cheek stickers, blush, and goatee strands to conform
 * flush to the sculpted face with zero clipping!
 */
function sampleFrontFace(targetX, targetY) {
  // Initial direction estimate
  let dx = targetX / 0.34;
  let dy = (targetY - HEAD_CENTER_Y) / 0.395;
  for (let iter = 0; iter < 12; iter++) {
    const r2 = dx * dx + dy * dy;
    const dz = Math.sqrt(Math.max(0.04, 1.0 - Math.min(0.95, r2)));
    const p = sculptHeadDirection(dx, dy, dz);
    const ex = targetX - p.x;
    const ey = targetY - p.y;
    dx += ex * 2.2;
    dy += ey * 2.0;
    const mag = Math.hypot(dx, dy);
    if (mag > 0.96) {
      dx = (dx / mag) * 0.96;
      dy = (dy / mag) * 0.96;
    }
  }
  const dz = Math.sqrt(Math.max(0.04, 1.0 - dx * dx - dy * dy));
  const p = sculptHeadDirection(dx, dy, dz);

  // Finite-difference surface normal
  const eps = 0.008;
  const dx1 = dx + eps;
  const dz1 = Math.sqrt(Math.max(0.04, 1.0 - dx1 * dx1 - dy * dy));
  const px = sculptHeadDirection(dx1, dy, dz1);

  const dy1 = dy + eps;
  const dz2 = Math.sqrt(Math.max(0.04, 1.0 - dx * dx - dy1 * dy1));
  const py = sculptHeadDirection(dx, dy1, dz2);

  const tx = px.sub(p);
  const ty = py.sub(p);
  const normal = new THREE.Vector3().crossVectors(tx, ty).normalize();
  if (normal.z < 0) normal.negate();
  return { point: p, normal };
}

/**
 * Build a conformed curved decal patch directly hugging the analytic face surface.
 */
function createConformedDecal({
  centerX,
  centerY,
  width,
  height,
  offset = 0.005,
  tilt = 0,
  segX = 10,
  segY = 8,
}) {
  const geo = new THREE.PlaneGeometry(width, height, segX, segY);
  const pos = geo.getAttribute("position");
  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);

  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    const ly = pos.getY(i);
    // Rotate in face plane
    const rx = lx * cosT - ly * sinT;
    const ry = lx * sinT + ly * cosT;
    const { point, normal } = sampleFrontFace(centerX + rx, centerY + ry);
    pos.setXYZ(
      i,
      point.x + normal.x * offset,
      point.y + normal.y * offset,
      point.z + normal.z * offset,
    );
  }
  geo.computeVertexNormals();
  return geo;
}

// ---------------------------------------------------------------------------
// 1. Build Torso (black crew-neck tee + sleeves + collar + neck + gold chain)
// ---------------------------------------------------------------------------
function buildTorsoGeometries() {
  // 1a. Sculpted black t-shirt bust (y = 0.0 .. 0.64)
  const segU = 56;
  const segV = 34;
  const shirtGeo = new THREE.CylinderGeometry(1, 1, 1, segU, segV, false);
  const pos = shirtGeo.getAttribute("position");

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i); // -0.5 .. +0.5
    const vz = pos.getZ(i);
    const t = vy + 0.5; // 0 (bottom y=0) .. 1 (top collar y=0.64)
    const angle = Math.atan2(vz, vx);
    const rNorm = Math.hypot(vx, vz); // 0 at caps center, 1 on side wall

    // Target world Y
    let y = t * 0.64;

    // Horizontal half-width (rx) and depth (rz) along torso profile
    let rx;
    let rz;
    if (t < 0.68) {
      // Mid-chest widening smoothly up toward shoulders
      const u = t / 0.68;
      rx = 0.50 + Math.sin(u * Math.PI * 0.52) * 0.21;
      rz = 0.255 + Math.sin(u * Math.PI * 0.65) * 0.045;
    } else {
      // Smooth trapezius/shoulder dome sloping into crew-neck opening
      const u = (t - 0.68) / 0.32;
      const dome = Math.cos(u * Math.PI * 0.5);
      rx = 0.215 + 0.495 * Math.pow(dome, 0.72);
      rz = 0.205 + 0.095 * Math.pow(dome, 0.85);
    }

    // Subtle shoulder drop on outer sides near top
    const sideAmt = Math.abs(Math.cos(angle));
    if (t > 0.42 && rNorm > 0.01) {
      const shoulderDrop = smoothstep(0.45, 0.92, t) * Math.pow(sideAmt, 2.2) * 0.085;
      y -= shoulderDrop;
    }

    // Subtle natural collar dip in the front (+Z)
    if (t > 0.75) {
      const frontDip = smoothstep(0.75, 1.0, t) * Math.max(0, Math.sin(angle)) * 0.055;
      y -= frontDip;
    }

    // Gentle fabric drapes/folds across chest
    const fold =
      Math.sin(angle * 5.0 + t * 4.5) * 0.005 * smoothstep(0.08, 0.35, t) * smoothstep(0.95, 0.65, t) +
      Math.sin(angle * 3.0 - t * 3.0) * 0.004 * smoothstep(0.1, 0.5, t);

    // Subtle pectoral chest fullness on front
    const chestFull =
      Math.max(0, Math.sin(angle)) *
      smoothstep(0.12, 0.50, t) *
      smoothstep(0.88, 0.55, t) *
      0.025;

    const x = Math.cos(angle) * rNorm * (rx + fold);
    const z = Math.sin(angle) * rNorm * (rz + fold + chestFull);

    pos.setXYZ(i, x, Math.max(0, y), z);
  }
  shirtGeo.computeVertexNormals();

  // Short-sleeve upper arm volume on both sides + subtle sleeve cuff hem
  const sleeveParts = [shirtGeo];
  for (const side of [-1, 1]) {
    // Upper sleeve cylinder angled subtly outward from shoulder
    const sleeve = new THREE.CylinderGeometry(0.158, 0.168, 0.42, 24, 10, false);
    const sp = sleeve.getAttribute("position");
    for (let i = 0; i < sp.count; i++) {
      const lx = sp.getX(i);
      const ly = sp.getY(i); // -0.21 .. +0.21
      const lz = sp.getZ(i);
      const u = (ly + 0.21) / 0.42;
      // Slight taper & cuff flare near bottom
      const cuff = smoothstep(0.20, 0.04, u) * 0.012;
      sp.setXYZ(i, lx * (1.02 + cuff), ly, lz * (1.12 + cuff));
    }
    sleeve.rotateZ(side * -0.14);
    sleeve.translate(side * 0.61, 0.24, -0.015);
    sleeve.computeVertexNormals();
    sleeveParts.push(sleeve);

    // Subtle folded sleeve-hem band near bottom of bust
    const hem = new THREE.TorusGeometry(0.162, 0.015, 10, 24);
    hem.rotateX(Math.PI / 2);
    hem.scale(1.03, 1.0, 1.13);
    hem.rotateZ(side * -0.14);
    hem.translate(side * 0.635, 0.055, -0.015);
    sleeveParts.push(hem);
  }

  // Crew-neck ribbed collar ring
  const collarPts = [];
  const collarSegs = 40;
  for (let i = 0; i < collarSegs; i++) {
    const a = (i / collarSegs) * Math.PI * 2;
    const cx = Math.cos(a) * 0.228;
    const cz = Math.sin(a) * 0.212;
    // Dip gracefully in front (+Z), slightly higher at nape (-Z)
    const cy = 0.618 - Math.max(0, Math.sin(a)) * 0.062 + Math.max(0, -Math.sin(a)) * 0.032;
    collarPts.push(new THREE.Vector3(cx, cy, cz));
  }
  const collarCurve = new THREE.CatmullRomCurve3(collarPts, true);
  const collarGeo = new THREE.TubeGeometry(collarCurve, 48, 0.028, 12, true);
  // Subtle ribbing bumps around collar
  const cp = collarGeo.getAttribute("position");
  for (let i = 0; i < cp.count; i++) {
    const x = cp.getX(i);
    const y = cp.getY(i);
    const z = cp.getZ(i);
    const a = Math.atan2(z, x);
    const rib = Math.sin(a * 44) * 0.0018;
    cp.setXYZ(i, x * (1 + rib), y, z * (1 + rib));
  }
  collarGeo.computeVertexNormals();
  sleeveParts.push(collarGeo);

  const mergedShirt = mergeList(sleeveParts);
  // Paint subtle rich charcoal-black shading (#141018 base, slightly lighter on shoulder tops, darker under collar/armpits)
  paintVertexColor(mergedShirt, (c, x, y, z, nx, ny) => {
    const topLight = clamp((ny + 0.3) * 0.5, 0, 1);
    const armCrease =
      gauss((Math.abs(x) - 0.52) / 0.06, 1.0) * smoothstep(0.45, 0.1, y);
    const baseR = 0.078;
    const baseG = 0.063;
    const baseB = 0.095;
    const lift = 1.0 + topLight * 0.35 - armCrease * 0.32;
    c.setRGB(
      clamp(baseR * lift, 0.03, 0.16),
      clamp(baseG * lift, 0.025, 0.14),
      clamp(baseB * lift, 0.04, 0.20),
    );
  });

  // 1b. Sculpted warm-tan neck + subtle bicep peeks at bottom of short sleeves
  const neckParts = [];
  const neckGeo = new THREE.CylinderGeometry(0.148, 0.195, 0.46, 36, 18, false);
  const np = neckGeo.getAttribute("position");
  for (let i = 0; i < np.count; i++) {
    const x = np.getX(i);
    const y = np.getY(i); // -0.23 .. +0.23
    const z = np.getZ(i);
    const u = (y + 0.23) / 0.46; // 0 bottom (y=0.52) .. 1 top (y=0.98)
    const a = Math.atan2(z, x);
    // Slight inward waist mid-neck, gentle flare at clavicles
    const waist = 1.0 - Math.sin(u * Math.PI) * 0.09;
    const baseFlare = smoothstep(0.38, 0.0, u) * 0.18;
    // Subtle sternocleidomastoid V-ridge on front sides
    const scm =
      gauss((Math.abs(a - Math.PI * 0.5) - 0.55) / 0.25, 1.0) *
      smoothstep(0.05, 0.35, u) *
      smoothstep(0.9, 0.45, u) *
      0.008;
    // Slight adam's apple contour at front center
    const larynx =
      gauss(x / 0.035, 1.0) *
      gauss((u - 0.55) / 0.12, 1.0) *
      smoothstep(0.0, 0.12, z) *
      0.008;
    const scale = waist + baseFlare;
    np.setXYZ(i, x * scale, y + 0.74, z * (scale * 0.96) + scm + larynx);
  }
  neckGeo.computeVertexNormals();
  neckParts.push(neckGeo);

  // Subtle upper-arm skin peeks right under the sleeve hem (matches portrait!)
  for (const side of [-1, 1]) {
    const armPeek = new THREE.CylinderGeometry(0.142, 0.136, 0.068, 20, 4, false);
    armPeek.scale(1.0, 1.0, 1.1);
    armPeek.rotateZ(side * -0.14);
    armPeek.translate(side * 0.642, 0.048, -0.015);
    neckParts.push(armPeek);
  }

  const mergedNeck = mergeList(neckParts);
  const skinBase = new THREE.Color("#c68a64");
  const skinShadow = new THREE.Color("#9e6446");
  const skinWarm = new THREE.Color("#d0936d");
  paintVertexColor(mergedNeck, (c, x, y, z) => {
    // Soft ambient occlusion shadow under the jawline (top of neck) and near collar
    const jawShadow = smoothstep(0.76, 0.94, y) * smoothstep(-0.08, 0.14, z) * 0.65;
    const collarShadow = smoothstep(0.64, 0.52, y) * 0.35;
    c.copy(skinBase);
    c.lerp(skinWarm, smoothstep(0.55, 0.80, y) * smoothstep(0.0, 0.16, z) * 0.18);
    c.lerp(skinShadow, clamp(jawShadow + collarShadow, 0, 0.72));
  });

  // 1c. Thin gold chain peeking cleanly along the crew-neck collar
  const chainParts = [];
  const chainPts = [];
  const chainSamples = 40;
  for (let i = 0; i < chainSamples; i++) {
    const a = (i / chainSamples) * Math.PI * 2;
    const rx = 0.204;
    const rz = 0.186;
    const cx = Math.cos(a) * rx;
    const cz = Math.sin(a) * rz;
    // Peeks clearly on left/right sides of collarbone and dips neatly into the front collar
    const front = Math.max(0, Math.sin(a));
    const back = Math.max(0, -Math.sin(a));
    const cy = 0.635 - front * 0.068 + back * 0.025;
    chainPts.push(new THREE.Vector3(cx, cy, cz));
  }
  const chainCurve = new THREE.CatmullRomCurve3(chainPts, true);
  const chainCore = new THREE.TubeGeometry(chainCurve, 64, 0.0085, 8, true);
  chainParts.push(chainCore);

  // Add subtle faceted link beads along the visible front/side arc of the gold chain
  const numLinks = 38;
  for (let i = 0; i < numLinks; i++) {
    const t = i / numLinks;
    const pt = chainCurve.getPointAt(t);
    const tan = chainCurve.getTangentAt(t);
    const link = new THREE.TorusGeometry(0.0095, 0.0032, 6, 10);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), tan);
    link.applyQuaternion(q);
    if (i % 2 === 1) link.rotateY(Math.PI * 0.45);
    link.translate(pt.x, pt.y, pt.z);
    chainParts.push(link);
  }
  const mergedChain = mergeList(chainParts);

  return {
    shirt: mergedShirt,
    neck: mergedNeck,
    chain: mergedChain,
  };
}

// ---------------------------------------------------------------------------
// 2. Build Head Base Mesh + Ears + Stud Earrings + Inner Mouth Cavity
// ---------------------------------------------------------------------------
function buildHeadAndEars() {
  // 2a. Sculpted head from dense sphere
  const headGeo = new THREE.SphereGeometry(1, 64, 48);
  const hp = headGeo.getAttribute("position");
  for (let i = 0; i < hp.count; i++) {
    const p = sculptHeadDirection(hp.getX(i), hp.getY(i), hp.getZ(i));
    hp.setXYZ(i, p.x, p.y, p.z);
  }
  headGeo.computeVertexNormals();

  // 2b. Stylized sculpted ears (left +X, right -X)
  const earGeos = [];
  const studGeos = [];
  for (const side of [-1, 1]) {
    // Outer ear shell
    const earOuter = new THREE.SphereGeometry(0.088, 20, 16);
    const ep = earOuter.getAttribute("position");
    for (let i = 0; i < ep.count; i++) {
      let x = ep.getX(i);
      let y = ep.getY(i);
      let z = ep.getZ(i);
      // Tall elliptical ear shape, tapered nicely at earlobe
      y *= 1.32;
      z *= 0.62;
      x *= 0.44;
      // Subtle flare at upper helix, softer rounded lobe at bottom
      const upper = smoothstep(-0.02, 0.08, y);
      x += side * upper * 0.012;
      // Concave concha hollow on the front face (+Z)
      const concha =
        gauss((y - 0.005) / 0.052, 1.0) *
        gauss((x - side * 0.008) / 0.028, 1.0) *
        smoothstep(0.0, 0.04, z);
      z -= concha * 0.026;
      ep.setXYZ(i, x, y, z);
    }
    earOuter.computeVertexNormals();
    earOuter.rotateY(side * -0.34);
    earOuter.rotateZ(side * -0.10);
    earOuter.translate(side * 0.342, 0.275, -0.012);
    earGeos.push(earOuter);

    // Subtle ear helix rim
    const helix = new THREE.TorusGeometry(0.068, 0.014, 8, 20, Math.PI * 1.45);
    helix.scale(0.68, 1.15, 0.72);
    helix.rotateY(side * (Math.PI * 0.5 - 0.32));
    helix.rotateZ(side * -0.08);
    helix.translate(side * 0.354, 0.285, -0.014);
    earGeos.push(helix);

    // Small shiny silver stud earring in earlobe!
    const stud = new THREE.SphereGeometry(0.0135, 14, 10);
    stud.scale(0.85, 1.0, 0.75);
    stud.translate(side * 0.354, 0.186, 0.018);
    studGeos.push(stud);
  }

  const fullHead = mergeList([headGeo, ...earGeos]);

  // Rich warm stylized skin vertex shading
  const skinBase = new THREE.Color("#c68a64");
  const skinRosy = new THREE.Color("#d6876c");
  const skinLight = new THREE.Color("#d39873");
  const skinShadow = new THREE.Color("#9e6244");
  const skinDark = new THREE.Color("#73422c");

  paintVertexColor(fullHead, (c, x, y, z, nx, ny) => {
    c.copy(skinBase);

    // Soft rosy warmth on cheeks, nose tip, and ear lobes
    const cheekRosy =
      (gauss((x - 0.165) / 0.095, 1.0) + gauss((x + 0.165) / 0.095, 1.0)) *
      gauss((y - 0.235) / 0.078, 1.0) *
      smoothstep(0.12, 0.28, z);
    const noseRosy =
      gauss(x / 0.055, 1.0) *
      gauss((y - 0.242) / 0.042, 1.0) *
      smoothstep(0.28, 0.38, z);
    c.lerp(skinRosy, clamp(cheekRosy * 0.36 + noseRosy * 0.45, 0, 0.52));

    // Gentle sunlit highlight on forehead & nose bridge
    const high =
      clamp(ny * 0.5 + 0.25, 0, 1) * smoothstep(0.1, 0.34, z) * 0.22;
    c.lerp(skinLight, high);

    // Subtle socket & under-nose & under-chin shadows
    const socketShadow =
      (gauss((x - EYE_X) / 0.072, 1.0) + gauss((x + EYE_X) / 0.072, 1.0)) *
      gauss((y - EYE_Y) / 0.058, 1.0) *
      smoothstep(0.18, 0.31, z);
    const underNose =
      gauss(x / 0.045, 1.0) *
      gauss((y - 0.210) / 0.018, 1.0) *
      smoothstep(0.26, 0.36, z);
    const underChin = smoothstep(0.05, -0.04, y) * 0.42;
    c.lerp(skinShadow, clamp(socketShadow * 0.38 + underNose * 0.55 + underChin, 0, 0.65));

    // Subtle darkened nostrils
    const nostril =
      (gauss((x - 0.024) / 0.013, 1.0) + gauss((x + 0.024) / 0.013, 1.0)) *
      gauss((y - 0.213) / 0.011, 1.0) *
      smoothstep(0.28, 0.37, z);
    c.lerp(skinDark, clamp(nostril * 0.72, 0, 0.75));
  });

  // 2c. Dark inner mouth backing + subtle hint of upper teeth (recessed behind lips)
  const cavity = new THREE.SphereGeometry(0.068, 18, 14);
  cavity.scale(1.25, 0.85, 0.42);
  cavity.translate(0, 0.112, 0.282);

  const teeth = new THREE.CylinderGeometry(0.054, 0.052, 0.022, 16, 1, true, -Math.PI * 0.36, Math.PI * 0.72);
  teeth.translate(0, 0.123, 0.254);

  return {
    head: fullHead,
    studs: mergeList(studGeos),
    mouthCavity: ensureAttributes(cavity, "#260b0f"),
    teeth: ensureAttributes(teeth, "#efe8e0"),
  };
}

// ---------------------------------------------------------------------------
// 3. Build Eyes, Eyelids (Upper + Lower), and Eyebrows
// ---------------------------------------------------------------------------
function buildEyeballParts() {
  // Sclera sphere at eyeball origin (0,0,0)
  const sclera = new THREE.SphereGeometry(EYE_RADIUS, 26, 20);
  paintVertexColor(sclera, (c, x, y, z) => {
    // Slightly warmer/softer shadow away from front center
    const front = smoothstep(-0.02, EYE_RADIUS, z);
    c.set("#f4eee8").lerp(new THREE.Color("#d9c8be"), (1 - front) * 0.45);
  });

  // Curved Iris cap sitting cleanly on +Z front of sclera
  const irisR = EYE_RADIUS + 0.0013;
  const irisAngle = 0.44; // ~25 deg half-angle
  const iris = new THREE.SphereGeometry(irisR, 24, 12, 0, Math.PI * 2, 0, irisAngle);
  iris.rotateX(Math.PI / 2); // Align pole with +Z
  paintVertexColor(iris, (c, x, y) => {
    const r = Math.hypot(x, y) / (irisR * Math.sin(irisAngle)); // 0 center .. 1 limbal ring
    const innerAmber = new THREE.Color("#6b3c1f");
    const midBrown = new THREE.Color("#4a2a18");
    const limbal = new THREE.Color("#1f0f07");
    c.copy(midBrown);
    c.lerp(innerAmber, smoothstep(0.65, 0.22, r) * 0.45);
    c.lerp(limbal, smoothstep(0.72, 1.0, r) * 0.82);
  });

  // Pupil cap on +Z front
  const pupilR = EYE_RADIUS + 0.0022;
  const pupilAngle = 0.215;
  const pupil = new THREE.SphereGeometry(pupilR, 18, 8, 0, Math.PI * 2, 0, pupilAngle);
  pupil.rotateX(Math.PI / 2);

  // Two glossy catchlight specks for lively eyes
  const hl1 = new THREE.SphereGeometry(0.0068, 10, 8);
  hl1.scale(1.0, 1.0, 0.55);
  hl1.translate(0.0115, 0.0135, EYE_RADIUS + 0.0024);

  const hl2 = new THREE.SphereGeometry(0.0034, 8, 6);
  hl2.scale(1.0, 1.0, 0.55);
  hl2.translate(-0.0095, -0.0085, EYE_RADIUS + 0.0024);

  return {
    sclera,
    iris,
    pupil: ensureAttributes(pupil, "#0b0706"),
    highlights: mergeList([hl1, hl2]),
  };
}

/**
 * Build upper eyelid shell pivoted at (0,0,0) = eyeball center.
 * At rotation.x = 0, front bottom edge sits at elevation +0.34 rad (~19.5 deg),
 * giving Lucky's relaxed slightly heavy-lidded look.
 * Rotating X positive (+0.65 rad) swings the front lip DOWN smoothly to close cleanly.
 * Rotating X negative (-0.34 rad) opens wide for "surprised".
 */
function buildUpperEyelid(side) {
  const outerR = EYE_RADIUS + 0.0072;
  const innerR = EYE_RADIUS + 0.0034;
  const segU = 22;
  const segV = 12;

  // Front elevation of lid edge: +0.34 rad at center, gently curving down at corners
  function buildShell(radius, invert = false) {
    const positions = [];
    const uvs = [];
    const indices = [];

    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV; // 0 = front lash edge .. 1 = back/top of socket
      for (let iu = 0; iu <= segU; iu++) {
        const u = iu / segU; // 0 .. 1 from left side to right side across front hemisphere
        const az = (u - 0.5) * Math.PI * 1.18; // -106 deg .. +106 deg around Y axis
        const cornerCurve = Math.cos(clamp(az / (Math.PI * 0.55), -1, 1) * Math.PI * 0.5);
        // Slightly higher toward outer brow, natural almond arch
        const asym = (side * Math.sin(az)) * 0.04;
        const startElev = 0.08 + cornerCurve * 0.27 + asym;
        const endElev = Math.PI * 0.58; // Over the top crown of eyeball
        const elev = startElev + (endElev - startElev) * v;

        const cosE = Math.cos(elev);
        const x = radius * cosE * Math.sin(az);
        const y = radius * Math.sin(elev);
        const z = radius * cosE * Math.cos(az);
        positions.push(x, y, z);
        uvs.push(u, v);
      }
    }

    const row = segU + 1;
    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = iv * row + iu;
        const b = a + 1;
        const c = a + row;
        const d = c + 1;
        if (!invert) {
          indices.push(a, b, d, a, d, c);
        } else {
          indices.push(a, d, b, a, c, d);
        }
      }
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }

  const outerShell = buildShell(outerR, false);
  const innerShell = buildShell(innerR, true);

  // Subtle dark lash rim along front edge (v = 0)
  const lashPts = [];
  for (let iu = 0; iu <= 16; iu++) {
    const u = iu / 16;
    const az = (u - 0.5) * Math.PI * 0.88;
    const cornerCurve = Math.cos(clamp(az / (Math.PI * 0.55), -1, 1) * Math.PI * 0.5);
    const asym = (side * Math.sin(az)) * 0.04;
    const elev = 0.08 + cornerCurve * 0.27 + asym;
    const r = outerR + 0.0012;
    lashPts.push(
      new THREE.Vector3(
        r * Math.cos(elev) * Math.sin(az),
        r * Math.sin(elev),
        r * Math.cos(elev) * Math.cos(az),
      ),
    );
  }
  const lashCurve = new THREE.CatmullRomCurve3(lashPts);
  const lashGeo = new THREE.TubeGeometry(lashCurve, 18, 0.0042, 6, false);

  const skinLid = mergeList([outerShell, innerShell]);
  paintVertexColor(skinLid, (c, x, y) => {
    const crease = smoothstep(0.02, 0.055, y);
    c.set("#c58762").lerp(new THREE.Color("#a86d4d"), crease * 0.32);
  });

  return {
    lidSkin: skinLid,
    lash: ensureAttributes(lashGeo, "#190f0b"),
  };
}

/**
 * Build lower eyelid shell pivoted at (0,0,0) = eyeball center.
 * At rotation.x = 0, front top edge sits at elevation -0.32 rad.
 * Negative rotation.x (-0.22 rad) lifts it UP cleanly for a happy smile squint!
 */
function buildLowerEyelid() {
  const radius = EYE_RADIUS + 0.0056;
  const segU = 20;
  const segV = 8;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV; // 0 = upper rim of lower lid .. 1 = bottom under eyeball
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const az = (u - 0.5) * Math.PI * 1.05;
      const cornerCurve = Math.cos(clamp(az / (Math.PI * 0.55), -1, 1) * Math.PI * 0.5);
      const startElev = -0.10 - cornerCurve * 0.23;
      const endElev = -Math.PI * 0.54;
      const elev = startElev + (endElev - startElev) * v;

      const cosE = Math.cos(elev);
      positions.push(
        radius * cosE * Math.sin(az),
        radius * Math.sin(elev),
        radius * cosE * Math.cos(az),
      );
      uvs.push(u, v);
    }
  }

  const row = segU + 1;
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * row + iu;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      indices.push(a, d, b, a, c, d);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  paintVertexColor(g, (c) => c.set("#c28561"));
  return g;
}

/**
 * Thick dark straight-ish sculpted eyebrow centered at its own pivot.
 * side = +1 for Brow_L (+X), -1 for Brow_R (-X).
 */
function buildEyebrow(side) {
  // Build brow curve relative to pivot at [side * EYE_X, 0.436, 0.304]
  const pts = [];
  const samples = 9;
  for (let i = 0; i < samples; i++) {
    const t = i / (samples - 1); // 0 = inner glabella end .. 1 = outer temple tail
    const localX = side * (-0.072 + t * 0.155);
    // Straight-ish thick brow with subtle slight lift toward 65% and gentle taper down at outer tail
    const localY = Math.sin(t * Math.PI * 0.85) * 0.011 - smoothstep(0.68, 1.0, t) * 0.012;
    // Wrap gently back along forehead curvature
    const localZ = -Math.pow(t - 0.25, 2) * 0.048 + 0.012;
    pts.push(new THREE.Vector3(localX, localY, localZ));
  }
  const curve = new THREE.CatmullRomCurve3(pts);

  // Custom tapered flattened brow tube
  const segLen = 22;
  const segRad = 10;
  const frames = curve.computeFrenetFrames(segLen, false);
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segLen; i++) {
    const t = i / segLen;
    const center = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];

    // Thick inner & mid brow, crisp taper at outer tail
    const taper =
      smoothstep(0.0, 0.12, t) * (1.0 - smoothstep(0.65, 1.0, t) * 0.72);
    const rHeight = 0.0165 * (0.45 + 0.55 * taper);
    const rDepth = 0.0105 * (0.45 + 0.55 * taper);

    for (let j = 0; j <= segRad; j++) {
      const a = (j / segRad) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      // Orient taller in Y, flatter in Z
      const p = center
        .clone()
        .addScaledVector(N, ca * rDepth)
        .addScaledVector(B, sa * rHeight);
      // Slight hair texture ridge
      const ridge = Math.sin(t * 28.0 + a * 3.0) * 0.0012;
      p.z += ridge;
      positions.push(p.x, p.y, p.z);
      uvs.push(t, j / segRad);
    }
  }

  const row = segRad + 1;
  for (let i = 0; i < segLen; i++) {
    for (let j = 0; j < segRad; j++) {
      const a = i * row + j;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  paintVertexColor(g, (c, x, y, z, nx, ny) => {
    c.set("#19100c").lerp(new THREE.Color("#2c1b14"), clamp(ny * 0.5 + 0.4, 0, 1) * 0.35);
  });
  return g;
}

// ---------------------------------------------------------------------------
// 4. Build Sculpted Lips ("Mouth") with 4 Expressive Morph Targets
//    targetNames: ["smile", "open", "smirk", "pout"]
// ---------------------------------------------------------------------------
function buildMouthWithMorphs() {
  // Parametric closed lip loop:
  // u in [0, 1): 0 = right corner (-X), 0.25 = upper center, 0.5 = left corner (+X), 0.75 = lower center
  const segU = 44;
  const segV = 16;

  function evalLipVertex(u, v, expr = "base") {
    const theta = u * Math.PI * 2; // 0 = -X, PI/2 = upper, PI = +X, 3PI/2 = lower
    const isUpper = Math.sin(theta) >= 0;
    const h = -Math.cos(theta); // -1 at right corner (-X), +1 at left corner (+X)
    const arch = Math.sin(theta); // +1 top center, -1 bottom center, 0 at corners
    const absArch = Math.abs(arch);
    const cornerProximity = 1.0 - absArch; // 1 at corners, 0 at center
    const centerBell = Math.pow(absArch, 0.75);

    // Base mouth dimensions (local to Mouth node at [0, 0.112, 0.304])
    const halfWidth = 0.086;
    let cx = h * halfWidth;

    // Cupid's bow on upper lip, lush gentle arc on lower lip
    const cupidDip = isUpper ? -gauss(h / 0.18, 1.0) * 0.0055 + gauss((Math.abs(h) - 0.24) / 0.18, 1.0) * 0.0045 : 0;
    let cy = isUpper
      ? 0.002 + centerBell * 0.0115 + cupidDip
      : -0.002 - centerBell * 0.0145;

    // Wrap mouth curve around cylindrical face contour
    let cz = 0.016 * (1.0 - h * h * 0.95) - h * h * 0.022;
    // Upper lip protrudes slightly more in center
    cz += isUpper ? centerBell * 0.005 : centerBell * 0.003;

    // Cross-section thickness (fuller in center, tapers neatly to corners)
    const baseThickY = (isUpper ? 0.0145 : 0.0175) * (0.34 + 0.66 * Math.pow(absArch, 0.65));
    const baseThickZ = (isUpper ? 0.0155 : 0.0170) * (0.36 + 0.64 * Math.pow(absArch, 0.65));
    let thickY = baseThickY;
    let thickZ = baseThickZ;

    // Apply expressive morph offsets cleanly!
    if (expr === "smile") {
      // Wide, warm upward-curving corners + subtle open cheerful grin
      cx *= 1.24;
      cy += Math.pow(cornerProximity, 1.2) * 0.030;
      cz -= Math.pow(cornerProximity, 1.3) * 0.016;
      if (isUpper) {
        cy += centerBell * 0.010;
      } else {
        cy -= centerBell * 0.011;
      }
      thickY *= 0.92;
    } else if (expr === "open") {
      // Surprised "O" / open jaw drop
      cx *= 0.84;
      if (isUpper) {
        cy += centerBell * 0.016 + 0.004;
        cz += centerBell * 0.008;
      } else {
        cy -= centerBell * 0.056 + cornerProximity * 0.010;
        cz -= centerBell * 0.008;
      }
      thickY *= 1.05;
    } else if (expr === "smirk") {
      // Asymmetric cheeky smile: character's left (+X, h > 0) sweeps high up & back!
      const leftLift = smoothstep(-0.15, 1.0, h);
      const rightRelax = smoothstep(0.15, -1.0, h);
      cx += leftLift * 0.020 - rightRelax * 0.004;
      cy += leftLift * leftLift * 0.036 - rightRelax * 0.006;
      cz -= leftLift * leftLift * 0.014;
      if (!isUpper) {
        cy += leftLift * 0.006;
      }
    } else if (expr === "pout") {
      // Cute pushed-forward rounded lips
      cx *= 0.72;
      cz += 0.028 * (0.55 + 0.45 * centerBell);
      if (isUpper) {
        cy += centerBell * 0.005;
      } else {
        cy -= centerBell * 0.006;
      }
      thickY *= 1.24;
      thickZ *= 1.26;
    }

    // Cross-section angle phi around lip tube
    const phi = v * Math.PI * 2;
    // Outward normal of lip tube in Y-Z plane (rotated slightly by horizontal wrap)
    const dirY = (isUpper ? 1 : -1) * Math.sin(phi);
    const dirZ = Math.cos(phi);

    // Subtle lip fullness ridge on outer front
    const x = cx + h * dirZ * thickZ * 0.25;
    const y = cy + dirY * thickY;
    const z = cz + dirZ * thickZ;

    return [x, y, z];
  }

  function buildLipState(expr) {
    const positions = [];
    const uvs = [];
    const indices = [];

    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      for (let iv = 0; iv <= segV; iv++) {
        const v = iv / segV;
        const [x, y, z] = evalLipVertex(u, v, expr);
        positions.push(x, y, z);
        uvs.push(u, v);
      }
    }

    const row = segV + 1;
    for (let iu = 0; iu < segU; iu++) {
      for (let iv = 0; iv < segV; iv++) {
        const a = iu * row + iv;
        const b = a + 1;
        const c = a + row;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }

  const baseGeo = buildLipState("base");
  paintVertexColor(baseGeo, (c, x, y, z, nx, ny) => {
    // Rich natural warm rose-brown lips (matches Lucky's portrait)
    const baseLip = new THREE.Color("#b4685c");
    const upperShade = new THREE.Color("#9d5449");
    const lowerHighlight = new THREE.Color("#c97c6e");
    c.copy(baseLip);
    if (y > 0.002) {
      c.lerp(upperShade, 0.35);
    } else {
      c.lerp(lowerHighlight, clamp(ny * 0.5 + 0.3, 0, 1) * 0.35);
    }
    // Slight darker seam right where lips meet
    const crease = gauss(y / 0.006, 1.0) * smoothstep(0.015, -0.005, z);
    c.lerp(new THREE.Color("#6e3630"), clamp(crease * 0.5, 0, 0.5));
  });

  const basePos = baseGeo.getAttribute("position").array;
  const baseNorm = baseGeo.getAttribute("normal").array;

  const targetNames = ["smile", "open", "smirk", "pout"];
  const morphTargets = targetNames.map((name) => {
    const stateGeo = buildLipState(name);
    const sPos = stateGeo.getAttribute("position").array;
    const sNorm = stateGeo.getAttribute("normal").array;

    const positionDelta = new Float32Array(basePos.length);
    const normalDelta = new Float32Array(baseNorm.length);
    for (let i = 0; i < basePos.length; i++) {
      positionDelta[i] = sPos[i] - basePos[i];
      normalDelta[i] = sNorm[i] - baseNorm[i];
    }
    stateGeo.dispose();
    return { name, positionDelta, normalDelta };
  });

  return { baseGeo, targetNames, morphTargets };
}

// ---------------------------------------------------------------------------
// 5. Build Facial Hair (Thin Mustache + Soul Patch + Chin Goatee)
// ---------------------------------------------------------------------------
function buildFacialHair() {
  const parts = [];

  // 5a. Thin sculpted mustache curving neatly above upper lip and tapering down corners
  for (const side of [-1, 1]) {
    const pts = [];
    const steps = 10;
    for (let i = 0; i < steps; i++) {
      const t = i / (steps - 1); // 0 = philtrum center .. 1 = outer corner droop
      const fx = side * (0.006 + t * 0.098);
      const fy = 0.160 - Math.pow(t, 1.55) * 0.044;
      const { point, normal } = sampleFrontFace(fx, fy);
      pts.push(point.addScaledVector(normal, 0.0055));
    }
    const curve = new THREE.CatmullRomCurve3(pts);

    // Tapered organic mustache ribbon
    const segLen = 16;
    const segRad = 8;
    const frames = curve.computeFrenetFrames(segLen, false);
    const positions = [];
    const uvs = [];
    const indices = [];

    for (let i = 0; i <= segLen; i++) {
      const t = i / segLen;
      const center = curve.getPointAt(t);
      const N = frames.normals[i];
      const B = frames.binormals[i];
      const taper = smoothstep(0.0, 0.18, t) * (1.0 - smoothstep(0.58, 1.0, t) * 0.72);
      const r1 = 0.0115 * (0.4 + 0.6 * taper);
      const r2 = 0.0072 * (0.4 + 0.6 * taper);
      for (let j = 0; j <= segRad; j++) {
        const a = (j / segRad) * Math.PI * 2;
        const p = center
          .clone()
          .addScaledVector(N, Math.cos(a) * r2)
          .addScaledVector(B, Math.sin(a) * r1);
        positions.push(p.x, p.y, p.z);
        uvs.push(t, j / segRad);
      }
    }
    const row = segRad + 1;
    for (let i = 0; i < segLen; i++) {
      for (let j = 0; j < segRad; j++) {
        const a = i * row + j;
        const b = a + 1;
        const c = a + row;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
    const mg = new THREE.BufferGeometry();
    mg.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    mg.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    mg.setIndex(indices);
    mg.computeVertexNormals();
    parts.push(mg);
  }

  // 5b. Small soul patch right beneath center of lower lip
  const soulPos = sampleFrontFace(0, 0.068);
  const soul = new THREE.SphereGeometry(0.022, 12, 10);
  soul.scale(1.15, 0.72, 0.45);
  soul.translate(
    soulPos.point.x + soulPos.normal.x * 0.002,
    soulPos.point.y + soulPos.normal.y * 0.002,
    soulPos.point.z + soulPos.normal.z * 0.002,
  );
  parts.push(soul);

  // 5c. Chin goatee beard along jaw-chin (layered sculpted tufts conforming to chin)
  const rng = mulberry32(1337);
  // Base sculpted goatee pad hugging lower chin
  const goateeBase = createConformedDecal({
    centerX: 0,
    centerY: 0.002,
    width: 0.195,
    height: 0.072,
    offset: 0.005,
    segX: 14,
    segY: 8,
  });
  // Curve edges of goatee into a crisp rounded chin crescent
  const gp = goateeBase.getAttribute("position");
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i);
    const y = gp.getY(i);
    const z = gp.getZ(i);
    const u = x / 0.098;
    const archLift = u * u * 0.022;
    gp.setXYZ(i, x, y + archLift, z);
  }
  goateeBase.computeVertexNormals();
  parts.push(goateeBase);

  // Add 17 sculpted organic goatee tufts hugging the chin curve for rich volume
  for (let i = 0; i < 17; i++) {
    const t = (i / 16) * 2 - 1; // -1 .. +1
    const gx = t * 0.098;
    const gy = -0.012 + t * t * 0.032 + (rng() - 0.5) * 0.010;
    const { point, normal } = sampleFrontFace(gx, gy);
    const tuft = new THREE.SphereGeometry(0.022 * (1.0 - Math.abs(t) * 0.34), 10, 8);
    tuft.scale(1.15, 0.92, 0.62);
    tuft.translate(
      point.x + normal.x * 0.002,
      point.y + normal.y * 0.002 - 0.003,
      point.z + normal.z * 0.002,
    );
    parts.push(tuft);
  }

  const merged = mergeList(parts);
  paintVertexColor(merged, (c, x, y, z, nx, ny) => {
    c.set("#170d0a").lerp(new THREE.Color("#2a1913"), clamp(ny * 0.5 + 0.4, 0, 1) * 0.35);
  });
  return merged;
}

// ---------------------------------------------------------------------------
// 6. Build Signature Voluminous Curly Hair ("Hair")
//    Inner skull-cap + ~128 layered spiral coil ringlets & tori + hero bangs
// ---------------------------------------------------------------------------
function buildCurlyHair() {
  const rng = mulberry32(42069);
  const parts = [];

  // 6a. Sculpted inner dark skull-cap / volume core (prevents any bald gaps from all angles)
  const cap = new THREE.SphereGeometry(0.415, 30, 24);
  const cp = cap.getAttribute("position");
  for (let i = 0; i < cp.count; i++) {
    let x = cp.getX(i);
    let y = cp.getY(i);
    let z = cp.getZ(i);

    // Sculpt cap to cover top, back, and sides behind ears while staying clear of the face
    const nx = x / 0.415;
    const ny = y / 0.415;
    const nz = z / 0.415;

    // Pull front-lower cap smoothly inward so it stays inside the forehead/temples
    const faceZone = smoothstep(0.10, 0.65, nz) * smoothstep(0.55, -0.35, ny);
    const scaleX = 1.06 - faceZone * 0.30;
    const scaleY = 0.96 - faceZone * 0.12;
    const scaleZ = 1.05 - faceZone * 0.46;

    // Gentle organic lumpy volume so inner mass reads as dense curls
    const lump =
      (Math.sin(nx * 9.0 + ny * 7.0) + Math.cos(nz * 8.0 - nx * 6.0)) * 0.012;

    x = x * scaleX + nx * lump;
    y = y * scaleY + ny * lump + 0.52;
    z = z * scaleZ + nz * lump - 0.075;

    // Trim very bottom of back neck cleanly
    if (y < 0.14) y = 0.14 + (y - 0.14) * 0.25;
    cp.setXYZ(i, x, y, z);
  }
  cap.computeVertexNormals();
  paintVertexColor(cap, (c) => c.set("#130a07"));
  parts.push(cap);

  // Helper: create a 3D helical spring curl ringlet (low-poly smooth, unmistakable ringlet!)
  function createSpiralCurl({
    pos,
    normal,
    coilRadius = 0.056,
    tubeRadius = 0.025,
    turns = 1.35,
    length = 0.088,
    colorSeed = 0.5,
  }) {
    const curvePts = [];
    const steps = 11;
    const startAngle = rng() * Math.PI * 2;
    const hand = rng() > 0.5 ? 1 : -1;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const a = startAngle + hand * t * turns * Math.PI * 2;
      const r = coilRadius * (0.78 + 0.35 * Math.sin(t * Math.PI));
      const lx = Math.cos(a) * r;
      const lz = Math.sin(a) * r;
      const ly = (t - 0.5) * length;
      curvePts.push(new THREE.Vector3(lx, ly, lz));
    }
    const curve = new THREE.CatmullRomCurve3(curvePts);
    const tube = new THREE.TubeGeometry(curve, 14, tubeRadius, 7, false);

    // Orient spiral loosely outward/tangentially along head surface with organic curl tilt
    const up = new THREE.Vector3(0, 1, 0);
    const dir = normal.clone().normalize();
    const tiltAxis = new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize();
    dir.applyAxisAngle(tiltAxis, (rng() - 0.5) * 1.15).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(up, dir);
    tube.applyQuaternion(q);
    tube.translate(pos.x, pos.y, pos.z);

    // Vertex color variation: deep espresso core -> warm dark chestnut highlights on outer crest
    const darkCol = new THREE.Color("#120a08");
    const midCol = new THREE.Color("#26150f");
    const warmCol = new THREE.Color("#3b2116");
    paintVertexColor(tube, (c, vx, vy, vz, vnx, vny) => {
      const distOut = clamp((Math.hypot(vx, vy - 0.45, vz + 0.05) - 0.34) / 0.28, 0, 1);
      const topCatch = clamp(vny * 0.5 + 0.4, 0, 1);
      const shade = clamp(distOut * 0.65 + topCatch * 0.3 + (colorSeed - 0.5) * 0.25, 0, 1);
      c.copy(darkCol).lerp(midCol, smoothstep(0.0, 0.55, shade));
      c.lerp(warmCol, smoothstep(0.55, 1.0, shade) * 0.72);
    });
    return tube;
  }

  // Helper: squashed organic ringlet torus for dense mid-layer curls
  function createRingletTorus({ pos, normal, radius = 0.055, tube = 0.026, colorSeed = 0.5 }) {
    const geo = new THREE.TorusGeometry(radius, tube, 7, 13);
    const p = geo.getAttribute("position");
    const phase = rng() * Math.PI * 2;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      const wobble = 1.0 + Math.sin(x * 24 + y * 18 + phase) * 0.12;
      p.setXYZ(i, x * wobble, y * wobble * 0.92, z * 1.15);
    }
    geo.computeVertexNormals();

    const q = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 0, 1),
      normal.clone().normalize(),
    );
    geo.applyQuaternion(q);
    geo.rotateX((rng() - 0.5) * 0.9);
    geo.rotateY((rng() - 0.5) * 0.9);
    geo.translate(pos.x, pos.y, pos.z);

    const darkCol = new THREE.Color("#140b08");
    const warmCol = new THREE.Color("#331c13");
    paintVertexColor(geo, (c, vx, vy, vz, vnx, vny) => {
      const lift = clamp(vny * 0.45 + 0.35 + (colorSeed - 0.5) * 0.2, 0, 1);
      c.copy(darkCol).lerp(warmCol, lift * 0.75);
    });
    return geo;
  }

  // 6b. Golden-angle Fibonacci distribution for lush rounded curly afro/crown halo (~86 spiral coils)
  const haloCenter = new THREE.Vector3(0, 0.56, -0.055);
  const haloCount = 112;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));

  for (let i = 0; i < haloCount; i++) {
    const yNorm = 1 - (i / (haloCount - 1)) * 1.72; // +1 (top crown) down to -0.72 (below ears / nape)
    const rRing = Math.sqrt(Math.max(0.01, 1 - yNorm * yNorm));
    const theta = goldenAngle * i;
    const dx = Math.cos(theta) * rRing;
    const dz = Math.sin(theta) * rRing;

    // Exclude the open front face window (eyes, nose, cheeks, mouth, chin)
    const inFaceWindow =
      dz > 0.22 &&
      yNorm < 0.46 &&
      Math.abs(dx) < 0.78;
    if (inFaceWindow) continue;

    // Exclude lower front jaw/neck area
    if (yNorm < -0.18 && dz > -0.15 && Math.abs(dx) < 0.72) continue;

    // Big rounded curly volume (wider at sides & crown like the portrait!)
    const sideFullness = 1.0 + smoothstep(-0.35, 0.45, yNorm) * 0.10;
    const rx = 0.495 * sideFullness;
    const ry = 0.455;
    const rz = 0.465;

    // Slight organic jitter in shell depth for lush layered silhouette
    const jitter = 0.90 + rng() * 0.19;
    const pos = new THREE.Vector3(
      haloCenter.x + dx * rx * jitter,
      haloCenter.y + yNorm * ry * jitter,
      haloCenter.z + dz * rz * jitter,
    );
    const normal = new THREE.Vector3(dx, yNorm, dz).normalize();

    if (i % 4 === 0) {
      parts.push(
        createRingletTorus({
          pos: pos.clone().addScaledVector(normal, -0.03),
          normal,
          radius: 0.056 + rng() * 0.022,
          tube: 0.028 + rng() * 0.008,
          colorSeed: rng(),
        }),
      );
    } else {
      parts.push(
        createSpiralCurl({
          pos,
          normal,
          coilRadius: 0.052 + rng() * 0.024,
          tubeRadius: 0.024 + rng() * 0.008,
          turns: 1.2 + rng() * 0.45,
          length: 0.082 + rng() * 0.042,
          colorSeed: rng(),
        }),
      );
    }
  }

  // 6c. Dense inner crown puff/ringlet layer (22 tori) to guarantee plush fullness
  for (let i = 0; i < 22; i++) {
    const yNorm = 0.95 - (i / 21) * 1.15;
    const rRing = Math.sqrt(Math.max(0.01, 1 - yNorm * yNorm));
    const theta = goldenAngle * (i + 37);
    const dx = Math.cos(theta) * rRing;
    const dz = Math.sin(theta) * rRing;
    if (dz > 0.35 && yNorm < 0.42) continue;

    const pos = new THREE.Vector3(
      haloCenter.x + dx * 0.42,
      haloCenter.y + yNorm * 0.38,
      haloCenter.z + dz * 0.40,
    );
    parts.push(
      createRingletTorus({
        pos,
        normal: new THREE.Vector3(dx, yNorm, dz).normalize(),
        radius: 0.058 + rng() * 0.016,
        tube: 0.030,
        colorSeed: rng() * 0.6,
      }),
    );
  }

  // 6d. Curated Hero Forehead Bangs & Ear-Framing Side Curls (signature portrait silhouette!)
  const heroCurls = [
    // Forehead fringe curls dipping gracefully over brow line (heavier on viewer's left = -X)
    { p: [-0.24, 0.56, 0.25], n: [-0.35, 0.25, 0.88], r: 0.056, t: 0.025, len: 0.095 },
    { p: [-0.15, 0.54, 0.31], n: [-0.2, 0.15, 0.95], r: 0.054, t: 0.024, len: 0.092 },
    { p: [-0.07, 0.58, 0.33], n: [-0.1, 0.22, 0.96], r: 0.056, t: 0.025, len: 0.095 },
    { p: [0.02, 0.61, 0.33], n: [0.05, 0.30, 0.95], r: 0.052, t: 0.024, len: 0.088 },
    { p: [0.11, 0.56, 0.31], n: [0.18, 0.18, 0.96], r: 0.052, t: 0.023, len: 0.090 },
    { p: [0.21, 0.55, 0.26], n: [0.35, 0.22, 0.90], r: 0.054, t: 0.024, len: 0.092 },
    // Lower wispy forehead curl dipping near upper brows (just like portrait!)
    { p: [-0.18, 0.49, 0.32], n: [-0.25, -0.1, 0.96], r: 0.040, t: 0.018, len: 0.072 },
    { p: [-0.04, 0.53, 0.34], n: [-0.05, -0.05, 0.98], r: 0.042, t: 0.018, len: 0.072 },
    { p: [0.16, 0.50, 0.31], n: [0.25, -0.05, 0.95], r: 0.040, t: 0.018, len: 0.070 },
    // Upper forehead crown overhang for dramatic afro silhouette
    { p: [-0.26, 0.72, 0.22], n: [-0.4, 0.65, 0.62], r: 0.062, t: 0.028, len: 0.105 },
    { p: [-0.10, 0.78, 0.25], n: [-0.12, 0.75, 0.65], r: 0.064, t: 0.028, len: 0.105 },
    { p: [0.08, 0.79, 0.24], n: [0.12, 0.76, 0.64], r: 0.062, t: 0.028, len: 0.105 },
    { p: [0.24, 0.73, 0.21], n: [0.38, 0.66, 0.63], r: 0.060, t: 0.028, len: 0.100 },
    // Temple & ear-framing side curls (staying cleanly beside/behind ears so stud earrings shine!)
    { p: [-0.36, 0.44, 0.14], n: [-0.85, 0.12, 0.50], r: 0.052, t: 0.023, len: 0.088 },
    { p: [0.36, 0.44, 0.14], n: [0.85, 0.12, 0.50], r: 0.052, t: 0.023, len: 0.088 },
    { p: [-0.41, 0.34, -0.07], n: [-0.95, 0.0, -0.25], r: 0.052, t: 0.024, len: 0.090 },
    { p: [0.41, 0.34, -0.07], n: [0.95, 0.0, -0.25], r: 0.052, t: 0.024, len: 0.090 },
    { p: [-0.36, 0.18, -0.10], n: [-0.88, -0.25, -0.38], r: 0.044, t: 0.020, len: 0.075 },
    { p: [0.36, 0.18, -0.10], n: [0.88, -0.25, -0.38], r: 0.044, t: 0.020, len: 0.075 },
  ];

  for (const hc of heroCurls) {
    parts.push(
      createSpiralCurl({
        pos: new THREE.Vector3(...hc.p),
        normal: new THREE.Vector3(...hc.n),
        coilRadius: hc.r,
        tubeRadius: hc.t,
        turns: 1.35,
        length: hc.len,
        colorSeed: 0.72,
      }),
    );
  }

  return mergeList(parts);
}

// ---------------------------------------------------------------------------
// 7. Assemble & Write GLB via @gltf-transform/core
// ---------------------------------------------------------------------------
async function main() {
  ensureTextures();

  console.log("Building stylized 3D bust geometry for Lucky Sain...");
  const torso = buildTorsoGeometries();
  const headData = buildHeadAndEars();
  const eyeParts = buildEyeballParts();
  const lidL = buildUpperEyelid(1);
  const lidR = buildUpperEyelid(-1);
  const lowerLidGeo = buildLowerEyelid();
  const browL = buildEyebrow(1);
  const browR = buildEyebrow(-1);
  const mouthData = buildMouthWithMorphs();
  const facialHair = buildFacialHair();
  const hairGeo = buildCurlyHair();

  // Conformed bandage across nose bridge (aspect ~1.9:1 matching 128x128 centered plaster)
  const bandageGeo = createConformedDecal({
    centerX: 0,
    centerY: 0.300,
    width: 0.188,
    height: 0.170, // plaster occupies middle 47% vertically inside 128x128 PNG
    offset: 0.0055,
    tilt: -0.02,
    segX: 16,
    segY: 8,
  });

  // Conformed cheek stickers (5 app icons matching lucky-portrait.png!)
  // Character's right cheek (-X, viewer's left): Figma (top) + Pr (bottom)
  const stickerFigmaGeo = createConformedDecal({
    centerX: -0.205,
    centerY: 0.232,
    width: 0.068,
    height: 0.068,
    offset: 0.0052,
    tilt: 0.08,
    segX: 6,
    segY: 6,
  });
  const stickerPrGeo = createConformedDecal({
    centerX: -0.188,
    centerY: 0.158,
    width: 0.064,
    height: 0.064,
    offset: 0.0052,
    tilt: 0.10,
    segX: 6,
    segY: 6,
  });

  // Character's left cheek (+X, viewer's right): Ae (top) + Claude (mid) + Antigravity (bottom)
  const stickerAeGeo = createConformedDecal({
    centerX: 0.208,
    centerY: 0.250,
    width: 0.062,
    height: 0.062,
    offset: 0.0052,
    tilt: -0.08,
    segX: 6,
    segY: 6,
  });
  const stickerClaudeGeo = createConformedDecal({
    centerX: 0.204,
    centerY: 0.186,
    width: 0.060,
    height: 0.060,
    offset: 0.0052,
    tilt: -0.04,
    segX: 6,
    segY: 6,
  });
  const stickerAgGeo = createConformedDecal({
    centerX: 0.190,
    centerY: 0.122,
    width: 0.062,
    height: 0.062,
    offset: 0.0052,
    tilt: -0.09,
    segX: 6,
    segY: 6,
  });

  // Soft conformed blush discs (slightly closer to skin than stickers)
  const blushLGeo = createConformedDecal({
    centerX: 0.165,
    centerY: 0.215,
    width: 0.165,
    height: 0.125,
    offset: 0.0032,
    tilt: -0.06,
    segX: 8,
    segY: 6,
  });
  const blushRGeo = createConformedDecal({
    centerX: -0.165,
    centerY: 0.215,
    width: 0.165,
    height: 0.125,
    offset: 0.0032,
    tilt: 0.06,
    segX: 8,
    segY: 6,
  });

  // --- Create glTF Document ---
  const doc = new Document();
  doc.getRoot().getAsset().generator = "lucky-portfolio procedural character builder";
  const buffer = doc.createBuffer("CharacterBuffer");
  const scene = doc.createScene("Scene");

  // Helper to embed PNG texture
  function loadTexture(filename, name) {
    const bytes = fs.readFileSync(path.join(TEX_DIR, filename));
    return doc
      .createTexture(name)
      .setImage(new Uint8Array(bytes))
      .setMimeType("image/png");
  }

  const texBandage = loadTexture("bandage.png", "BandageTex");
  const texFigma = loadTexture("sticker-figma.png", "FigmaTex");
  const texPr = loadTexture("sticker-pr.png", "PrTex");
  const texAe = loadTexture("sticker-ae.png", "AeTex");
  const texClaude = loadTexture("sticker-claude.png", "ClaudeTex");
  const texAg = loadTexture("sticker-antigravity.png", "AntigravityTex");
  const texBlush = loadTexture("blush.png", "BlushTex");

  // --- PBR Materials ---
  const matShirt = doc
    .createMaterial("ShirtMat")
    .setBaseColorFactor([1, 1, 1, 1]) // driven by rich vertex colors
    .setRoughnessFactor(0.84)
    .setMetallicFactor(0.03);

  const matSkin = doc
    .createMaterial("SkinMat")
    .setBaseColorFactor([1, 1, 1, 1]) // driven by warm vertex colors
    .setRoughnessFactor(0.60)
    .setMetallicFactor(0.02);

  const matGold = doc
    .createMaterial("GoldChainMat")
    .setBaseColorFactor([...hexToLinearRGB("#e6b64c"), 1])
    .setRoughnessFactor(0.22)
    .setMetallicFactor(0.94);

  const matSilver = doc
    .createMaterial("SilverStudMat")
    .setBaseColorFactor([...hexToLinearRGB("#eef2fa"), 1])
    .setRoughnessFactor(0.12)
    .setMetallicFactor(0.96);

  const matHair = doc
    .createMaterial("HairMat")
    .setBaseColorFactor([1, 1, 1, 1]) // rich dark-brown vertex color range
    .setRoughnessFactor(0.56)
    .setMetallicFactor(0.04);

  const matFacialHair = doc
    .createMaterial("FacialHairMat")
    .setBaseColorFactor([1, 1, 1, 1])
    .setRoughnessFactor(0.70)
    .setMetallicFactor(0.02);

  const matSclera = doc
    .createMaterial("ScleraMat")
    .setBaseColorFactor([1, 1, 1, 1])
    .setRoughnessFactor(0.14)
    .setMetallicFactor(0.0);

  const matIris = doc
    .createMaterial("IrisMat")
    .setBaseColorFactor([1, 1, 1, 1])
    .setRoughnessFactor(0.09)
    .setMetallicFactor(0.02);

  const matPupil = doc
    .createMaterial("PupilMat")
    .setBaseColorFactor([1, 1, 1, 1])
    .setRoughnessFactor(0.05)
    .setMetallicFactor(0.02);

  const matHighlight = doc
    .createMaterial("CatchlightMat")
    .setBaseColorFactor([1, 1, 1, 1])
    .setEmissiveFactor([0.75, 0.75, 0.78])
    .setRoughnessFactor(0.05)
    .setMetallicFactor(0.0);

  const matLips = doc
    .createMaterial("LipsMat")
    .setBaseColorFactor([1, 1, 1, 1])
    .setRoughnessFactor(0.46)
    .setMetallicFactor(0.02);

  const matMouthCavity = doc
    .createMaterial("MouthCavityMat")
    .setBaseColorFactor([1, 1, 1, 1])
    .setRoughnessFactor(0.92)
    .setMetallicFactor(0.0);

  const matTeeth = doc
    .createMaterial("TeethMat")
    .setBaseColorFactor([1, 1, 1, 1])
    .setRoughnessFactor(0.28)
    .setMetallicFactor(0.0);

  function makeDecalMat(name, texture, roughness = 0.48) {
    return doc
      .createMaterial(name)
      .setBaseColorTexture(texture)
      .setBaseColorFactor([1, 1, 1, 1])
      .setAlphaMode("BLEND")
      .setRoughnessFactor(roughness)
      .setMetallicFactor(0.02);
  }

  const matBandage = makeDecalMat("BandageMat", texBandage, 0.78);
  const matFigma = makeDecalMat("StickerFigmaMat", texFigma, 0.42);
  const matPr = makeDecalMat("StickerPrMat", texPr, 0.38);
  const matAe = makeDecalMat("StickerAeMat", texAe, 0.38);
  const matClaude = makeDecalMat("StickerClaudeMat", texClaude, 0.42);
  const matAg = makeDecalMat("StickerAntigravityMat", texAg, 0.38);

  // Required Blush material: named "Blush", soft pink #ff7aa8, initial opacity 0
  const matBlush = doc
    .createMaterial("Blush")
    .setBaseColorTexture(texBlush)
    .setBaseColorFactor([...hexToLinearRGB("#ff7aa8"), 0.0])
    .setAlphaMode("BLEND")
    .setRoughnessFactor(0.90)
    .setMetallicFactor(0.0);

  // --- Track total triangle count ---
  let totalTriangles = 0;
  function makeMesh(name, pairs, extras = null) {
    const mesh = doc.createMesh(name);
    for (const item of pairs) {
      totalTriangles += countTriangles(item.geo);
      const prim = geometryToPrimitive(
        doc,
        buffer,
        item.geo,
        item.mat,
        item.morphTargets || null,
      );
      mesh.addPrimitive(prim);
    }
    if (extras) mesh.setExtras(extras);
    return mesh;
  }

  // --- Build Node Hierarchy ---
  const rootNode = doc.createNode("Character");
  scene.addChild(rootNode);

  // Torso node (t-shirt, neck, gold chain)
  const torsoNode = doc.createNode("Torso").setMesh(
    makeMesh("TorsoMesh", [
      { geo: torso.shirt, mat: matShirt },
      { geo: torso.neck, mat: matSkin },
      { geo: torso.chain, mat: matGold },
    ]),
  );
  rootNode.addChild(torsoNode);

  // Head pivot placed at top of neck [0, 0.90, -0.01]
  const headNode = doc
    .createNode("Head")
    .setTranslation([0, 0.90, -0.01])
    .setMesh(
      makeMesh("HeadMesh", [
        { geo: headData.head, mat: matSkin },
        { geo: headData.studs, mat: matSilver },
        { geo: headData.mouthCavity, mat: matMouthCavity },
        { geo: headData.teeth, mat: matTeeth },
        { geo: facialHair, mat: matFacialHair },
      ]),
    );
  rootNode.addChild(headNode);

  // Bandage & cheek stickers attached to Head
  headNode.addChild(
    doc.createNode("NoseBandage").setMesh(
      makeMesh("NoseBandageMesh", [{ geo: bandageGeo, mat: matBandage }]),
    ),
  );
  headNode.addChild(
    doc.createNode("Sticker_Figma").setMesh(
      makeMesh("StickerFigmaMesh", [{ geo: stickerFigmaGeo, mat: matFigma }]),
    ),
  );
  headNode.addChild(
    doc.createNode("Sticker_Pr").setMesh(
      makeMesh("StickerPrMesh", [{ geo: stickerPrGeo, mat: matPr }]),
    ),
  );
  headNode.addChild(
    doc.createNode("Sticker_Ae").setMesh(
      makeMesh("StickerAeMesh", [{ geo: stickerAeGeo, mat: matAe }]),
    ),
  );
  headNode.addChild(
    doc.createNode("Sticker_Claude").setMesh(
      makeMesh("StickerClaudeMesh", [{ geo: stickerClaudeGeo, mat: matClaude }]),
    ),
  );
  headNode.addChild(
    doc.createNode("Sticker_Antigravity").setMesh(
      makeMesh("StickerAntigravityMesh", [{ geo: stickerAgGeo, mat: matAg }]),
    ),
  );

  // Blush_L (+X) and Blush_R (-X)
  headNode.addChild(
    doc.createNode("Blush_L").setMesh(
      makeMesh("Blush_L", [{ geo: blushLGeo, mat: matBlush }]),
    ),
  );
  headNode.addChild(
    doc.createNode("Blush_R").setMesh(
      makeMesh("Blush_R", [{ geo: blushRGeo, mat: matBlush }]),
    ),
  );

  // Shared Eyeball mesh (sclera + iris + pupil + specular catchlights)
  const eyeballMesh = makeMesh("EyeballMesh", [
    { geo: eyeParts.sclera, mat: matSclera },
    { geo: eyeParts.iris, mat: matIris },
    { geo: eyeParts.pupil, mat: matPupil },
    { geo: eyeParts.highlights, mat: matHighlight },
  ]);
  // Count second eye instance triangles explicitly? It's instanced mesh, only stored once in GLB,
  // but rendered twice; track rendered tris accurately in report!
  const singleEyeTris =
    countTriangles(eyeParts.sclera) +
    countTriangles(eyeParts.iris) +
    countTriangles(eyeParts.pupil) +
    countTriangles(eyeParts.highlights);

  const eyeLNode = doc
    .createNode("Eye_L")
    .setTranslation([EYE_X, EYE_Y, EYE_Z])
    .setMesh(eyeballMesh);
  const eyeRNode = doc
    .createNode("Eye_R")
    .setTranslation([-EYE_X, EYE_Y, EYE_Z])
    .setMesh(eyeballMesh);
  headNode.addChild(eyeLNode);
  headNode.addChild(eyeRNode);

  // Upper Eyelids pivoted at exact eyeball centers
  const lidLNode = doc
    .createNode("Lid_L")
    .setTranslation([EYE_X, EYE_Y, EYE_Z])
    .setMesh(
      makeMesh("LidLMesh", [
        { geo: lidL.lidSkin, mat: matSkin },
        { geo: lidL.lash, mat: matFacialHair },
      ]),
    );
  const lidRNode = doc
    .createNode("Lid_R")
    .setTranslation([-EYE_X, EYE_Y, EYE_Z])
    .setMesh(
      makeMesh("LidRMesh", [
        { geo: lidR.lidSkin, mat: matSkin },
        { geo: lidR.lash, mat: matFacialHair },
      ]),
    );
  headNode.addChild(lidLNode);
  headNode.addChild(lidRNode);

  // Lower Eyelids pivoted at exact eyeball centers
  const lowerLidMesh = makeMesh("LowerLidMesh", [{ geo: lowerLidGeo, mat: matSkin }]);
  const singleLowerLidTris = countTriangles(lowerLidGeo);
  const lowerLidLNode = doc
    .createNode("LowerLid_L")
    .setTranslation([EYE_X, EYE_Y, EYE_Z])
    .setMesh(lowerLidMesh);
  const lowerLidRNode = doc
    .createNode("LowerLid_R")
    .setTranslation([-EYE_X, EYE_Y, EYE_Z])
    .setMesh(lowerLidMesh);
  headNode.addChild(lowerLidLNode);
  headNode.addChild(lowerLidRNode);

  // Eyebrows
  const browLNode = doc
    .createNode("Brow_L")
    .setTranslation([EYE_X, 0.436, 0.304])
    .setMesh(makeMesh("Brow_L", [{ geo: browL, mat: matFacialHair }]));
  const browRNode = doc
    .createNode("Brow_R")
    .setTranslation([-EYE_X, 0.436, 0.304])
    .setMesh(makeMesh("Brow_R", [{ geo: browR, mat: matFacialHair }]));
  headNode.addChild(browLNode);
  headNode.addChild(browRNode);

  // Mouth (single primitive so GLTFLoader creates a THREE.Mesh named "Mouth" directly!)
  const mouthMesh = makeMesh(
    "Mouth",
    [
      {
        geo: mouthData.baseGeo,
        mat: matLips,
        morphTargets: mouthData.morphTargets,
      },
    ],
    { targetNames: mouthData.targetNames },
  );
  mouthMesh.setWeights([0, 0, 0, 0]);
  const mouthNode = doc
    .createNode("Mouth")
    .setTranslation([0, 0.112, 0.304])
    .setMesh(mouthMesh);
  headNode.addChild(mouthNode);

  // Signature Curly Hair
  const hairNode = doc
    .createNode("Hair")
    .setMesh(makeMesh("HairMesh", [{ geo: hairGeo, mat: matHair }]));
  headNode.addChild(hairNode);

  // --- Write GLB ---
  fs.mkdirSync(path.dirname(OUT_GLB), { recursive: true });
  const io = new NodeIO();
  const glbBytes = await io.writeBinary(doc);
  fs.writeFileSync(OUT_GLB, glbBytes);

  const renderedTriangles = Math.round(
    totalTriangles + singleEyeTris + singleLowerLidTris,
  );
  const sizeKB = (glbBytes.byteLength / 1024).toFixed(1);
  const sizeMB = (glbBytes.byteLength / (1024 * 1024)).toFixed(2);
  const nodeNames = doc.getRoot().listNodes().map((n) => n.getName());

  console.log("------------------------------------------------------------");
  console.log(`Wrote GLB: ${OUT_GLB}`);
  console.log(`File size: ${sizeKB} KB (${sizeMB} MB)`);
  console.log(`Triangles: ${renderedTriangles.toLocaleString()} rendered (${Math.round(totalTriangles).toLocaleString()} unique)`);
  console.log(`Nodes (${nodeNames.length}): ${nodeNames.join(", ")}`);
  console.log(`Mouth morph targets: ${mouthData.targetNames.join(", ")}`);
  console.log("------------------------------------------------------------");
}

main().catch((err) => {
  console.error("Failed to build character GLB:", err);
  process.exit(1);
});
