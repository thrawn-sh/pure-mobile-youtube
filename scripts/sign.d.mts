// Types of sign.mjs for the unit tests.
export const channels: readonly string[];
export const approvalMilliseconds: number;
export function signArguments(options: { channel: string; sourceArchive: string; signedDirectory: string }): string[];
