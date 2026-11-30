// src/app/user/service/user.service.ts
import { AppError } from "../../../lib/error/app.error.js";
import { FollowStatus } from "../../follow/enum/follow.enum.js";
import type { FollowRepository } from "../../follow/repository/follow.repository.js";
import type { UserRepository } from "../repository/user.repository.js";
import type { UpdateProfileDto, PaginationDto, SearchDto } from "../dto/user.dto.js";
import {
  toOwnProfile,
  toPublicProfile,
  toUserSummary,
  escapeRegex,
  toSkip,
  isDuplicateKeyError,
} from "../utils/user.utils.js";

export class UserService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly followRepository: FollowRepository,
  ) {}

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