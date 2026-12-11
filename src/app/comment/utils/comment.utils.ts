import type { HydratedDocument } from "mongoose";
import type { IComment } from "../interface/comment.interface.js";

type CommentDoc = HydratedDocument<IComment>;

export function toCreatedComment(c: CommentDoc, uploads: { key: string; uploadUrl: string }[]) {
    return {
        id: c._id.toString(),
        postId: c.postId.toString(),
        parentCommentId: c.parentCommentId?.toString(),
        content: c.content,
        createdAt: c.createdAt,
        uploads,
    };
}

export function toCommentResponse(c: CommentDoc, attachments: { key: string; url: string }[]) {
    return {
        id: c._id.toString(),
        postId: c.postId.toString(),
        userId: c.userId.toString(),
        parentCommentId: c.parentCommentId?.toString(),
        content: c.content,
        createdAt: c.createdAt,
        attachments,
    };
}