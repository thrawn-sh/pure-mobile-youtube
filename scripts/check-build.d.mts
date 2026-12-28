// Types of check-build.mjs for the unit tests.
export interface Task {
  workflow_id: string;
  head_sha: string;
  run_number: number;
  status: string;
  url: string;
}
export const buildWorkflow: string;
export function buildVerdict(tasks: readonly Task[], sha: string): { ok: boolean; reason: string };
