import { z } from "zod";
import { MAX_ATTACHMENTS, MAX_ATTACHMENT_SIZE } from "../constants/attachment.constants.js";

const size = z.number().int().positive().max(MAX_ATTACHMENT_SIZE);

export const postAttachmentsDto = z
  .array(
    z.strictObject({
      contentType: z.enum(["image/png", "image/jpeg", "image/webp", "image/gif", "video/mp4", "video/webm", "video/quicktime"]),
      size,
    }),
  )
  .max(MAX_ATTACHMENTS)
  .default([]);

export const commentAttachmentsDto = z
  .array(
    z.strictObject({
      contentType: z.enum(["image/png", "image/jpeg", "image/webp", "image/gif"]),
      size,
    }),
  )
  .max(MAX_ATTACHMENTS)
  .default([]);

export const messageAttachmentsDto = z
  .array(
    z.strictObject({
      contentType: z.enum([
        "image/png", "image/jpeg", "image/webp", "image/gif", "application/pdf",
        "video/mp4", "video/webm", "video/quicktime",
        "audio/mpeg", "audio/mp4", "audio/webm", "audio/ogg",
      ]),
      size,
    }),
  )
  .max(MAX_ATTACHMENTS)
  .default([]);