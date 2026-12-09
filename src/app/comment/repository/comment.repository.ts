import { Types } from "mongoose";
import type { HydratedDocument } from "mongoose";
import { AbstractRepository } from "../../../lib/db/abstract.repository.js";
import type { IComment } from "../interface/comment.interface.js";
import { CommentModel } from "../model/comment.model.js";

export class CommentRepository extends AbstractRepository<IComment> {
    constructor() {
        super(CommentModel);
    }

    // parentId undefined = top-level comments (Mongo's null matches a missing field)
    async findByPost(postId: string, parentId: string | undefined, skip: number, limit: number): Promise<HydratedDocument<IComment>[]> {
        return await this.model
            .find({
                postId: new Types.ObjectId(postId),
                parentCommentId: parentId ? new Types.ObjectId(parentId) : null,
                isDeleted: false,
            })
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit);
    }
}