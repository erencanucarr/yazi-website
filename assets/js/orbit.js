/*!
 * orbit.js - the "Orbit" background of the yazi web UI, as a classic browser script.
 *
 * Vendored from ../yazi/web/src/lib/backgrounds/orbit.ts by tools/sync-orbit.cjs
 * (module.stripTypeScriptTypes, exports folded into an IIFE). Exposes
 * window.mountOrbit only; mounting is the page's own business.
 *
 * Do not edit by hand: edit the upstream file, run `node tools/sync-orbit.cjs`,
 * and commit both. Not part of the build or CI.
 *
 * The upstream file's own credits and notes follow.
 */
(function () {
'use strict';

/*!
 * orbit.ts - the "Orbit" background of the yazi web UI.
 *
 * Ported from orbit.js (the phase 0 prototype, /private/tmp/yazi-redesign/orbit.js): the
 * logo's flying-wing carrier at the centre, the logo's delta-wing drones revolving on tilted
 * orbit planes. One <canvas> (plus an optional front canvas for the near half). The engine is
 * unchanged; it is now an ES module with types, no window global.
 *
 *   const orbit = mountOrbit(container, { theme: 'dark', variant: 'hero' });
 *   orbit.setOptions({ theme: 'light' });
 *   orbit.stop();
 *
 * The loop is capped at 60 fps and does not run while the tab is hidden, the container is off
 * screen or has no size, or the user prefers reduced motion (which shows the still frame).
 * stop() removes the canvases, the observers and every listener. setOptions({ front }) attaches
 * (or, with null, detaches) the front canvas at any time, so one animation can serve two layers.
 *
 * setFleet(seats) turns the drones into a roster (behind a conversation they are its subagents,
 * lib/backgrounds/fleet.ts): a seat that becomes taken launches a drone from under the carrier, a
 * seat that empties sends its drone round the far side and back under the carrier. setFleet(null)
 * is the stock scene, which is all the new-chat hero and the Settings swatches ever show. A fleet's
 * drones and their trails are drawn into a canvas of their own (in the `over` element when one is
 * given), at ORBIT_FLEET_ALPHA: the carrier and the rings keep the ambient look, the drones read.
 *
 * No dependencies. Browser only: nothing touches window or document until mountOrbit runs.
 */

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

/** Seats a fleet can fill: the scene's eight drones, two per ring (lib/backgrounds/fleet.ts FLEET_CAP). */
const ORBIT_SEATS = 8;

/** The alpha an ambient scene is drawn at, relative to the hero: the legibility budget. The prototype used 0.25;
 *  the darkest light-theme hull facet at 0.25 sits just under the drifting colour's text contrast, so 0.2 (tests/backgrounds.test.ts). */
const ORBIT_AMBIENT_ALPHA = 0.2;

/** Where the ambient scene's carrier sits, 0..1 of its container: the middle of the conversation area (the container is
 *  the page's centre column, so it follows the sidebar and the right column), a little above half-way because the
 *  composer takes the bottom of the column. It sits behind the transcript there: the alpha above is what keeps text legible. */
const ORBIT_AMBIENT_CENTER                                     = { x: 0.5, y: 0.46 };
/** The hero's default place when no anchor is given (a Settings swatch). */
const HERO_CENTER                                     = { x: 0.5, y: 0.34 };

/** The alpha a fleet's drones are drawn at (the opacity of their own canvas): they are the conversation's subagents and
 *  have to read, where the carrier and the rings behind them stay at ORBIT_AMBIENT_ALPHA. Dark keeps the ambient value
 *  (white facets need no more); light takes twice it, with tones of its own (PALETTES.light.fleet). Nothing else of the
 *  scene is under a drone: its silhouette is cut out of the scene's canvas, so the two alphas never add up.
 *  tests/backgrounds.test.ts holds primary text contrast (AAA) over ORBIT_FLEET_PEAK_INK at this alpha. */
const ORBIT_FLEET_ALPHA                             = { dark: 0.2, light: 0.4 };

/** The strongest ink a fleet drone can put under text, per theme, before ORBIT_FLEET_ALPHA: its lit facet on dark,
 *  its darkest facet and its outline on light. */
const ORBIT_FLEET_PEAK_INK                             = { dark: '#ffffff', light: '#303339' };

/** The strongest ink the scene can put under text, per theme, before the alpha:
 *  a drone's lit facet on dark, the darkest hull facet on light. tests/backgrounds.test.ts holds text contrast against it. */
const ORBIT_PEAK_INK                             = { dark: '#ffffff', light: '#303339' };

  /* ------------------------------------------------------------------ *
   *  Art
   * ------------------------------------------------------------------ */

  /** The carrier wing, centred on its bounding box (556 x 234 units).
   *  [points, fill in logo.svg (light), fill in logo-dark.svg (dark)] */
  var CARRIER_W = 556;
  var CARRIER_FACETS = [
    ['-217.2,-35 -239.6,-15.7 -278.2,-99.7 -239.9,-116.8 -196.1,-43.1', '#5b626d', '#98a3b6'],
    ['-156.1,-27.4 -217.2,-35 -196.1,-43.1 -106.3,-50.5', '#545a64', '#8c96a7'],
    ['-151,-2.9 -156.1,-27.4 -106.3,-50.5 -95.4,-24.1', '#515761', '#8791a2'],
    ['-27.5,-35.4 -4.1,12.7 -18.5,-31.8', '#303339', '#50555f'],
    ['-60.7,-25.1 -95.4,-24.1 -27.5,-35.4', '#4a4f58', '#7b8493'],
    ['-156.1,-27.4 -219.8,27.6 -239.6,-15.7 -217.2,-35', '#606773', '#a0acc0'],
    ['-60.7,-25.1 -4.1,12.7 -27.5,-35.4', '#454a53', '#737b8a'],
    ['-60.7,-25.1 -151,-2.9 -95.4,-24.1', '#4c515b', '#7f8798'],
    ['-151,-2.9 -206.5,56.7 -219.8,27.6 -156.1,-27.4', '#606773', '#a0acc0'],
    ['-60.7,-25.1 -55.8,37.9 -4.1,12.7', '#474c55', '#767f8e'],
    ['-124.3,30.4 -151,-2.9 -60.7,-25.1', '#5f6571', '#9ea8bc'],
    ['-55.8,37.9 6.4,40.2 50.7,10.7 -4.1,12.7', '#525862', '#8993a3'],
    ['-124.3,30.4 -55.8,37.9 -60.7,-25.1', '#5e6470', '#9da7bb'],
    ['6.4,40.2 60,83.3 77.1,70.6 50.7,10.7', '#525862', '#8993a3'],
    ['-186.5,99.9 -206.5,56.7 -151,-2.9 -124.3,30.4', '#636a76', '#a5b1c5'],
    ['-55.8,37.9 -110.3,102.9 -53.8,105 6.4,40.2', '#5d636f', '#9ba5b9'],
    ['-186.5,99.9 -110.3,102.9 -55.8,37.9 -124.3,30.4', '#616774', '#a2acc1'],
    ['6.4,40.2 -53.8,105 39.6,108.4 60,83.3', '#5f6672', '#9eaabe'],
    ['60,83.3 39.6,108.4 260.7,116.8 278.2,80.8 77.1,70.6', '#5b616d', '#98a2b6']
  ];
  /** The lit leading edge of the wing (a hairline polyline in the logo). */
  var CARRIER_EDGE = '-278.2,-99.7 -186.5,99.9 260.7,116.8';
  /** Dark panels on the hull: [points, light, dark]. */
  var CARRIER_PANELS = [
    ['-133.6,39.9 -117.5,41.2 -114.5,37.1 -128.6,34.4', '#1b1f24', '#2d343c'],
    ['-114,40.6 -103.4,40.7 -102.2,36.8 -111.6,36.7', '#1b1f24', '#2d343c'],
    ['-75.6,31.6 -66.3,41.9 -47.4,44.5 -40.9,34.7 -55.1,31.1 -63.1,21.6', '#16191d', '#252a30'],
    ['-137.2,38.3 -142.9,29.9 -138.8,26.4 -132.1,32.9', '#1b1f24', '#2d343c'],
    ['-142.3,28 -143.8,22.9 -139.6,20.4 -138.4,24.9', '#1b1f24', '#2d343c'],
    ['-138.4,4.6 -154.3,3.7 -160.1,-4 -148.1,-10.8 -142.6,-6.1 -128,-5.8', '#16191d', '#252a30']
  ];
  /** The two glints on the larger panels (stroked triangles in the logo). */
  var CARRIER_GLINTS = [
    '-75.6,31.6 -66.3,41.9 -47.4,44.5',
    '-138.4,4.6 -154.3,3.7 -160.1,-4'
  ];
  /** The hull's ridge: facets tilt away from it (used for the facet shading). */
  var CARRIER_APEX_X = -60.7, CARRIER_APEX_Y = -25.1;

  /** The drone mesh: x forward, y to the right wing, z up; half the span is 1. */
  var DRONE_V = [
    0.9982, 0.0000, -0.0579, //  0 N
    0.5830, 0.0000, 0.0377, //  1 S
    0.2176, 0.0000, 0.1097, //  2 C
    -0.3856, 0.0000, -0.0023, //  3 Tc
    0.0491, -0.3511, -0.0221, //  4 LWf
    -0.2813, -1.0000, -0.0109, //  5 LTf
    -0.4075, -0.9702, -0.0055, //  6 LTr
    -0.2959, -0.3301, -0.0064, //  7 LWr
    -0.4756, -0.1123, 0.0012, //  8 LT
    0.0491, 0.3511, -0.0221, //  9 RWf
    -0.2813, 1.0000, -0.0109, // 10 RTf
    -0.4075, 0.9702, -0.0055, // 11 RTr
    -0.2959, 0.3301, -0.0064, // 12 RWr
    -0.4756, 0.1123, 0.0012, // 13 RT
  ];
  var NV = 14;
  /** Facets as vertex indices; the logo draws exactly these eight. */
  var DRONE_F = [
    [2, 9, 10, 11, 12],   // right wing
    [2, 12, 13, 3],       // right rear
    [1, 9, 2],            // right shoulder
    [0, 9, 1],            // right nose
    [2, 4, 5, 6, 7],      // left wing
    [2, 7, 8, 3],         // left rear
    [1, 4, 2],            // left shoulder
    [0, 4, 1]             // left nose
  ];
  var NF = DRONE_F.length;
  var DRONE_OUTLINE = [0, 4, 5, 6, 7, 8, 3, 13, 12, 11, 10, 9];
  /** Logo metrics relative to half the drone's span. */
  var TRAIL_DASH = 0.2, TRAIL_PITCH = 0.72, TRAIL_WIDTH = 0.134, OUTLINE_WIDTH = 0.042;

  /* ------------------------------------------------------------------ *
   *  Scene
   * ------------------------------------------------------------------ */

  /** Orbit planes. r: radius in sphere radii; inc: inclination to the
   *  carrier's plane; node: where the plane crosses it; dir: sense. */
  var RINGS = [
    { r: 1.10, inc: 7,  node: 0,   dir: 1 },
    { r: 0.90, inc: 56, node: 28,  dir: 1 },
    { r: 0.76, inc: 64, node: 152, dir: -1 },
    { r: 0.84, inc: 74, node: 268, dir: 1 }
  ];
  /** Drones: ring, phase in turns, size. `ambient: false` sits the ambient variant out. */
  var DRONES = [
    { ring: 0, phase: 0.483, size: 1.22 },
    { ring: 0, phase: 0.044, size: 0.86, ambient: false },
    { ring: 1, phase: 0.065, size: 1.00 },
    { ring: 1, phase: 0.553, size: 0.78 },
    { ring: 2, phase: 0.782, size: 0.92 },
    { ring: 2, phase: 0.207, size: 0.72, ambient: false },
    { ring: 3, phase: 0.971, size: 1.08 },
    { ring: 3, phase: 0.438, size: 0.82 }
  ];
  var NR = RINGS.length, ND = DRONES.length;

  var PERIOD = 34;            // s, of an orbit of radius 1; period goes with r^1.5 (22 .. 39 s)
  var PRECESSION = 210;       // s for the whole system to turn once
  var YAW0 = 3.29;            // where the precession starts: picked, with the phases, for an even first ten seconds
  var ELEVATION = 21 * DEG;   // the camera looks down on the carrier's plane
  var NUTATION = 3.5 * DEG;
  var CAM = 5;                // camera distance, in sphere radii (gentle perspective)
  var SPHERE = 0.86;          // sphere radius, in carrier widths
  var CARRIER_FIT = 0.34;     // carrier width, in container short sides
  var DRONE_SPAN = 0.082;     // half span of a size-1 drone, in sphere radii
  var BANK = 17 * DEG;
  var TRAIL_ARC = 1.15;       // rad of orbit a trail covers
  var FOG = 0.64;             // how far the farthest drone sinks into the background
  var PAR_YAW = 5 * DEG, PAR_PITCH = 3.5 * DEG;

  var INTRO = 1.5;            // s a drone takes to fly in
  var INTRO_STAGGER = 0.05;   // s between drones
  var INTRO_RADIUS = 2.7;     // they start this many orbit radii out
  var INTRO_SWEEP = 1.2;      // rad they sweep extra while spiralling in
  var INTRO_OVER = 14;        // s after which nothing of the fly-in is left on screen
  var START = 140;            // scene time when there is no intro
  var STILL = 148;            // scene time of the default still frame: a well spread moment

  /* Fleet (setFleet). Places are in view space, in sphere radii: x right, y down, z toward the viewer.
     Times are scene seconds; the ambient scene runs at 0.55 of real time. */
  var BAY_X = -0.146, BAY_Y = 0.085;    // docked: behind the hull's belly, which hides it
  var DROP_X = -0.125, DROP_Y = 0.41;   // just below the hull's lower edge: where a drone drops out and lines up to go in
  var BAY_Z = -0.12;                    // both sit behind the carrier's plane, so the hull is drawn over them
  var BAY_SHRINK = 0.42;                // a docked drone is this much smaller
  var LAUNCH = 2.5;                     // s from the bay to the ring
  var LAUNCH_DROP = 0.9;                // s of that from the bay to the drop point
  var LAUNCH_JOIN = 0.62;               // the ring point nearest the drop point is met at this fraction of the launch
  var LAUNCH_CLIMB = 1.25, LAUNCH_END = 4.25; // s between which it flies on up its ring, faster than the orbit, to its place
  var LAUNCH_TURN = 0.85 * Math.PI;     // rad of ring that climb covers, give or take a fifth by seat
  var RETURN_MIN_SWEEP = 0.75 * Math.PI; // rad a homing drone flies along its ring at least: round the far side
  var PASS_WIDE = 0.07;                 // a drone flying faster than the orbit swings this much wider, clear of its ring's other drone
  var RETURN_SWEEP = 1.5, RETURN_SWEEP_PER = 0.42; // s of that flight: base, and per rad
  var RETURN_LEAD = 0.5;                // s before the sweep ends that it starts to leave the ring
  var RETURN_PEEL = 1.0;                // s after the sweep ends until it is lined up under the hull
  var RETURN_DIVE = 1.9;                // s after the sweep ends until it is docked
  var TRAIL_CUT = 0.7;                  // s for a homing drone to stop leaving a trail
  var BAY_GAP = 0.55;                   // s between two drones through the bay: they launch, and dock, one at a time
  var BAY_BUSY = 2.5;                   // s before a drone docks in which no other one launches into its way
  var SEAT_GAP = 0.9;                   // rad kept between a launching drone and its ring's other drone
  var SEAT_FADE = 0.7;                  // s for a drone placed without a manoeuvre to appear
  var FLEET_TRAIL = 0.55;               // a fleet drone's trail, of its own strength: the drone reads, its trail hints
  var FAR = 1e12;                       // a time that never comes
  var OFF = 0, LAUNCHING = 1, FLYING = 2, HOMING = 3;

  var SEG = 144;              // samples of a ring
  var BUCKETS = 12;           // depth steps of a ring's hairline (even)
  var TONES = 32, FOGS = 28, LIGHTS = 33;
  var MAX_DASH = 48;          // per drone
  var FRAME = 1000 / 60;

  /** Light, in view space (x right, y down, z toward the viewer): upper left, in front. */
  var LX = -0.52, LY = -0.58, LZ = 0.63;
  var NORMAL_RELIEF = 2.4;    // the mesh is nearly flat; shade it as if the relief were deeper

  var PALETTES = {
    dark: {
      facet: 2,
      bg: [17, 17, 18],
      ring: '#c2cde0', ringFront: 0.12, ringBack: 0.03, ringHull: '#141a26', ringHullAlpha: 0.26,
      trail: '#e8f3ff', trailAlpha: 0.8, trailHull: null,
      lit: [255, 255, 255], shade: [134, 147, 170],
      line: [153, 163, 178], lineAlpha: 0.7,
      edge: '#ffffff', edgeAlpha: 0.55, glint: '#ffffff',
      under: 'rgba(118,134,172,0.16)', underDy: 0.075, underBlur: 0.13,
      cast: '#05070b', castAlpha: 0.34,
      fleet: null
    },
    light: {
      facet: 1,
      bg: [255, 255, 255],
      ring: '#30323a', ringFront: 0.12, ringBack: 0.04, ringHull: '#ffffff', ringHullAlpha: 0.24,
      trail: '#8b929c', trailAlpha: 0.8, trailHull: '#dde3ec',
      lit: [214, 222, 232], shade: [122, 128, 137],
      line: [92, 98, 107], lineAlpha: 0.7,
      edge: '#c9ced6', edgeAlpha: 0.55, glint: '#9aa1ab',
      under: 'rgba(30,36,52,0.24)', underDy: 0.075, underBlur: 0.085,
      cast: '#0c0e13', castAlpha: 0.30,
      // A fleet's drones on a light page: the hull's own dark slate, not the stock pale facets, which vanish on
      // white at any alpha the text budget allows. shade and line are ORBIT_FLEET_PEAK_INK.light.
      fleet: { lit: [126, 133, 144], shade: [48, 51, 57], line: [48, 51, 57], trail: '#5b626d' }
    }
  };

  /* ------------------------------------------------------------------ *
   *  Shared, built once
   * ------------------------------------------------------------------ */

  function clamp(v        , lo        , hi        )         { return v < lo ? lo : v > hi ? hi : v; }
  /** A finite number, or NaN: null, '', booleans and objects are not numbers here. */
  function num(v         )         {
    const n = typeof v === 'string' && v.trim() !== '' ? +v : v;
    return typeof n === 'number' && isFinite(n) ? n : NaN;
  }
  function smooth(a        , b        , v        )         { var u = clamp((v - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); }
  function hexRgb(hex        )                           {
    var n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgb(r        , g        , b        )         {
    return 'rgb(' + Math.round(clamp(r, 0, 255)) + ',' + Math.round(clamp(g, 0, 255)) + ',' + Math.round(clamp(b, 0, 255)) + ')';
  }
  function parsePoints(text        )           {
    var out = [], parts = text.split(/[\s,]+/);
    for (var i = 0; i + 1 < parts.length; i += 2) out.push(+parts[i], +parts[i + 1]);
    return out;
  }
  function polyPath(pts          , close         )         {
    var p = new Path2D();
    p.moveTo(pts[0], pts[1]);
    for (var i = 2; i < pts.length; i += 2) p.lineTo(pts[i], pts[i + 1]);
    if (close) p.closePath();
    return p;
  }

  let art             = null;
  /** Path2D per facet and the per-facet shading data; needs a DOM, so built at first mount. */
  function buildArt()      {
    if (art) return art;
    const facets           = [], tiltX           = [], tiltY           = [], hull = new Path2D();
    for (var i = 0; i < CARRIER_FACETS.length; i++) {
      var pts = parsePoints(CARRIER_FACETS[i][0]);
      var path = polyPath(pts, true);
      facets.push(path);
      hull.addPath(path);
      // Which way the facet leans: away from the ridge.
      var cx = 0, cy = 0, n = pts.length / 2;
      for (var k = 0; k < pts.length; k += 2) { cx += pts[k]; cy += pts[k + 1]; }
      cx = cx / n - CARRIER_APEX_X; cy = cy / n - CARRIER_APEX_Y;
      var len = Math.hypot(cx, cy) || 1, reach = Math.min(1, len / 120);
      tiltX.push(cx / len * reach); tiltY.push(cy / len * reach);
    }
    var panels = CARRIER_PANELS.map(function (p) { return polyPath(parsePoints(p[0]), true); });
    var glints = CARRIER_GLINTS.map(function (p) { return polyPath(parsePoints(p), true); });

    // Drone facet normals (model space, pointing up), by Newell's method on a deepened relief.
    const normals = new Float32Array(NF * 3);
    for (var f = 0; f < NF; f++) {
      var idx = DRONE_F[f], nx = 0, ny = 0, nz = 0;
      for (var a = 0; a < idx.length; a++) {
        var p0 = idx[a] * 3, p1 = idx[(a + 1) % idx.length] * 3;
        var x0 = DRONE_V[p0], y0 = DRONE_V[p0 + 1], z0 = DRONE_V[p0 + 2] * NORMAL_RELIEF;
        var x1 = DRONE_V[p1], y1 = DRONE_V[p1 + 1], z1 = DRONE_V[p1 + 2] * NORMAL_RELIEF;
        nx += (y0 - y1) * (z0 + z1); ny += (z0 - z1) * (x0 + x1); nz += (x0 - x1) * (y0 + y1);
      }
      var l = Math.hypot(nx, ny, nz) || 1;
      if (nz < 0) l = -l;
      normals[f * 3] = nx / l; normals[f * 3 + 1] = ny / l; normals[f * 3 + 2] = nz / l;
    }
    art = {
      facets: facets, hull: hull, tiltX: tiltX, tiltY: tiltY,
      edge: polyPath(parsePoints(CARRIER_EDGE), false),
      panels: panels, glints: glints, normals: normals
    };
    return art;
  }

  const looks                                    = {};
  /** Colour tables of a theme, so the frame loop never builds a colour string. */
  function buildLook(theme            )       {
    if (looks[theme]) return looks[theme];
    const p = PALETTES[theme], bg = p.bg;
    let i        , k        ;
    // Carrier facet, by how much light it catches.
    const carrier             = [];
    for (i = 0; i < CARRIER_FACETS.length; i++) {
      var base = hexRgb(CARRIER_FACETS[i][p.facet]), row = [];
      for (k = 0; k < LIGHTS; k++) {
        var m = (k / (LIGHTS - 1)) * 2 - 1;           // -1 .. 1
        var gain = 1 + 0.10 * m, lift = m > 0 ? 5 * m : 0;
        row.push(rgb(base[0] * gain + lift, base[1] * gain + lift, base[2] * gain + lift * 1.15));
      }
      carrier.push(row);
    }
    // Drone facet, by tone (shade .. lit) and by fog (0 = crisp .. into the background).
    const drone           = new Array(TONES * FOGS), line           = new Array(FOGS);
    for (var f = 0; f < FOGS; f++) {
      var fog = f / (FOGS - 1), keep = 1 - fog;
      for (k = 0; k < TONES; k++) {
        var t = k / (TONES - 1);
        drone[f * TONES + k] = rgb(
          bg[0] + (p.shade[0] + (p.lit[0] - p.shade[0]) * t - bg[0]) * keep,
          bg[1] + (p.shade[1] + (p.lit[1] - p.shade[1]) * t - bg[1]) * keep,
          bg[2] + (p.shade[2] + (p.lit[2] - p.shade[2]) * t - bg[2]) * keep);
      }
      line[f] = rgb(bg[0] + (p.line[0] - bg[0]) * keep, bg[1] + (p.line[1] - bg[1]) * keep, bg[2] + (p.line[2] - bg[2]) * keep);
    }
    // A fleet's drones: the same tables from the theme's fleet tones, where it has any.
    let fleetDrone = drone, fleetLine = line;
    const q = p.fleet;
    if (q) {
      fleetDrone = new Array(TONES * FOGS); fleetLine = new Array(FOGS);
      for (f = 0; f < FOGS; f++) {
        keep = 1 - f / (FOGS - 1);
        for (k = 0; k < TONES; k++) {
          t = k / (TONES - 1);
          fleetDrone[f * TONES + k] = rgb(
            bg[0] + (q.shade[0] + (q.lit[0] - q.shade[0]) * t - bg[0]) * keep,
            bg[1] + (q.shade[1] + (q.lit[1] - q.shade[1]) * t - bg[1]) * keep,
            bg[2] + (q.shade[2] + (q.lit[2] - q.shade[2]) * t - bg[2]) * keep);
        }
        fleetLine[f] = rgb(bg[0] + (q.line[0] - bg[0]) * keep, bg[1] + (q.line[1] - bg[1]) * keep, bg[2] + (q.line[2] - bg[2]) * keep);
      }
    }
    looks[theme] = {
      p: p, carrier: carrier, drone: drone, line: line, fleetDrone: fleetDrone, fleetLine: fleetLine,
      panels: CARRIER_PANELS.map(function (c) { return c[p.facet]; })
    };
    return looks[theme];
  }

  /* ------------------------------------------------------------------ *
   *  mount
   * ------------------------------------------------------------------ */

function mountOrbit(container             , options               )              {
    if (!container || !container.appendChild) throw new TypeError('mountOrbit: container element required');
    const root = window;

    const A = buildArt();
    const opts

      = {
      theme: 'dark', variant: 'hero', center: null, intensity: 1, still: false,
      speed: 1, parallax: true, intro: null, scale: 1, time: null
    };
    assign(options);

    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;display:block';
    const mainCtxOrNull = canvas.getContext('2d');
    if (!mainCtxOrNull) return { stop: function () {}, setOptions: function () {}, setFleet: function () {} };   // no 2D canvas: no background
    const mainCtx                           = mainCtxOrNull;
    let ctx                           = mainCtx;
    container.insertBefore(canvas, container.firstChild);
    // Optional front layer: everything nearer than the carrier is drawn into a second canvas in
    // another container, so page content placed between the two sits *inside* the scene.
    let fcanvas                           = null, fctx                                  = null, frontHost                     = null;
    const shadeCanvas = document.createElement('canvas');
    let shadeW = 0, shadeDpr = 0, shadeTheme = '';
    attachFront(options?.front ?? null);

    var look = buildLook(opts.theme), pal = look.p;

    // layout (CSS px)
    var w = 0, h = 0, dpr = 1, cx = 0, cy = 0, R = 1, carrierW = 1;
    // state
    var stopped = false, raf = 0, lastTs = 0, lastDraw = 0;
    var hidden = document.hidden === true, onScreen = true;
    var mq = root.matchMedia ? root.matchMedia('(prefers-reduced-motion: reduce)') : null;
    var reduced = !!(mq && mq.matches);
    var introOn = wantsIntro();
    var time = introOn ? 0 : START;
    var parX = 0, parY = 0, parTX = 0, parTY = 0;
    var shownAlpha = -1;

    // rings: basis in system space, then in view space per frame
    var ringA = new Float32Array(NR * 3), ringB = new Float32Array(NR * 3), ringN = new Float32Array(NR * 3);
    var viewA = new Float32Array(NR * 3), viewB = new Float32Array(NR * 3), viewN = new Float32Array(NR * 3);
    var ringOmega = new Float32Array(NR);
    var unitC = new Float32Array(SEG + 1), unitS = new Float32Array(SEG + 1);
    var ringX = new Float32Array(NR * (SEG + 1)), ringY = new Float32Array(NR * (SEG + 1)), ringBk = new Uint8Array(NR * SEG);
    var i, j;
    for (i = 0; i <= SEG; i++) { unitC[i] = Math.cos(i / SEG * TAU); unitS[i] = Math.sin(i / SEG * TAU); }
    for (j = 0; j < NR; j++) {
      var inc = RINGS[j].inc * DEG, node = RINGS[j].node * DEG;
      var ax = Math.cos(node), ay = 0, az = -Math.sin(node);
      var bx = Math.cos(inc) * Math.sin(node), by = -Math.sin(inc), bz = Math.cos(inc) * Math.cos(node);
      ringA[j * 3] = ax; ringA[j * 3 + 1] = ay; ringA[j * 3 + 2] = az;
      ringB[j * 3] = bx; ringB[j * 3 + 1] = by; ringB[j * 3 + 2] = bz;
      ringN[j * 3] = ay * bz - az * by; ringN[j * 3 + 1] = az * bx - ax * bz; ringN[j * 3 + 2] = ax * by - ay * bx;
      ringOmega[j] = RINGS[j].dir * TAU / (PERIOD * Math.pow(RINGS[j].r, 1.5));
    }

    // drones: constants
    var dRing = new Uint8Array(ND), dPhase = new Float32Array(ND), dSize = new Float32Array(ND), dDelay = new Float32Array(ND);
    var dStep = new Float32Array(ND), dHalf = new Float32Array(ND), dTail = new Float32Array(ND), dLife = new Float32Array(ND);
    for (i = 0; i < ND; i++) {
      var ring = DRONES[i].ring, span = DRONE_SPAN * DRONES[i].size;
      var speed = Math.abs(ringOmega[ring]) * RINGS[ring].r;       // sphere radii per second
      dRing[i] = ring; dPhase[i] = DRONES[i].phase * TAU; dSize[i] = span;
      dDelay[i] = 0.06 + INTRO_STAGGER * ((i * 5) % ND);
      dStep[i] = TRAIL_PITCH * span / speed;                       // s between two dashes
      dHalf[i] = 0.5 * TRAIL_DASH * span / speed;                  // half a dash, in s
      dTail[i] = 0.62 * span / speed;                              // the trail starts behind the tail
      dLife[i] = TRAIL_ARC / Math.abs(ringOmega[ring]);            // s a dash lives
    }
    // drones: per frame
    var dOn = new Uint8Array(ND), dX = new Float32Array(ND), dY = new Float32Array(ND), dZ = new Float32Array(ND);
    var dFog = new Uint8Array(ND), dLine = new Float32Array(ND), dPx = new Float32Array(ND), dOrder = new Uint8Array(ND);
    var vX = new Float32Array(ND * NV), vY = new Float32Array(ND * NV), vZ = new Float32Array(NV);
    var fTone = new Uint8Array(ND * NF), fOrder = new Uint8Array(ND * NF), fDepth = new Float32Array(NF);
    // trail dashes: per frame
    var NDASH = ND * MAX_DASH;
    var qX0 = new Float32Array(NDASH), qY0 = new Float32Array(NDASH), qX1 = new Float32Array(NDASH), qY1 = new Float32Array(NDASH);
    var qW = new Float32Array(NDASH), qA = new Float32Array(NDASH), qFront = new Uint8Array(NDASH), qCount = 0;
    // scratch of orbitAt()
    var oX = 0, oY = 0, oZ = 0, oIn = 1;
    // fleet (setFleet): per seat, what is wanted and where its drone is in its life. Off: the stock scene.
    var fleetOn = false;
    var sWant = new Uint32Array(ND), sHas = new Uint32Array(ND), sMode = new Uint8Array(ND);   // the drone wanted (0: none), the drone there
    var sBorn = new Float64Array(ND).fill(-FAR), sGone = new Float64Array(ND).fill(FAR);   // scene times: launched, sent home
    var sDock = new Float64Array(ND), sEnd = new Float64Array(ND);                         // docked; its trail has faded too
    var sShow = new Float64Array(ND).fill(-FAR);                                           // placed without a manoeuvre
    var sSweep = new Float32Array(ND), sExtra = new Float32Array(ND);                      // the flight home: s, and rad beyond the orbit's own
    var sLift = new Float32Array(ND);                                                      // the climb after a launch: rad beyond the orbit's own
    var dAlpha = new Float32Array(ND).fill(1);
    var bayFree = -FAR;                                                                    // scene time the next launch may start
    // The fleet's own canvas (drones and trails, at ORBIT_FLEET_ALPHA), and where it goes.
    var kcanvas                           = null, kctx                                  = null;
    var overHost                     = options?.over ?? null, shownFleetAlpha = -1;
    // What drawDrone and drawTrails draw with: the theme's stock look, or the fleet's on the fleet's canvas.
    var droneTones           = [], droneLines           = [], trailInk = '';
    // more scratch of orbitAt(), fleet only: alpha, size, 0 on the ring .. 1 off it, how much trail is left at t
    var oA = 1, oS = 1, oK = 0, oTr = 1;
    // carrier matrix of the frame
    var cA = 1, cB = 0, cC = 0, cD = 1, cE = 0, cF = 0;

    function attachFront(el                    )       {
      if (el === frontHost) return;
      if (fcanvas) { fcanvas.remove(); fcanvas.width = fcanvas.height = 0; }
      fcanvas = null; fctx = null; frontHost = el;
      if (!el) return;
      const c = document.createElement('canvas');
      c.setAttribute('aria-hidden', 'true');
      c.style.cssText = canvas.style.cssText;
      const g = c.getContext('2d');
      if (!g) return;
      c.width = canvas.width; c.height = canvas.height;
      c.style.opacity = canvas.style.opacity;
      fcanvas = c; fctx = g;
      el.appendChild(c);
    }

    /** The fleet's canvas exists while there is a fleet, in the `over` element when the page gave one. */
    function syncFleetCanvas()       {
      var host = fleetOn && !stopped ? overHost || container : null;
      if (kcanvas && kcanvas.parentNode !== host) { kcanvas.remove(); kcanvas.width = kcanvas.height = 0; kcanvas = null; kctx = null; }
      if (!host || kcanvas) return;
      const c = document.createElement('canvas');
      c.setAttribute('aria-hidden', 'true');
      c.style.cssText = canvas.style.cssText;
      const g = c.getContext('2d');
      if (!g) return;                                                  // no second canvas: the drones stay on the scene's
      c.width = canvas.width; c.height = canvas.height;
      kcanvas = c; kctx = g; shownFleetAlpha = -1;
      host.appendChild(c);
    }

    function assign(next                          )       {
      if (!next) return;
      if (next.theme === 'dark' || next.theme === 'light') opts.theme = next.theme;
      if (next.variant === 'hero' || next.variant === 'ambient') opts.variant = next.variant;
      if ('center' in next) {
        var c = next.center, x = c ? num(c.x) : NaN, y = c ? num(c.y) : NaN;
        opts.center = x === x && y === y ? { x: x, y: y } : null;      // anything else: the variant's default
      }
      var v;
      if ('intensity' in next && (v = num(next.intensity)) === v) opts.intensity = clamp(v, 0, 1);
      if ('still' in next) opts.still = !!next.still;
      if ('speed' in next && (v = num(next.speed)) === v) opts.speed = clamp(v, 0, 100);
      if ('parallax' in next) opts.parallax = next.parallax !== false;
      if ('intro' in next) opts.intro = next.intro == null ? null : !!next.intro;
      if ('scale' in next && (v = num(next.scale)) === v && v > 0) opts.scale = clamp(v, 0.05, 20);
      if ('time' in next) { v = num(next.time); opts.time = v === v ? clamp(v, -1e6, 1e6) : null; }
    }
    function isStill()          { return opts.still || reduced; }
    function ambient()          { return opts.variant === 'ambient'; }
    function wantsIntro()          {
      var on = opts.intro == null ? opts.variant === 'hero' : opts.intro;
      // A still frame shows the settled scene unless a moment of the intro is asked for.
      return on && !((opts.still || reduced) && opts.time == null);
    }

    /* ---------------- layout ---------------- */

    function layout()          {
      var cw = container.clientWidth, ch = container.clientHeight;
      var ratio = Math.min(2, root.devicePixelRatio || 1);
      var reset = cw !== w || ch !== h || ratio !== dpr;
      if (reset) {
        w = cw; h = ch; dpr = ratio;
        canvas.width = Math.max(1, Math.round(w * dpr));               // this also clears the canvas
        canvas.height = Math.max(1, Math.round(h * dpr));
        if (fcanvas) { fcanvas.width = canvas.width; fcanvas.height = canvas.height; }
        if (kcanvas) { kcanvas.width = canvas.width; kcanvas.height = canvas.height; }
      }
      var amb = ambient();
      var c = opts.center || (amb ? ORBIT_AMBIENT_CENTER : HERO_CENTER);
      cx = c.x * w; cy = c.y * h;
      var side = Math.min(w, h);
      // A small container (a settings tile) gets a relatively larger scene.
      var fit = CARRIER_FIT + (0.5 - CARRIER_FIT) * (1 - smooth(110, 560, side));
      carrierW = side * fit * (amb ? 0.74 : 1) * opts.scale;
      R = carrierW * SPHERE;
      return reset;
    }

    /** The hull's blurred silhouette, built for a few sizes only and stretched to the exact one. */
    function buildShade()       {
      var size = Math.min(1400, Math.ceil(carrierW / 24) * 24);
      if (size === shadeW && dpr === shadeDpr && opts.theme === shadeTheme) return;
      shadeW = size; shadeDpr = dpr; shadeTheme = opts.theme;
      var blur = size * pal.underBlur, pad = blur * 2.8;
      var sw = Math.ceil((size + pad * 2) * dpr), sh = Math.ceil((size * 0.42 + pad * 2) * dpr);
      shadeCanvas.width = sw; shadeCanvas.height = sh;
      var g = shadeCanvas.getContext('2d');
      if (!g) return;
      var s = size / CARRIER_W * dpr;
      g.fillStyle = pal.under;
      if (typeof g.filter === 'string') {
        g.filter = 'blur(' + (blur * dpr * 0.5).toFixed(2) + 'px)';
        g.setTransform(s, 0, 0, s, sw / 2, sh / 2);
        g.fill(A.hull);
        g.filter = 'none';
      } else {
        // No canvas filters (Safari before 18): the hull is drawn off-canvas and only its soft shadow lands.
        var far = sw + 32;
        g.shadowColor = pal.under; g.shadowBlur = blur * dpr; g.shadowOffsetX = far; g.shadowOffsetY = 0;
        g.setTransform(s, 0, 0, s, sw / 2 - far, sh / 2);
        g.fillStyle = '#000';                                         // opaque, so the shadow keeps its own alpha
        g.fill(A.hull);
      }
    }

    /* ---------------- motion ---------------- */

    /** Where drone i is at scene time t, in view space (sphere radii). Sets oX/oY/oZ and oIn (0..1 of the fly-in). */
    function orbitAt(i        , t        )       {
      if (fleetOn) { fleetAt(i, t); return; }
      var ring = dRing[i], o = ring * 3, r = RINGS[ring].r, w0 = ringOmega[ring];
      var th = dPhase[i] + w0 * t, rho = r;
      oIn = 1;
      if (introOn) {
        var u = (t - dDelay[i]) / INTRO;
        if (u < 1) {
          if (u < 0) u = 0;
          var q = 1 - u, out = q * q * q * q;                    // 1 -> 0, ease-out quart
          rho = r * (1 + (INTRO_RADIUS - 1) * out);
          th -= (w0 < 0 ? -1 : 1) * INTRO_SWEEP * out;
          oIn = u;
        }
      }
      var c = Math.cos(th) * rho, s = Math.sin(th) * rho;
      oX = viewA[o] * c + viewB[o] * s;
      oY = viewA[o + 1] * c + viewB[o + 1] * s;
      oZ = viewA[o + 2] * c + viewB[o + 2] * s;
    }

    /** Fleet: where seat i's drone is at scene time t: on its ring, or between the ring and the bay under the hull.
     *  A function of t alone given the seat's times, because a trail's dashes are laid at past moments.
     *  Sets oX/oY/oZ and oA, oS, oK, oTr. */
    function fleetAt(i        , t        )       {
      var ring = dRing[i], o = ring * 3, r = RINGS[ring].r;
      var th = dPhase[i] + ringOmega[ring] * t;
      var k = 0, bay = 0, a, u;
      oIn = 1; oA = 1; oS = 1; oTr = 1;
      if (t < sBorn[i] + LAUNCH_END) {
        // Out of the bay to the drop point, onto the ring at its nearest point, then on up the ring to its place.
        a = t - sBorn[i];
        bay = 1 - smooth(0, LAUNCH_DROP, a);
        k = 1 - smooth(LAUNCH_DROP * 0.6, LAUNCH, a);
        u = smooth(LAUNCH_CLIMB, LAUNCH_END, a);
        th -= sLift[i] * (1 - u);
        r *= 1 + PASS_WIDE * Math.sin(Math.PI * u);
        oA = smooth(0, 0.25, a);
        oTr = smooth(LAUNCH_END - 1.2, LAUNCH_END, a);
      } else if (t > sGone[i]) {
        // Ahead along the ring, faster than the orbit, to the point nearest the drop point; then off the ring and in.
        a = t - sGone[i];
        var ts = sSweep[i];
        u = smooth(0, ts, a);
        th += sExtra[i] * u;
        r *= 1 + PASS_WIDE * Math.sin(Math.PI * u);
        k = smooth(ts - RETURN_LEAD, ts + RETURN_PEEL, a);
        bay = smooth(ts + RETURN_PEEL * 0.7, ts + RETURN_DIVE, a);
        oA = 1 - smooth(ts + RETURN_DIVE - 0.3, ts + RETURN_DIVE, a);
        oTr = 1 - smooth(0, TRAIL_CUT, a);
      }
      var c = Math.cos(th) * r, s = Math.sin(th) * r;
      var x = viewA[o] * c + viewB[o] * s;
      var y = viewA[o + 1] * c + viewB[o + 1] * s;
      var z = viewA[o + 2] * c + viewB[o + 2] * s;
      if (k > 0) {
        x += (DROP_X + (BAY_X - DROP_X) * bay - x) * k;
        y += (DROP_Y + (BAY_Y - DROP_Y) * bay - y) * k;
        z += (BAY_Z - z) * k;
        oS = 1 - BAY_SHRINK * bay * k;
      }
      oK = k; oX = x; oY = y; oZ = z;
    }

    /** The angle on ring j whose point is nearest the drop point, as the view will be at scene time t. */
    function ringAngleNear(j        , t        )         {
      var yaw = YAW0 + t * TAU / PRECESSION + parX * PAR_YAW;
      var elev = ELEVATION + NUTATION * Math.sin(t * TAU / 53) + parY * PAR_PITCH;
      var cyw = Math.cos(yaw), syw = Math.sin(yaw), ce = Math.cos(elev), se = Math.sin(elev);
      var o = j * 3, r = RINGS[j].r;
      var ax = cyw * ringA[o] + syw * ringA[o + 2], bx = cyw * ringB[o] + syw * ringB[o + 2];
      var ay = -syw * se * ringA[o] + ce * ringA[o + 1] + cyw * se * ringA[o + 2];
      var by = -syw * se * ringB[o] + ce * ringB[o + 1] + cyw * se * ringB[o + 2];
      var az = -syw * ce * ringA[o] - se * ringA[o + 1] + cyw * ce * ringA[o + 2];
      var bz = -syw * ce * ringB[o] - se * ringB[o + 1] + cyw * ce * ringB[o + 2];
      var best = 0, least = Infinity;
      for (var k = 0; k < SEG; k++) {
        var x = (ax * unitC[k] + bx * unitS[k]) * r - DROP_X;
        var y = (ay * unitC[k] + by * unitS[k]) * r - DROP_Y;
        var z = (az * unitC[k] + bz * unitS[k]) * r - BAY_Z;
        var d = x * x + y * y + z * z;
        if (d < least) { least = d; best = k; }
      }
      return best / SEG * TAU;
    }

    function startLaunch(i        , t        )       {
      var ring = dRing[i], w0 = ringOmega[ring], dir = w0 < 0 ? -1 : 1, tj = t + LAUNCH * LAUNCH_JOIN;
      // The climb: so much of the ring, of which the orbit's own speed covers a part.
      var lift = LAUNCH_TURN * (0.8 + 0.4 * ((i * 0.618) % 1)) - Math.abs(w0) * (LAUNCH_END - LAUNCH_CLIMB);
      var left = 1 - smooth(LAUNCH_CLIMB, LAUNCH_END, LAUNCH * LAUNCH_JOIN);  // of the climb, when it meets the ring
      // Where it ends up on the ring once the climb is over, as a phase; not onto the ring's other drone.
      var phase = ringAngleNear(ring, tj) - w0 * tj + dir * lift * left;
      for (var p = 0; p < ND; p++) {
        if (p === i || dRing[p] !== ring || (sMode[p] !== LAUNCHING && sMode[p] !== FLYING)) continue;
        var gap = dir * (phase - dPhase[p]);
        gap -= TAU * Math.round(gap / TAU);                            // -pi .. pi, ahead of the other drone
        if (gap > -SEAT_GAP && gap < SEAT_GAP) { lift += (SEAT_GAP - gap) / left; phase += dir * (SEAT_GAP - gap); }
      }
      dPhase[i] = phase - TAU * Math.floor(phase / TAU);
      sLift[i] = dir * lift;
      sBorn[i] = t; sGone[i] = FAR; sShow[i] = -FAR;
    }

    function startReturn(i        , t        )       {
      var ring = dRing[i], w0 = ringOmega[ring], dir = w0 < 0 ? -1 : 1, cruise = Math.abs(w0);
      var th = ringAngleNear(ring, t + RETURN_SWEEP + RETURN_SWEEP_PER * (RETURN_MIN_SWEEP + Math.PI));
      var sweep = dir * (th - (dPhase[i] + w0 * t));
      sweep -= TAU * Math.floor(sweep / TAU);                          // 0 .. 2 pi ahead of the drone
      if (sweep < RETURN_MIN_SWEEP) sweep += TAU;                      // too close: once round first
      var ts = RETURN_SWEEP + RETURN_SWEEP_PER * sweep;
      // One at a time into the bay: when another drone docks at about the same moment, take longer over the flight.
      for (var pass = 0; pass < ND; pass++) {
        var dock = t + ts + RETURN_DIVE, clear = true;
        for (var j = 0; j < ND; j++) {
          if (j === i || sMode[j] !== HOMING || dock <= sDock[j] - BAY_GAP || dock >= sDock[j] + BAY_GAP) continue;
          ts = sDock[j] + BAY_GAP - t - RETURN_DIVE; clear = false;
        }
        if (clear) break;
      }
      sSweep[i] = ts; sExtra[i] = dir * (sweep - cruise * ts);
      sGone[i] = t; sDock[i] = t + ts + RETURN_DIVE;
      sEnd[i] = Math.max(sDock[i], t + TRAIL_CUT + dLife[i]);
    }

    /** Fleet: move every seat on to what is wanted of it. A drone finishes its launch before it is sent home,
     *  a seat is not launched from again until its last drone has docked and its trail has faded, and the bay
     *  passes one drone at a time: launches follow each other BAY_GAP apart and wait for a drone about to dock. */
    function advanceFleet(t        )       {
      var i, open = t >= bayFree;
      for (i = 0; open && i < ND; i++) {
        if (sMode[i] === HOMING && t > sDock[i] - BAY_BUSY && t < sDock[i]) open = false;
      }
      for (i = 0; i < ND; i++) {
        var mode = sMode[i];
        if (mode === LAUNCHING && t >= sBorn[i] + LAUNCH_END) mode = FLYING;
        if (mode === FLYING && sHas[i] !== sWant[i]) { startReturn(i, t); mode = HOMING; }   // no drone wanted, or another one
        if (mode === HOMING && t >= sEnd[i]) mode = OFF;
        if (mode === OFF && sWant[i] && open) { startLaunch(i, t); sHas[i] = sWant[i]; mode = LAUNCHING; bayFree = t + BAY_GAP; open = false; }
        sMode[i] = mode;
      }
    }

    /** Fleet: every wanted drone on its ring at the stock phase, every other one gone, no manoeuvre.
     *  With `fade` they appear over SEAT_FADE; a still frame shows them at once. */
    function settleFleet(fade         )       {
      for (var i = 0; i < ND; i++) {
        dPhase[i] = DRONES[i].phase * TAU;
        sHas[i] = sWant[i];
        sMode[i] = sWant[i] ? FLYING : OFF;
        sBorn[i] = -FAR; sGone[i] = FAR;
        sShow[i] = fade ? time : -FAR;
      }
      bayFree = -FAR;
    }

    function fogAt(z        )         {                                           // z in sphere radii, + toward the viewer
      return FOG * smooth(0.28, 1.02, (1 - z) * 0.5);
    }

    function compute(t        )         {
      var amb = ambient();
      /* view: precession about the system's axis, then the camera's elevation */
      var yaw = YAW0 + t * TAU / PRECESSION + parX * PAR_YAW;
      var elev = ELEVATION + NUTATION * Math.sin(t * TAU / 53) + parY * PAR_PITCH;
      var cyw = Math.cos(yaw), syw = Math.sin(yaw), ce = Math.cos(elev), se = Math.sin(elev);
      var m00 = cyw, m02 = syw;
      var m10 = -syw * se, m11 = ce, m12 = cyw * se;
      var m20 = -syw * ce, m21 = -se, m22 = cyw * ce;
      var j, i, k, o;
      for (j = 0; j < NR; j++) {
        o = j * 3;
        viewA[o] = m00 * ringA[o] + m02 * ringA[o + 2];
        viewA[o + 1] = m10 * ringA[o] + m11 * ringA[o + 1] + m12 * ringA[o + 2];
        viewA[o + 2] = m20 * ringA[o] + m21 * ringA[o + 1] + m22 * ringA[o + 2];
        viewB[o] = m00 * ringB[o] + m02 * ringB[o + 2];
        viewB[o + 1] = m10 * ringB[o] + m11 * ringB[o + 1] + m12 * ringB[o + 2];
        viewB[o + 2] = m20 * ringB[o] + m21 * ringB[o + 1] + m22 * ringB[o + 2];
        viewN[o] = m00 * ringN[o] + m02 * ringN[o + 2];
        viewN[o + 1] = m10 * ringN[o] + m11 * ringN[o + 1] + m12 * ringN[o + 2];
        viewN[o + 2] = m20 * ringN[o] + m21 * ringN[o + 1] + m22 * ringN[o + 2];
        /* the ring's hairline, projected, and each segment's depth step */
        var r = RINGS[j].r, base = j * (SEG + 1), zPrev = 0;
        for (k = 0; k <= SEG; k++) {
          var x = (viewA[o] * unitC[k] + viewB[o] * unitS[k]) * r;
          var y = (viewA[o + 1] * unitC[k] + viewB[o + 1] * unitS[k]) * r;
          var z = (viewA[o + 2] * unitC[k] + viewB[o + 2] * unitS[k]) * r;
          var ps = CAM / (CAM - z) * R;
          ringX[base + k] = cx + x * ps; ringY[base + k] = cy + y * ps;
          if (k > 0) {
            var zm = (z + zPrev) * 0.5;
            var bk = Math.floor((zm + 1) * 0.5 * BUCKETS);
            // Keep the two halves apart: what is behind the carrier's plane must stay in a back step.
            if (zm < 0) { if (bk > BUCKETS / 2 - 1) bk = BUCKETS / 2 - 1; if (bk < 0) bk = 0; }
            else { if (bk < BUCKETS / 2) bk = BUCKETS / 2; if (bk > BUCKETS - 1) bk = BUCKETS - 1; }
            ringBk[j * SEG + k - 1] = bk;
          }
          zPrev = z;
        }
      }

      /* drones */
      qCount = 0;
      var dt = 1 / 90, normals = A.normals;
      for (i = 0; i < ND; i++) {
        if (fleetOn ? sMode[i] === OFF : amb && DRONES[i].ambient === false) { dOn[i] = 0; continue; }
        var ringI = dRing[i]; o = ringI * 3;
        orbitAt(i, t - dt);
        var x0 = oX, y0 = oY, z0 = oZ;
        orbitAt(i, t + dt);
        var fx = oX - x0, fy = oY - y0, fz = oZ - z0;
        orbitAt(i, t);
        var px = oX, py = oY, pz = oZ, fly = oIn, off = oK, scale = oS;
        var fl = Math.hypot(fx, fy, fz) || 1;
        fx /= fl; fy /= fl; fz /= fl;
        var shown = fly >= 1 ? 1 : smooth(0, 0.42, fly), seen = 1;
        if (fleetOn) {
          seen = smooth(0, SEAT_FADE, t - sShow[i]);
          dAlpha[i] = oA * seen;
          dOn[i] = dAlpha[i] > 0.004 ? 1 : 0;                          // docked and gone: only its trail is left to fade
        } else dOn[i] = shown > 0.004 ? 1 : 0;

        /* frame: forward along the velocity, up along the orbit's normal, rolled into the turn */
        var ux = viewN[o], uy = viewN[o + 1], uz = viewN[o + 2];
        if (off > 0) {
          // Off the ring the heading has left the orbit's plane: square the up vector to it.
          var uf = ux * fx + uy * fy + uz * fz;
          ux -= uf * fx; uy -= uf * fy; uz -= uf * fz;
          var ul = Math.hypot(ux, uy, uz);
          if (ul < 0.05) { ux = -fz * fx; uy = -fz * fy; uz = 1 - fz * fz; ul = Math.hypot(ux, uy, uz) || 1; }
          ux /= ul; uy /= ul; uz /= ul;
        }
        var ix = -px, iy = -py, iz = -pz;
        var dotf = ix * fx + iy * fy + iz * fz;
        ix -= dotf * fx; iy -= dotf * fy; iz -= dotf * fz;
        var il = Math.hypot(ix, iy, iz) || 1;
        ix /= il; iy /= il; iz /= il;
        var bank = BANK + (1 - fly) * 0.3;
        if (off > 0) bank *= 1 - off;
        var cb = Math.cos(bank), sb = Math.sin(bank);
        ux = ux * cb + ix * sb; uy = uy * cb + iy * sb; uz = uz * cb + iz * sb;
        if (off > 0) { ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul; }
        var rx = fy * uz - fz * uy, ry = fz * ux - fx * uz, rz = fx * uy - fy * ux;

        var persp = CAM / (CAM - pz);
        var sx = cx + px * persp * R, sy = cy + py * persp * R;
        var size = dSize[i] * R * persp * (1 + 0.1 * clamp(pz, -1, 1)) * scale;
        dX[i] = sx; dY[i] = sy; dZ[i] = pz; dPx[i] = size;
        dLine[i] = clamp(OUTLINE_WIDTH * size * 1.15, 0.55, 1.5);
        dFog[i] = Math.round((1 - (1 - fogAt(pz)) * shown) * (FOGS - 1));

        var vb = i * NV;
        for (k = 0; k < NV; k++) {
          var mx = DRONE_V[k * 3], my = DRONE_V[k * 3 + 1], mz = DRONE_V[k * 3 + 2];
          vX[vb + k] = sx + size * (mx * fx + my * rx + mz * ux);
          vY[vb + k] = sy + size * (mx * fy + my * ry + mz * uy);
          vZ[k] = mx * fz + my * rz + mz * uz;
        }
        var fb = i * NF;
        for (k = 0; k < NF; k++) {
          var nx = normals[k * 3], ny = normals[k * 3 + 1], nz = normals[k * 3 + 2];
          var vx = nx * fx + ny * rx + nz * ux, vy = nx * fy + ny * ry + nz * uy, vz = nx * fz + ny * rz + nz * uz;
          if (vz < 0) { vx = -vx; vy = -vy; vz = -vz; }            // the side we see
          var lit = 0.5 + 0.5 * (vx * LX + vy * LY + vz * LZ);
          lit = (lit - 0.36) / 0.50;
          fTone[fb + k] = Math.round(clamp(lit, 0, 1) * (TONES - 1));
          var idx = DRONE_F[k], depth = 0;
          for (var a = 0; a < idx.length; a++) depth += vZ[idx[a]];
          fDepth[k] = depth / idx.length;
          fOrder[fb + k] = k;
        }
        for (k = 1; k < NF; k++) {                                   // far facets first
          var cur = fOrder[fb + k], dc = fDepth[cur], q = k - 1;
          while (q >= 0 && fDepth[fOrder[fb + q]] > dc) { fOrder[fb + q + 1] = fOrder[fb + q]; q--; }
          fOrder[fb + q + 1] = cur;
        }

        /* the dotted trail: dashes left behind at fixed moments, so they stay put while the drone flies on */
        var step = dStep[i], half = dHalf[i], tail = dTail[i], life = dLife[i];
        var kMax = Math.floor((t - tail) / step), count = kMax - Math.ceil((t - life) / step) + 1;
        if (count > MAX_DASH) count = MAX_DASH;
        var widthBase = TRAIL_WIDTH * dSize[i] * R, dashLen = 0.5 * TRAIL_DASH * dSize[i];
        for (k = 0; k < count; k++) {
          var tk = (kMax - k) * step;
          if (fleetOn ? tk < sBorn[i] : introOn && tk < dDelay[i]) break;
          var age = t - tk;
          orbitAt(i, tk - half);
          var ax0 = oX, ay0 = oY, az0 = oZ;
          orbitAt(i, tk + half);
          // A dash has one length in space, however fast the drone was when it left it.
          var hx = oX - ax0, hy = oY - ay0, hz = oZ - az0;
          var hl = dashLen / (Math.hypot(hx, hy, hz) || 1);
          var mx0 = (ax0 + oX) * 0.5, my0 = (ay0 + oY) * 0.5, zc = (az0 + oZ) * 0.5;
          hx *= hl; hy *= hl; hz *= hl;
          var p0 = CAM / (CAM - zc + hz), p1 = CAM / (CAM - zc - hz);
          var u = (age - tail) / (life - tail);
          var alpha = (1 - u * u) * (1 - u * 0.55) * smooth(0, step * 0.9, age - tail);
          alpha *= pal.trailAlpha * (1 - fogAt(zc) * 0.92) * shown * (oIn < 1 ? smooth(0.45, 0.9, oIn) : 1);
          if (fleetOn) alpha *= oTr * seen * (kctx ? FLEET_TRAIL : 1);  // none while it manoeuvres: a trail is an orbit's
          if (alpha < 0.012) continue;
          qX0[qCount] = cx + (mx0 - hx) * p0 * R; qY0[qCount] = cy + (my0 - hy) * p0 * R;
          qX1[qCount] = cx + (mx0 + hx) * p1 * R; qY1[qCount] = cy + (my0 + hy) * p1 * R;
          qW[qCount] = Math.max(0.75, widthBase * (p0 + p1) * 0.5 * (1 + 0.1 * clamp(zc, -1, 1)));
          qA[qCount] = alpha; qFront[qCount] = zc >= 0 ? 1 : 0;
          qCount++;
        }
      }
      /* depth order, far to near */
      var n = 0;
      for (i = 0; i < ND; i++) if (dOn[i]) dOrder[n++] = i;
      for (k = 1; k < n; k++) {
        var c = dOrder[k], zc2 = dZ[c], p = k - 1;
        while (p >= 0 && dZ[dOrder[p]] > zc2) { dOrder[p + 1] = dOrder[p]; p--; }
        dOrder[p + 1] = c;
      }
      return n;
    }

    /* ---------------- drawing ---------------- */

    function drawRings(front         , fade        )       {
      var from = front ? BUCKETS / 2 : 0, to = front ? BUCKETS : BUCKETS / 2;
      ctx.strokeStyle = pal.ring;
      ctx.lineWidth = R < 60 ? 0.6 : 1;
      ctx.lineCap = 'butt';
      for (var b = from; b < to; b++) {
        var depth = (b + 0.5) / BUCKETS;                              // 0 back .. 1 front
        ctx.globalAlpha = (pal.ringBack + (pal.ringFront - pal.ringBack) * depth * depth * (3 - 2 * depth)) * fade;
        ctx.beginPath();
        for (var j = 0; j < NR; j++) {
          var base = j * (SEG + 1), bk = j * SEG, down = false;
          for (var k = 0; k < SEG; k++) {
            if (ringBk[bk + k] === b) {
              if (!down) { ctx.moveTo(ringX[base + k], ringY[base + k]); down = true; }
              ctx.lineTo(ringX[base + k + 1], ringY[base + k + 1]);
            } else down = false;
          }
        }
        ctx.stroke();
      }
      if (front) {
        // Over the hull a hairline of the page's ink would vanish: draw it there in the hull's own contrast.
        ctx.save();
        ctx.setTransform(cA, cB, cC, cD, cE, cF);
        ctx.clip(A.hull);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.strokeStyle = pal.ringHull;
        ctx.globalAlpha = pal.ringHullAlpha * fade;
        ctx.beginPath();
        var half = carrierW * 0.56;
        for (var jr = 0; jr < NR; jr++) {
          var b0 = jr * (SEG + 1), k0 = jr * SEG, pen = false;
          for (var s = 0; s < SEG; s++) {
            if (ringBk[k0 + s] >= from && Math.abs(ringX[b0 + s] - cx) < half) {
              if (!pen) { ctx.moveTo(ringX[b0 + s], ringY[b0 + s]); pen = true; }
              ctx.lineTo(ringX[b0 + s + 1], ringY[b0 + s + 1]);
            } else pen = false;
          }
        }
        ctx.stroke();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }

    function drawTrails(front         )       {
      ctx.strokeStyle = trailInk;
      ctx.lineCap = 'round';
      for (var q = 0; q < qCount; q++) {
        if (qFront[q] !== (front ? 1 : 0)) continue;
        ctx.globalAlpha = qA[q];
        ctx.lineWidth = qW[q];
        ctx.beginPath();
        ctx.moveTo(qX0[q], qY0[q]);
        ctx.lineTo(qX1[q], qY1[q]);
        ctx.stroke();
      }
      if (front && pal.trailHull) {
        var reach = carrierW * 0.56;
        ctx.save();
        ctx.setTransform(cA, cB, cC, cD, cE, cF);
        ctx.clip(A.hull);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.strokeStyle = pal.trailHull;
        for (q = 0; q < qCount; q++) {
          if (!qFront[q] || Math.abs(qX0[q] - cx) > reach || Math.abs(qY0[q] - cy) > reach * 0.5) continue;
          ctx.globalAlpha = qA[q];
          ctx.lineWidth = qW[q];
          ctx.beginPath();
          ctx.moveTo(qX0[q], qY0[q]);
          ctx.lineTo(qX1[q], qY1[q]);
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }

    function outlinePath(i        , dx        , dy        )       {
      var vb = i * NV;
      ctx.beginPath();
      ctx.moveTo(vX[vb + DRONE_OUTLINE[0]] + dx, vY[vb + DRONE_OUTLINE[0]] + dy);
      for (var k = 1; k < DRONE_OUTLINE.length; k++) ctx.lineTo(vX[vb + DRONE_OUTLINE[k]] + dx, vY[vb + DRONE_OUTLINE[k]] + dy);
      ctx.closePath();
    }

    function drawDrone(i        )       {
      var vb = i * NV, fb = i * NF, tones = droneTones, fog = dFog[i] * TONES, al = dAlpha[i];
      // The whole silhouette first, so no background shows through the seams between facets.
      outlinePath(i, 0, 0);
      ctx.fillStyle = tones[fog + fTone[fb]];
      if (al < 1) ctx.globalAlpha = al;                               // a fleet drone leaving or reaching the bay
      ctx.fill();
      if (dPx[i] > 4.5) {
        for (var n = 0; n < NF; n++) {
          var f = fOrder[fb + n], idx = DRONE_F[f];
          ctx.beginPath();
          ctx.moveTo(vX[vb + idx[0]], vY[vb + idx[0]]);
          for (var k = 1; k < idx.length; k++) ctx.lineTo(vX[vb + idx[k]], vY[vb + idx[k]]);
          ctx.closePath();
          ctx.fillStyle = tones[fog + fTone[fb + f]];
          ctx.fill();
        }
        outlinePath(i, 0, 0);
      }
      ctx.strokeStyle = droneLines[dFog[i]];
      ctx.lineWidth = dLine[i];
      ctx.globalAlpha = pal.lineAlpha * al;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    /** A fleet drone is drawn on the fleet's canvas: cut its silhouette out of this one, so nothing of the scene
     *  (a ring, the hull) adds to it. What text meets is the drone's own ink at its own alpha, never both. */
    function punchDrone(i        )       {
      outlinePath(i, 0, 0);
      ctx.globalCompositeOperation = 'destination-out';
      ctx.globalAlpha = dAlpha[i];
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }

    /** The fleet's canvas: the drones in depth order with their trails, and the hull's shape cut out of what is behind it. */
    function drawFleet(g                          , k                   , n        , split        )       {
      var j;
      ctx = g;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, k.width, k.height);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.lineJoin = 'round';
      droneTones = look.fleetDrone; droneLines = look.fleetLine; trailInk = pal.fleet ? pal.fleet.trail : pal.trail;
      drawTrails(false);
      for (j = 0; j < split; j++) drawDrone(dOrder[j]);
      ctx.globalCompositeOperation = 'destination-out';              // the hull hides them, here as on the scene's canvas
      ctx.setTransform(cA, cB, cC, cD, cE, cF);
      ctx.fill(A.hull);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      drawTrails(true);
      for (j = split; j < n; j++) drawDrone(dOrder[j]);
      droneTones = look.drone; droneLines = look.line; trailInk = pal.trail;
      ctx = mainCtx;
    }

    /** The shadow a drone in front drops on the hull. */
    function drawCast(i        )       {
      var reach = carrierW * 0.56;
      if (Math.abs(dX[i] - cx) > reach + dPx[i] || Math.abs(dY[i] - cy) > reach * 0.5 + dPx[i]) return;
      var lift = clamp(dZ[i], 0, 1);
      ctx.save();
      ctx.setTransform(cA, cB, cC, cD, cE, cF);
      ctx.clip(A.hull);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      outlinePath(i, dPx[i] * (0.10 + 0.22 * lift), dPx[i] * (0.14 + 0.30 * lift));
      ctx.fillStyle = pal.cast;
      ctx.globalAlpha = pal.castAlpha * smooth(0, 0.12, dZ[i]) * (1 - 0.35 * lift) * (1 - dFog[i] / (FOGS - 1)) * dAlpha[i];
      ctx.fill();
      ctx.restore();
    }

    function drawCarrier(t        , grow        )       {
      var s = carrierW / CARRIER_W * grow;
      var yaw = 3.2 * DEG * Math.sin(t * TAU / 19 + 0.6) + parX * 2.6 * DEG;
      var roll = 0.9 * DEG * Math.sin(t * TAU / 13 + 1.7);
      var pitch = 1 + 0.028 * Math.sin(t * TAU / 11 + 0.4) + parY * 0.035;
      var bob = carrierW * 0.012 * Math.sin(t * TAU / 7.3);
      var KC = 0.52;                                                  // the wing's plane, as the logo sees it
      var sy = Math.sin(yaw), cyw = Math.cos(yaw);
      var a = cyw, b = KC * sy * pitch, c = -sy / KC, d = cyw * pitch;
      var cr = Math.cos(roll), sr = Math.sin(roll);
      var a2 = cr * a - sr * b, b2 = sr * a + cr * b, c2 = cr * c - sr * d, d2 = sr * c + cr * d;
      var ox = cx * dpr, oy = (cy + bob) * dpr;

      /* glow underneath */
      var gs = carrierW / shadeW * grow;                              // sprite px -> CSS px
      ctx.setTransform(a2 * gs, b2 * gs, c2 * gs, d2 * gs, ox, oy + carrierW * pal.underDy * dpr);
      ctx.drawImage(shadeCanvas, -shadeCanvas.width / 2, -shadeCanvas.height / 2);

      cA = a2 * s * dpr; cB = b2 * s * dpr; cC = c2 * s * dpr; cD = d2 * s * dpr; cE = ox; cF = oy;
      ctx.setTransform(cA, cB, cC, cD, cE, cF);
      /* facets: each catches the light a little differently as the hull yaws */
      var lx = Math.sin(t * TAU / 19 + 0.6) * 0.8 + parX * 0.35 + 0.25 * Math.sin(t * TAU / 31);
      var ly = 0.55 * Math.sin(t * TAU / 23 + 2.1) + parY * 0.35;
      var rows = look.carrier, facets = A.facets, tiltX = A.tiltX, tiltY = A.tiltY;
      ctx.lineWidth = 0.7;
      for (var i = 0; i < facets.length; i++) {
        var m = clamp(tiltX[i] * lx + tiltY[i] * ly, -1, 1);
        var col = rows[i][Math.round((m + 1) * 0.5 * (LIGHTS - 1))];
        ctx.fillStyle = col; ctx.strokeStyle = col;
        ctx.fill(facets[i]); ctx.stroke(facets[i]);
      }
      /* panels, glints, the lit leading edge */
      for (i = 0; i < A.panels.length; i++) { ctx.fillStyle = look.panels[i]; ctx.fill(A.panels[i]); }
      var px = 1 / s;                                                 // one CSS px, in hull units
      if (carrierW > 90) {
        ctx.strokeStyle = pal.glint; ctx.lineWidth = Math.max(0.8, 0.7 * px);
        for (i = 0; i < A.glints.length; i++) ctx.stroke(A.glints[i]);
      }
      ctx.strokeStyle = pal.edge; ctx.globalAlpha = pal.edgeAlpha * (0.85 + 0.15 * clamp(-lx, -1, 1));
      ctx.lineWidth = Math.max(1.4, 0.9 * px);
      ctx.stroke(A.edge);
      ctx.globalAlpha = 1;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function draw()       {
      if (w < 2 || h < 2) return;
      var t = time, amb = ambient();
      if (introOn && t > INTRO_OVER) introOn = false;                 // every dash left during the fly-in has faded by now
      buildShade();
      if (fleetOn && !isStill()) advanceFleet(t);
      var n = compute(t);

      /* intro: the scene fades up, the carrier settles, the rings come in last */
      var rise = 1, grow = 1, ringFade = 1;
      if (introOn && t < 2.2) {
        rise = smooth(0, 0.5, t);
        var g = clamp(t / 1.2, 0, 1); g = 1 - g; grow = 1 - 0.045 * g * g * g;
        ringFade = smooth(0.15, 1.5, t);
      }
      const alpha = opts.intensity * (amb ? ORBIT_AMBIENT_ALPHA : 1) * rise;
      if (alpha !== shownAlpha) { shownAlpha = alpha; canvas.style.opacity = alpha.toFixed(3); if (fcanvas) fcanvas.style.opacity = canvas.style.opacity; }
      // A fleet's drones go to their own canvas, at their own alpha; without one (or without a fleet) they are drawn here.
      var fleetCtx = fleetOn ? kctx : null, fleetCanvas = kcanvas;
      if (fleetCtx && fleetCanvas) {
        var fleetAlpha = opts.intensity * ORBIT_FLEET_ALPHA[opts.theme];
        if (fleetAlpha !== shownFleetAlpha) { shownFleetAlpha = fleetAlpha; fleetCanvas.style.opacity = fleetAlpha.toFixed(3); }
      }
      droneTones = look.drone; droneLines = look.line; trailInk = pal.trail;

      ctx = mainCtx;
      if (fctx && fcanvas) { fctx.setTransform(1, 0, 0, 1, 0, 0); fctx.clearRect(0, 0, fcanvas.width, fcanvas.height); }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.lineJoin = 'round';                                         // a resized canvas forgets its state

      var i, k;
      drawRings(false, ringFade);
      if (fleetCtx) { for (i = 0; i < n && dZ[dOrder[i]] < 0; i++) punchDrone(dOrder[i]); }
      else {
        drawTrails(false);
        for (i = 0; i < n && dZ[dOrder[i]] < 0; i++) drawDrone(dOrder[i]);
      }
      drawCarrier(t, grow);
      if (fctx) { ctx = fctx; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.lineJoin = 'round'; }
      drawRings(true, ringFade);
      if (!fleetCtx) drawTrails(true);
      for (k = i; k < n; k++) drawCast(dOrder[k]);
      if (fleetCtx && fleetCanvas) {
        for (k = i; k < n; k++) punchDrone(dOrder[k]);
        drawFleet(fleetCtx, fleetCanvas, n, i);
      } else for (; i < n; i++) drawDrone(dOrder[i]);
      ctx = mainCtx;
    }

    /* ---------------- loop ---------------- */

    function shouldRun()          {
      return !stopped && !hidden && onScreen && !isStill() && w > 1 && h > 1;
    }

    function tick(ts        )       {
      raf = 0;
      if (!shouldRun()) return;
      if (!lastTs) { lastTs = ts; lastDraw = ts - FRAME; }
      var since = ts - lastDraw;
      if (since >= FRAME - 2) {                                       // else: a faster display, skip to stay at 60 fps
        lastDraw = since > FRAME * 3 ? ts : lastDraw + FRAME;
        var dt = (ts - lastTs) / 1000;
        lastTs = ts;
        if (dt > 0.1) dt = 0.1;
        var rate = opts.speed * (ambient() ? 0.55 : 1);
        if (introOn && time < 2.2 && rate < 1) rate = 1;              // the fly-in always plays out, at its own pace
        time += dt * rate;
        var ease = 1 - Math.exp(-dt / 0.45);
        parX += (parTX - parX) * ease; parY += (parTY - parY) * ease;
        if (Math.min(2, root.devicePixelRatio || 1) !== dpr) layout(); // moved to another display
        draw();
      }
      raf = root.requestAnimationFrame(tick);                         // after the draw: a frame that throws ends the loop
    }

    function refresh()       {
      if (stopped) return;
      if (isStill()) {
        if (raf) { root.cancelAnimationFrame(raf); raf = 0; }
        introOn = wantsIntro();
        time = opts.time != null ? opts.time : STILL;
        parX = parY = 0;
        if (fleetOn) settleFleet(false);                              // the fleet as it is, in place
        draw();
      } else if (!raf && shouldRun()) {
        lastTs = 0;
        raf = root.requestAnimationFrame(tick);
      }
    }

    /* ---------------- wiring ---------------- */

    function onResize()       {
      if (stopped) return;
      var reset = layout();
      if (!isStill() && (reset || !raf)) draw();                      // never leave a cleared canvas for the next tick
      refresh();
    }
    function onVisibility()       { hidden = document.hidden === true; if (hidden && raf) { root.cancelAnimationFrame(raf); raf = 0; } refresh(); }
    function onMotion()       { reduced = !!(mq && mq.matches); refresh(); }
    function onPointer(e              )       {
      if (!opts.parallax) { parTX = parTY = 0; return; }
      var k = ambient() ? 0.4 : 1;
      parTX = clamp(e.clientX / (root.innerWidth || 1) * 2 - 1, -1, 1) * k;
      parTY = clamp(e.clientY / (root.innerHeight || 1) * 2 - 1, -1, 1) * k;
    }

    let ro                        = null, io                              = null;
    if (typeof ResizeObserver === 'function') { ro = new ResizeObserver(onResize); ro.observe(container); }
    if (typeof IntersectionObserver === 'function') {
      io = new IntersectionObserver(function (entries) {
        onScreen = entries[entries.length - 1].isIntersecting;
        if (!onScreen && raf) { root.cancelAnimationFrame(raf); raf = 0; }
        refresh();
      });
      io.observe(container);
    }
    root.addEventListener('resize', onResize);
    root.addEventListener('pointermove', onPointer, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    if (mq) { if (mq.addEventListener) mq.addEventListener('change', onMotion); else (mq                    ).addListener?.(onMotion); }

    /** setFleet: null is the stock scene. The first fleet, an `instant` one, any fleet of a still frame and one given
     *  while nobody can see the scene (hidden tab, off screen) are placed, not flown: nothing is replayed later. */
    function setFleet(seats                                                , instant         )       {
      if (!seats) {
        if (!fleetOn) return;
        fleetOn = false;
        for (var i = 0; i < ND; i++) { dPhase[i] = DRONES[i].phase * TAU; dAlpha[i] = 1; sWant[i] = 0; sHas[i] = 0; sMode[i] = OFF; }
        oA = 1; oS = 1; oK = 0; oTr = 1;
        syncFleetCanvas();
        return;
      }
      for (var s = 0; s < ND; s++) { var seat = seats[s]; sWant[s] = seat === true ? 1 : typeof seat === 'number' && seat > 0 ? seat >>> 0 : 0; }
      var watched = !hidden && onScreen;
      if (!fleetOn || instant || isStill() || !watched) { fleetOn = true; settleFleet(!isStill() && watched); }
      syncFleetCanvas();
    }
    setFleet(options?.fleet, true);

    layout();
    if (!isStill()) draw();
    refresh();

    return {
      stop: function () {
        if (stopped) return;
        stopped = true;
        if (raf) { root.cancelAnimationFrame(raf); raf = 0; }
        if (ro) ro.disconnect();
        if (io) io.disconnect();
        root.removeEventListener('resize', onResize);
        root.removeEventListener('pointermove', onPointer);
        document.removeEventListener('visibilitychange', onVisibility);
        if (mq) { if (mq.removeEventListener) mq.removeEventListener('change', onMotion); else (mq                    ).removeListener?.(onMotion); }
        if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
        canvas.width = canvas.height = 0;
        attachFront(null);
        syncFleetCanvas();
        shadeCanvas.width = shadeCanvas.height = 0;
      },
      setOptions: function (partial) {
        if (stopped || !partial) return;
        var wasVariant = opts.variant;
        // The near half's element arrives after mount (the front layer registers in its own
        // effect), so `front` is applied here, not by assign(): it owns a canvas, not a value.
        if ('front' in partial) attachFront(partial.front ?? null);
        if ('over' in partial) { overHost = partial.over ?? null; syncFleetCanvas(); }
        assign(partial);
        look = buildLook(opts.theme); pal = look.p;
        // The fly-in belongs to the hero's mount: ambient never shows one, and no variant change starts one.
        if (wasVariant !== opts.variant && introOn && opts.variant === 'ambient') { introOn = false; time = START; }
        if (!opts.parallax) parTX = parTY = 0;
        shownAlpha = -1; shownFleetAlpha = -1;
        layout();
        if (!isStill()) draw();                                       // leaving still: go on from the frame it shows
        refresh();
      },
      setFleet: function (seats, instant) {
        if (stopped || (!seats && !fleetOn)) return;                  // the stock scene already: nothing to redraw
        var was = fleetOn;
        setFleet(seats, instant === true);
        // Placed drones, and the stock ones coming back, show at once; so does any fleet in a paused scene.
        if (!isStill() && (instant === true || !raf || was !== fleetOn)) draw();
        refresh();
      }
    };
  }


window.mountOrbit = mountOrbit;
})();
