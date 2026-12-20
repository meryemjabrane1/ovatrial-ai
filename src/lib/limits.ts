/** Largest patient file accepted. Kept under Vercel's 4.5 MB request-body limit so uploads also work when deployed. */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
export const MAX_UPLOAD_LABEL = "4 MB";
export const TOO_LARGE_MESSAGE = `The file is larger than ${MAX_UPLOAD_LABEL}. Upload a shorter extract of the record, or a compressed PDF.`;
