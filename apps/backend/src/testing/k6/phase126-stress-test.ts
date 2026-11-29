/**
 * Phase 126 k6 entrypoint — canonical stress-test lane selector.
 * SSOT: schema.md + filefolder.md | RAM<30MB | slip<1s | R2 zero-egress
 * - The three load bodies stay in test/k6/phase126-*.js (plain JS for the k6
 *   runtime, outside workspace typechecking). This entrypoint imports them
 *   and re-exports the selected lane's options + default VU function, so
 *   the canonical file actually exercises the load test. Select with
 *   `-e SCENARIO=read|write|mixed` (default: read).
 * - Zero new deps.
 */
// Plain-JS k6 modules have no workspace type declarations (k6 owns them).
// @ts-expect-error k6 runtime module — not workspace-typechecked
import { options as readOptions, default as readScenario } from '../../../../../test/k6/phase126-read-heavy.js';
// @ts-expect-error k6 runtime module — not workspace-typechecked
import { options as writeOptions, default as writeScenario } from '../../../../../test/k6/phase126-write-heavy.js';
// @ts-expect-error k6 runtime module — not workspace-typechecked
import { options as mixedOptions, default as mixedScenario } from '../../../../../test/k6/phase126-mixed-peak.js';

declare const __ENV: Record<string, string | undefined>;

type ScenarioKey = 'read' | 'write' | 'mixed';

interface K6Lane {
  options: Record<string, unknown>;
  default: () => void;
}

const lanes: Record<ScenarioKey, K6Lane> = {
  read: { options: readOptions, default: readScenario },
  write: { options: writeOptions, default: writeScenario },
  mixed: { options: mixedOptions, default: mixedScenario },
};

const requested = (
  typeof __ENV !== 'undefined' ? __ENV['SCENARIO'] ?? 'read' : 'read'
).toLowerCase() as ScenarioKey;
export const scenario: ScenarioKey = requested in lanes ? requested : 'read';
const lane = lanes[scenario];

/** k6 consumes the selected lane's options on the entrypoint. */
export const options = lane.options;

/** k6 VU body — delegates straight to the canonical scenario. */
export default function (): void {
  lane.default();
}
