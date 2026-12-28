// Types of build-info.mjs for the unit tests.
export const buildInfoFile: string;
export function versionOf(headEpoch: number, historyEpochs: readonly number[]): string;
export function buildInfo(): { epoch: number; version: string };
