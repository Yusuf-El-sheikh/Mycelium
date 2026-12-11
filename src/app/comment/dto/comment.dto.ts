import { z } from "zod";
import { commentAttachmentsDto } from "../../attachment/dto/attachment.dto.js";
import { objectIdSchema, paginationDto } from "../../user/dto/user.dto.js";

export const createCommentDto = z.object({
    content: z.string().trim().min(1).max(2000).optional(),
    attachments: commentAttachmentsDto,
    parentCommentId: objectIdSchema.optional(),
}).refine(
    (a) => !!a.content || a.attachments.length > 0,
    "Comment must have content or attachments",
);

export const getCommentsDto = paginationDto.extend({
    parentCommentId: objectIdSchema.optional(),
});

export const updateCommentDto = z.strictObject({
    content: z.string().trim().min(1).max(2000),
});

export type UpdateCommentDto = z.infer<typeof updateCommentDto>;
export type CreateCommentDto = z.infer<typeof createCommentDto>;
export type GetCommentsDto = z.infer<typeof getCommentsDto>;