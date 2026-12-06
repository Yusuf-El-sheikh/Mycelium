export const MIME_EXTENSIONS = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "application/pdf": "pdf",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
  "audio/mpeg": "mp3",
  "audio/mp4": "m4a",
  "audio/webm": "webm",
  "audio/ogg": "ogg",
} as const;

// attachment.constants.ts
export type MimeType = keyof typeof MIME_EXTENSIONS;
export const MAX_ATTACHMENTS = 10;
export const MAX_ATTACHMENT_SIZE = 50 * 1024 * 1024; // placeholder
export const PRESIGNED_UPLOAD_EXPIRY = 5 * 60;
export const PRESIGNED_DOWNLOAD_EXPIRY = 60 * 60;