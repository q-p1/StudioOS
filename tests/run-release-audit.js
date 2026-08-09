/**
 * StudioOS — Release audit entry point
 * ============================================================================
 * Runs every permanent, release-critical suite in turn and reports one summary.
 *
 *   node tests/run-release-audit.js
 *
 * EXIT CODES
 *   0  every suite passed
 *   1  at least one suite failed
 *   2  at least one suite skipped and none failed — required tooling
 *      (Playwright, or the requested browser) was unavailable.
 *
 *   A real failure always wins over a skip. Otherwise ANY skip exits 2, not
 *   just an all-skipped run: a partially skipped audit is not a green audit,
 *   and exiting 0 there let a run where most assertions never executed read as
 *   success to anything checking the exit code.
 */
'use strict';

const path = require('path');
const { spawnSync } = require('child_process');
const { EXIT_SKIPPED } = require('./helpers');

const SUITES = [
  ['boot-and-routes.test.js', 'Application boot and routing'],
  ['persistence.test.js', 'Persistence and editor flush'],
  ['backup-and-recovery.test.js', 'Backup, recovery and multi-tab'],
  ['accessibility.test.js', 'Accessibility release smoke'],
  ['responsive-390.test.js', 'Responsive regression at 390px'],
];

const results = [];
let failed = 0;
let skipped = 0;

for (const [file, label] of SUITES) {
  const run = spawnSync(process.execPath, [path.join(__dirname, file)], {
    stdio: 'inherit',
    env: process.env,
  });
  const code = run.status;
  let status = 'PASS';
  if (code === EXIT_SKIPPED) {
    status = 'SKIPPED';
    skipped += 1;
  } else if (code !== 0) {
    status = 'FAIL';
    failed += 1;
  }
  results.push({ file, label, status, code });
}

console.log('\n' + '='.repeat(68));
console.log('RELEASE AUDIT SUMMARY');
console.log('='.repeat(68));
results.forEach((r) => {
  console.log(`  ${r.status.padEnd(8)} ${r.label.padEnd(36)} ${r.file}`);
});
console.log('-'.repeat(68));
console.log(`  suites: ${results.length}   failed: ${failed}   skipped: ${skipped}`);
console.log('='.repeat(68));

if (failed > 0) process.exit(1);
if (skipped > 0) {
  console.log(
    skipped === results.length
      ? 'Every suite was skipped — this is NOT a pass.'
      : `${skipped} of ${results.length} suites were skipped — this is NOT a pass.`
  );
  process.exit(EXIT_SKIPPED);
}
process.exit(0);
