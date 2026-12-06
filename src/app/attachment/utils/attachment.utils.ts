import crypto from "node:crypto";
import { MIME_EXTENSIONS, type MimeType } from "../constants/attachment.constants.js";

// the one place the prefix format lives
function userPrefix(userId: string): string {
  return `attachments/${userId}/`;
}

export function buildKey(userId: string, contentType: MimeType): string {
  return `${userPrefix(userId)}${crypto.randomUUID()}.${MIME_EXTENSIONS[contentType]}`;
}

export function isOwnedKey(key: string, userId: string): boolean {
  return key.startsWith(userPrefix(userId));
}