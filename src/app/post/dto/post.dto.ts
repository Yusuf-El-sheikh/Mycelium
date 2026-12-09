import { z } from "zod";
import { postAttachmentsDto } from "../../attachment/dto/attachment.dto.js";

export const createPostDto = z.object({
    content: z.string().trim().min(1).max(5000).optional(),
    attachments: postAttachmentsDto
}).refine(
    (a) => {
        return !!a.content || a.attachments.length > 0;
    }, "Post must have content or attachments"
);

export const updatePostDto = z
    .strictObject({
        content: z.string().trim().min(1).max(5000).optional(),
        allowsComments: z.boolean().optional(),
    })
    .refine((d) => Object.keys(d).length > 0, "At least one field is required");

export type UpdatePostDto = z.infer<typeof updatePostDto>;
export type CreatePostDto = z.infer<typeof createPostDto>;      