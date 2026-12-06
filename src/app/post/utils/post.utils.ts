import type { HydratedDocument } from "mongoose";
import type { IPost } from "../interface/post.interface.js";

type PostDoc = HydratedDocument<IPost>;

export function toCreatedPost(
    post: PostDoc,
    uploads: { key: string; uploadUrl: string }[],
) {
    return {
        id: post._id.toString(),
        content: post.content,
        allowsComments: post.allowsComments,
        commentsCount: post.commentsCount,
        reactionsCount: post.reactionsCount,
        createdAt: post.createdAt,
        uploads,
    };
}

export function toPostResponse(post: PostDoc, attachments: { key: string; url: string }[]) {
    return {
        id: post._id.toString(),
        content: post.content,
        allowsComments: post.allowsComments,
        commentsCount: post.commentsCount,
        reactionsCount: post.reactionsCount,
        createdAt: post.createdAt,
        attachments,
    };
}