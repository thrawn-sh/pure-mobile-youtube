// Types of sign.mjs for the unit tests.
export const channels: readonly string[];
export const approvalMilliseconds: number;
export const listingFile: string;
export const approvalNotesFile: string;
export function amoMetadata(options: { channel: string; listing: Record<string, unknown> & { version?: Record<string, unknown> }; approvalNotes: string }): {
  version: Record<string, unknown>;
  [field: string]: unknown;
};
export function signArguments(options: { channel: string; sourceArchive: string; signedDirectory: string; metadataFile: string }): string[];
