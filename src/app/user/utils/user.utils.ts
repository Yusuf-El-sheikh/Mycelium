import type { HydratedDocument } from "mongoose";
import type { IUser } from "../interface/user.interface.js";
import type { FollowStatus } from "../../follow/enum/follow.enum.js";

type UserDoc = HydratedDocument<IUser>;

// response mappers: whitelist the fields, so password and other private fields can't leak so its like a dto but for responses
// so those get my user document and pick what they want depending on what they wanna show to whom then return the new filtered object
export function toOwnProfile(user: UserDoc) {
  return {
    id: user._id.toString(),
    userName: user.userName,
    email: user.email,
    phoneNumber: user.phoneNumber,
    gender: user.gender,
    dob: user.dob,
    profilePicPath: user.profilePicPath,
    provider: user.provider,
    isEmailVerified: user.isEmailVerified,
    isPrivate: user.isPrivate,
    followersCount: user.followersCount,
    followingCount: user.followingCount,
    createdAt: user.createdAt,
  };
}

export function toPublicProfile(user: UserDoc, followStatus: FollowStatus | null) {
  return {
    id: user._id.toString(),
    userName: user.userName,
    profilePicPath: user.profilePicPath,
    isPrivate: user.isPrivate,
    followersCount: user.followersCount,
    followingCount: user.followingCount,
    followStatus, // null = viewer doesn't follow, or is looking at their own profile
  };
}

export function toUserSummary(user: UserDoc) {
  return {
    id: user._id.toString(),
    userName: user.userName,
    profilePicPath: user.profilePicPath,
  };
}

// user input goes into a regex, so special characters must be escaped
export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function toSkip(page: number, limit: number): number {
  return (page - 1) * limit;
}

export function isDuplicateKeyError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === 11000;
}