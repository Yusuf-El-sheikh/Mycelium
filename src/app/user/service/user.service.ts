// src/app/user/service/user.service.ts
import crypto from "node:crypto";
import { AppError } from "../../../lib/error/app.error.js";
import { FollowStatus } from "../../follow/enum/follow.enum.js";
import type { FollowRepository } from "../../follow/repository/follow.repository.js";
import type { UserRepository } from "../repository/user.repository.js";
import { type UpdateProfileDto, type PaginationDto, type SearchDto } from "../dto/user.dto.js";
import {
  toOwnProfile,
  toPublicProfile,
  toUserSummary,
  escapeRegex,
  toSkip,
  isDuplicateKeyError,
} from "../utils/user.utils.js";
import { fileTypeFromBuffer } from "file-type";
import type { StorageProvider, UploadInput } from "../../../pkg/storage/storage.provider.js";
import { logger } from "../../../pkg/logger/logger.js";

export class UserService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly followRepository: FollowRepository,
    private readonly storageProvider: StorageProvider
  ) { }

  // profile

  async getMe(userId: string) {
    return toOwnProfile(await this.findActiveOrThrow(userId));
  }

  async getProfile(viewerId: string, targetId: string) {
    const user = await this.findActiveOrThrow(targetId);
    const follow = viewerId === targetId ? null : await this.followRepository.findFollow(viewerId, targetId);
    return toPublicProfile(user, follow?.status ?? null);
  }

  async updateMe(userId: string, dto: UpdateProfileDto) {
    const user = await this.userRepository.updateProfile(userId, dto);
    if (!user) throw new AppError("Invalid action: User not found", 404);
    return toOwnProfile(user);
  }

  // privacy

  async setPrivacy(userId: string, isPrivate: boolean) {
    const user = await this.findActiveOrThrow(userId);
    if (user.isPrivate === isPrivate) return toOwnProfile(user);

    const updated = await this.userRepository.updateProfile(userId, { isPrivate });
    if (!updated) throw new AppError("Invalid action: User not found", 404);

    // a public account has nothing left to approve
    if (!isPrivate) await this.acceptAllPending(userId);

    return toOwnProfile(updated);
  }

  // follow 

  async follow(viewerId: string, targetId: string): Promise<{ status: FollowStatus }> {
    if (viewerId === targetId) throw new AppError("Invalid action: You cannot follow yourself", 400);

    const target = await this.findActiveOrThrow(targetId);
    const status = target.isPrivate ? FollowStatus.PENDING : FollowStatus.ACCEPTED;

    try {
      await this.followRepository.createFollow(viewerId, targetId, status);
    } catch (error) {
      // unique (follower, following) index: double click or retry
      if (isDuplicateKeyError(error)) {
        throw new AppError("Invalid action: Already following or requested", 409);
      }
      throw error;
    }

    // counters only count accepted follows
    if (status === FollowStatus.ACCEPTED) {
      await this.userRepository.incrementCounters(targetId, { followers: 1 });
      await this.userRepository.incrementCounters(viewerId, { following: 1 });
    }

    return { status };
  }

  // also cancels a pending request
  async unfollow(viewerId: string, targetId: string): Promise<void> {
    const removed = await this.followRepository.deleteFollow(viewerId, targetId);
    if (!removed) throw new AppError("Invalid action: You are not following this user", 404);

    if (removed.status === FollowStatus.ACCEPTED) {
      await this.userRepository.incrementCounters(targetId, { followers: -1 });
      await this.userRepository.incrementCounters(viewerId, { following: -1 });
    }
  }

  async getPendingRequests(userId: string, dto: PaginationDto) {
    const ids = await this.followRepository.findPendingFollowerIds(userId, toSkip(dto.page, dto.limit), dto.limit);
    const users = await this.userRepository.findManyByIds(ids, "userName profilePicPath");
    return users.map(toUserSummary);
  }

  async acceptRequest(userId: string, followerId: string): Promise<void> {
    const accepted = await this.followRepository.acceptPending(followerId, userId);
    if (!accepted) throw new AppError("Invalid action: Follow request not found", 404);

    await this.userRepository.incrementCounters(userId, { followers: 1 });
    await this.userRepository.incrementCounters(followerId, { following: 1 });
  }

  async declineRequest(userId: string, followerId: string): Promise<void> {
    const removed = await this.followRepository.deletePending(followerId, userId);
    if (!removed) throw new AppError("Invalid action: Follow request not found", 404);
  }

  // search / suggestions

  async search(viewerId: string, dto: SearchDto) {
    const users = await this.userRepository.searchByUserName(
      escapeRegex(dto.q),
      viewerId,
      toSkip(dto.page, dto.limit),
      dto.limit,
    );
    return users.map(toUserSummary);
  }

  async getSuggestions(userId: string, limit: number) {
    const followingIds = await this.followRepository.findFollowingIds(userId);

    const suggestedIds = await this.followRepository.findSuggestedIds(userId, followingIds, limit);
    const suggested = await this.userRepository.findManyByIds(suggestedIds, "userName profilePicPath");

    // not enough friends-of-friends (new account): fill with the most followed users
    let popular: typeof suggested = [];
    if (suggested.length < limit) {
      popular = await this.userRepository.findPopular(
        [userId, ...followingIds, ...suggestedIds],
        limit - suggested.length,
      );
    }

    return [...suggested, ...popular].map(toUserSummary);
  }

  // upload

  async updateProfilePicture(userId: string, buffer: Buffer) {
    const user = await this.findActiveOrThrow(userId);
    const fileType = await fileTypeFromBuffer(buffer);
    if (!fileType) {
      throw new AppError("Invalid action: Invalid file type", 400);
    }

    const key: string = `profile/${userId}/${crypto.randomUUID()}.${fileType.ext}`;
    const file: UploadInput = { key: key, buffer: buffer, contentType: fileType.mime };
    await this.storageProvider.upload(file);

    let updatedUser;
    try {
      updatedUser = await this.userRepository.updateProfile(user.id, { profilePicPath: key });
    } catch (error) {
      await this.storageProvider.delete(key);
      throw error;
    }

    if (!updatedUser) {
      await this.storageProvider.delete(key);
      throw new AppError("Invalid action: User not found", 404);
    }

    if (user.profilePicPath) {
      try {
        await this.storageProvider.delete(user.profilePicPath);
      } catch (error) {
        logger.warn("Failed to delete old profile picture", {
          userId,
          key: user.profilePicPath,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    return toOwnProfile(updatedUser);
  }

  async getProfilePicture(userId: string): Promise<{ buffer: Buffer; contentType: string }> {
    const user = await this.findActiveOrThrow(userId);
    if (!user.profilePicPath) throw new AppError("Invalid action: Image not found", 404);

    const buffer = await this.storageProvider.download(user.profilePicPath);
    if (!buffer) throw new AppError("Invalid action: Image not found", 404);

    const fileType = await fileTypeFromBuffer(buffer);
    let contentType: string;

    if (fileType) {
      contentType = fileType.mime;
    }
    
    else {
      contentType = "application/octet-stream";
    }
    
    return { buffer: buffer, contentType: contentType };
  }

  // private helpers

  private async findActiveOrThrow(userId: string) {
    const user = await this.userRepository.findActiveById(userId);
    if (!user) throw new AppError("Invalid action: User not found", 404);
    return user;
  }

  private async acceptAllPending(userId: string): Promise<void> {
    const followerIds = await this.followRepository.findPendingFollowerIds(userId);
    if (followerIds.length === 0) return;

    await this.followRepository.acceptAllPending(userId);
    await this.userRepository.incrementCounters(userId, { followers: followerIds.length });
    await this.userRepository.incrementFollowingForMany(followerIds, 1);
  }
}