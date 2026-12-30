import assert from 'node:assert/strict'
import type * as fc from 'fast-check'

// Zero runs would pass without checking a single site.
const parseSetting = (value: string): number => {
  const number = Number(value)

  assert(Number.isInteger(number) && number > 0, `Expected a whole number above 0, got "${value}"`)

  return number
}

// Raise for a longer run, as `PROPERTY_RUNS=3000 bun test src/e2e --timeout 1200000`.
// biome-ignore lint/style/noProcessEnv: The run count is one of the two settings of the random tests.
const numRuns = parseSetting(process.env.PROPERTY_RUNS ?? '300')

// A fixed seed, so a run and its failure replay the same on CI.
// biome-ignore lint/style/noProcessEnv: The seed is the other setting of the random tests.
const seed = parseSetting(process.env.PROPERTY_SEED ?? '20261229')

export const runOptions: fc.Parameters<unknown> = { numRuns, seed }
