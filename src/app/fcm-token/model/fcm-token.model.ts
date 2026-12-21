import { Schema, model } from "mongoose";
import type { IFcmToken } from "../interface/fcm-token.interface.js";

const fcmTokenSchema = new Schema<IFcmToken>(
    {
        userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
        token: { type: String, required: true },
    },
    { timestamps: true },
);

fcmTokenSchema.index({ token: 1 }, { unique: true });
fcmTokenSchema.index({ userId: 1 });

export const FcmTokenModel = model<IFcmToken>("FcmToken", fcmTokenSchema);