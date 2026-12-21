import type { Types } from "mongoose";

export interface IFcmToken {
  userId: Types.ObjectId;
  token: string;
  createdAt?: Date;
  updatedAt?: Date;
}