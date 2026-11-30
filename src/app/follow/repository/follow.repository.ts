// src/app/follow/repository/follow.repository.ts
import { Types } from "mongoose";
import type { HydratedDocument } from "mongoose";
import { AbstractRepository } from "../../../lib/db/abstract.repository.js";
import type { IFollow } from "../interface/follow.interface.js";
import { FollowModel } from "../model/follow.model.js";
import { FollowStatus } from "../enum/follow.enum.js";

const oid = (id: string | Types.ObjectId) => new Types.ObjectId(id);

export class FollowRepository extends AbstractRepository<IFollow> {
    constructor() {
        super(FollowModel);
    }

    async createFollow(followerId: string, followingId: string, status: FollowStatus): Promise<HydratedDocument<IFollow>> {
        return await this.create({ followerId: oid(followerId), followingId: oid(followingId), status });
    }

    async findFollow(followerId: string, followingId: string): Promise<HydratedDocument<IFollow> | null> {
        return await this.findOne({ followerId: oid(followerId), followingId: oid(followingId) });
    }

    // returns the deleted doc, so the service knows whether it was accepted or pending
    async deleteFollow(followerId: string, followingId: string): Promise<HydratedDocument<IFollow> | null> {
        return await this.model.findOneAndDelete({ followerId: oid(followerId), followingId: oid(followingId) });
    }

    async deletePending(followerId: string, followingId: string): Promise<HydratedDocument<IFollow> | null> {
        return await this.model.findOneAndDelete({
            followerId: oid(followerId),
            followingId: oid(followingId),
            status: FollowStatus.PENDING,
        });
    }

    async acceptPending(followerId: string, followingId: string): Promise<HydratedDocument<IFollow> | null> {
        return await this.findOneAndUpdate(
            { followerId: oid(followerId), followingId: oid(followingId), status: FollowStatus.PENDING },
            { $set: { status: FollowStatus.ACCEPTED } },
        );
    }

    async acceptAllPending(userId: string) {
        return await this.updateMany(
            { followingId: oid(userId), status: FollowStatus.PENDING },
            { $set: { status: FollowStatus.ACCEPTED } },
        );
    }

    // limit 0 = no limit in Mongo, so the defaults return everything
    async findPendingFollowerIds(userId: string, skip = 0, limit = 0): Promise<Types.ObjectId[]> {
        const rows = await this.model
            .find({ followingId: oid(userId), status: FollowStatus.PENDING }, "followerId")
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit);
        return rows.map((row) => row.followerId);
    }

    async findFollowingIds(userId: string): Promise<Types.ObjectId[]> {
        const rows = await this.find({ followerId: oid(userId), status: FollowStatus.ACCEPTED }, "followingId");
        return rows.map((row) => row.followingId);
    }

    // friends-of-friends: accounts followed by the people I follow, ranked by how many of them follow it
    // user is me, following ids are my friends, limit is how many suggestions i want
    async findSuggestedIds(userId: string, followingIds: Types.ObjectId[], limit: number): Promise<Types.ObjectId[]> {
        const rows = await this.model.aggregate<{ _id: Types.ObjectId }>([
            {
                $match: {
                    followerId: { $in: followingIds },
                    followingId: { $nin: [oid(userId), ...followingIds] },
                    status: FollowStatus.ACCEPTED,
                },
            },
            { $group: { _id: "$followingId", mutuals: { $sum: 1 } } },
            { $sort: { mutuals: -1 } },
            { $limit: limit },
        ]);
        return rows.map((row) => row._id);
    }
}