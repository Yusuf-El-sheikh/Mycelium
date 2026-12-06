import { HydratedDocument, Types } from "mongoose";
import { AbstractRepository } from "../../../lib/db/abstract.repository.js";
import type { IPost } from "../interface/post.interface.js";
import { PostModel } from "../model/post.model.js";

export class PostRepository extends AbstractRepository<IPost> {
    constructor() {
        super(PostModel);
    }

    async findByUser(userId: string, skip: number, limit: number): Promise<HydratedDocument<IPost>[]> {
        return await this.model
            .find({ userId: new Types.ObjectId(userId), isDeleted: false })
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit);
    }
}