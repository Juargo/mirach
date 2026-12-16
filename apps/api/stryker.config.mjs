// Mutation testing of the money domain (ADR-010 §2, #165).
//
// Stryker plants one small bug (a mutant) per run — `>` to `>=`, `+` to `-`,
// a removed `return` — and runs the unit tests against it. A mutant that no
// test kills is a missing assertion. The scope is limited to the files that
// compute money (50/30/20 split, traffic light, annual summary, BigInt
// mapper) because the run costs one test pass per mutant.
//
// Run: `pnpm api test:mutation`. CI runs it only when one of these files
// changes, and fails below `thresholds.break`.
/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
export default {
  testRunner: 'vitest',
  // pnpm installs packages isolated, so Stryker's default plugin discovery
  // (siblings of @stryker-mutator/core) finds nothing: name the runner.
  plugins: ['@stryker-mutator/vitest-runner'],
  vitest: {
    configFile: 'vitest.config.ts',
    // Run only the specs that import the mutated file, not the whole suite.
    related: true,
  },
  mutate: [
    'src/domain/value-objects/resumen-mes.ts',
    'src/domain/value-objects/estado-semaforo.ts',
    'src/domain/value-objects/semaforo-detalle.ts',
    'src/domain/value-objects/resumen-anual.ts',
    'src/infrastructure/persistence/transaccion.mapper.ts',
  ],
  coverageAnalysis: 'perTest',
  // The money code is pure and has no loops that a mutant can make endless,
  // so a timeout here means a loaded machine, not a detected mutant. With the
  // default factor (1.5) a busy runner counted equivalent mutants as
  // timeouts, which Stryker scores as killed, and the 100 gate flaked.
  timeoutFactor: 4,
  reporters: ['clear-text', 'progress', 'html'],
  htmlReporter: { fileName: 'reports/mutation/index.html' },
  tempDirName: '.stryker-tmp',
  // ADR-010 §2: every surviving mutant is a missing test. An equivalent
  // mutant is justified in place with a `Stryker disable` comment instead.
  thresholds: { high: 100, low: 100, break: 100 },
};
