import type { HydratedDocument, Types, UpdateResult, UpdateQuery } from "mongoose";
import { AbstractRepository } from "../../../lib/db/abstract.repository.js";
import type { IUser } from "../interface/user.interface.js"
import { UserModel } from "../model/user.model.js"
import { Provider } from "../enum/user.enum.js";

export class UserRepository extends AbstractRepository<IUser> {

    constructor() {
        super(UserModel);
    }

    async findByEmail(email: string, includePassword: boolean = false): Promise<HydratedDocument<IUser> | null> {
        return await this.findOne({ email: email, isDeleted: false }, includePassword ? "+password" : undefined);
    }

    async findByGoogleId(googleId: string): Promise<HydratedDocument<IUser> | null> {
        return await this.findOne({ googleId: googleId, isDeleted: false });
    }

    async linkGoogle(id: Types.ObjectId | string, googleId: string, clearPassword: boolean): Promise<UpdateResult> {
        const update: UpdateQuery<IUser> = clearPassword
            ? {
                $set: { googleId, isEmailVerified: true, provider: Provider.GOOGLE },
                $unset: { password: 1 },
            }
            : { $set: { googleId, isEmailVerified: true } };

        return await this.updateOne({ _id: id, isDeleted: false }, update);
    }

    async markEmailVerified(id: Types.ObjectId | string): Promise<UpdateResult> {
        return await this.updateOne({ _id: id, isDeleted: false }, { $set: { isEmailVerified: true } });
    }

    async updatePassword(id: Types.ObjectId | string, hashedPassword: string): Promise<UpdateResult> {
        return await this.updateOne({ _id: id, isDeleted: false }, { $set: { password: hashedPassword, passwordChangedAt: new Date() } });
    }

    async findActiveById(id: Types.ObjectId | string): Promise<HydratedDocument<IUser> | null> {
        return await this.findOne({ _id: id, isDeleted: false });
    }

    async updateProfile(id: Types.ObjectId | string, fields: Partial<IUser>): Promise<HydratedDocument<IUser> | null> {
        return await this.findOneAndUpdate({ _id: id, isDeleted: false }, { $set: fields });
    }

    async incrementCounters(id: Types.ObjectId | string, delta: { followers?: number; following?: number }): Promise<UpdateResult> {
        return await this.updateOne(
            { _id: id, isDeleted: false },
            { $inc: { followersCount: delta.followers ?? 0, followingCount: delta.following ?? 0 } },
        );
    }

    async incrementFollowingForMany(ids: Types.ObjectId[], by: number): Promise<UpdateResult> {
        return await this.updateMany({ _id: { $in: ids } }, { $inc: { followingCount: by } });
    }

    async findManyByIds(ids: Types.ObjectId[], select?: string): Promise<HydratedDocument<IUser>[]> {
        return await this.find({ _id: { $in: ids }, isDeleted: false }, select);
    }

    async searchByUserName(escapedPrefix: string, excludeId: string, skip: number, limit: number): Promise<HydratedDocument<IUser>[]> {
        return await this.model
            .find(
                { userName: { $regex: `^${escapedPrefix}`, $options: "i" }, _id: { $ne: excludeId }, isDeleted: false },
                "userName profilePicPath",
            )
            .sort({ userName: 1 })
            .skip(skip)
            .limit(limit);
    }

    async findPopular(excludeIds: Array<Types.ObjectId | string>, limit: number): Promise<HydratedDocument<IUser>[]> {
        return await this.model
            .find({ _id: { $nin: excludeIds }, isDeleted: false }, "userName profilePicPath")
            .sort({ followersCount: -1 })
            .limit(limit);
    }
}