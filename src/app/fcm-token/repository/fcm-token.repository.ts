import { Types } from "mongoose";
import type { DeleteResult, UpdateResult } from "mongoose";
import { AbstractRepository } from "../../../lib/db/abstract.repository.js";
import type { IFcmToken } from "../interface/fcm-token.interface.js";
import { FcmTokenModel } from "../model/fcm-token.model.js";

const oid = (id: string | Types.ObjectId) => new Types.ObjectId(id);

export class FcmTokenRepository extends AbstractRepository<IFcmToken> {
    constructor() {
        super(FcmTokenModel);
    }

    // upsert: creates the token, or moves it to this user if it exists
    async register(userId: string, token: string): Promise<UpdateResult> {
        return await this.model.updateOne(
            { token },
            { $set: { userId: oid(userId) } },
            { upsert: true },
        );
    }

    async findTokensByUser(userId: string): Promise<string[]> {
        const rows = await this.find({ userId: oid(userId) }, "token");
        return rows.map((row) => row.token);
    }

    // dead-token cleanup
    async deleteByToken(token: string): Promise<DeleteResult> {
        return await this.deleteOne({ token });
    }

    // logout: userId in the filter so nobody can delete another user's token
    async deleteByTokenAndUser(token: string, userId: string): Promise<DeleteResult> {
        return await this.deleteOne({ token, userId: oid(userId) });
    }
}