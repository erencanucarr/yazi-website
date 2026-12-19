// Vendors the Orbit background from the yazi web UI.
//
//   node tools/sync-orbit.cjs
//
// Reads ../yazi/web/src/lib/backgrounds/orbit.ts (a sibling checkout of yazi),
// strips its TypeScript with Node's built-in module.stripTypeScriptTypes, folds
// the module's exports into an IIFE that exposes window.mountOrbit only, and
// writes assets/js/orbit.js.
//
// Manual refresh only: not part of the build or CI, and the output is committed.
// Needs Node v24 (stripTypeScriptTypes); Node prints an ExperimentalWarning for
// that API, which is harmless.
'use strict';
const { readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { stripTypeScriptTypes } = require('node:module');

const ROOT = join(__dirname, '..');
const SRC = join(ROOT, '..', 'yazi', 'web', 'src', 'lib', 'backgrounds', 'orbit.ts');
const OUT = join(ROOT, 'assets', 'js', 'orbit.js');

const body = stripTypeScriptTypes(readFileSync(SRC, 'utf8'), { mode: 'strip' })
  // The exports become the IIFE's own: drop the keyword, keep the declarations.
  // (Type-only exports are already blanked out by the strip.)
  .replace(/^export\s+/gm, '')
  .replace(/[ \t]+$/gm, '')
  .replace(/\n{3,}/g, '\n\n');

const banner = `/*!
 * orbit.js - the "Orbit" background of the yazi web UI, as a classic browser script.
 *
 * Vendored from ../yazi/web/src/lib/backgrounds/orbit.ts by tools/sync-orbit.cjs
 * (module.stripTypeScriptTypes, exports folded into an IIFE). Exposes
 * window.mountOrbit only; mounting is the page's own business.
 *
 * Do not edit by hand: edit the upstream file, run \`node tools/sync-orbit.cjs\`,
 * and commit both. Not part of the build or CI.
 *
 * The upstream file's own credits and notes follow.
 */
`;

writeFileSync(OUT, `${banner}(function () {
'use strict';

${body}

window.mountOrbit = mountOrbit;
})();
`);
console.log('wrote ' + OUT + ' from ' + SRC);
