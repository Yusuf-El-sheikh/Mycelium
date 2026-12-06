import { Types } from "mongoose";
import type { AttachmentService } from "../../attachment/service/attachment.service.js";
import type { CreatePostDto } from "../dto/post.dto.js";
import type { PostRepository } from "../repository/post.repository.js";
import { toCreatedPost, toPostResponse } from "../utils/post.utils.js";
import type { FollowRepository } from "../../follow/repository/follow.repository.js";
import type { UserRepository } from "../../user/repository/user.repository.js";
import { AppError } from "../../../lib/error/app.error.js";
import { FollowStatus } from "../../follow/enum/follow.enum.js";
import type { PaginationDto } from "../../user/dto/user.dto.js";
import { toSkip } from "../../user/utils/user.utils.js";

export class PostService {
    constructor(
        private readonly postRepository: PostRepository,
        private readonly attachmentService: AttachmentService,
        private readonly userRepository: UserRepository,
        private readonly followRepository: FollowRepository,
    ) { }

    async createPost(userId: string, dto: CreatePostDto) {
        const pairs = await this.attachmentService.createUploads(userId, dto.attachments);
        const post = await this.postRepository.create({
            userId: new Types.ObjectId(userId),
            content: dto.content,
            attachmentsPaths: pairs.map((value) => {
                return value.key;
            })
        });

        return toCreatedPost(post, pairs);
    }

    async getUserPosts(viewerId: string, targetId: string, dto: PaginationDto) {
        const target = await this.userRepository.findActiveById(targetId);
        if (!target) throw new AppError("Invalid action: User not found", 404);

        if (target.isPrivate && viewerId !== targetId) {
            const follow = await this.followRepository.findFollow(viewerId, targetId);
            if (follow?.status !== FollowStatus.ACCEPTED) {
                throw new AppError("Invalid action: This account is private", 403);
            }
        }

        const posts = await this.postRepository.findByUser(targetId, toSkip(dto.page, dto.limit), dto.limit);

        return await Promise.all(
            posts.map(async (post) =>
                toPostResponse(post, await this.attachmentService.getDownloads(post.attachmentsPaths)),
            ),
        );
    }
}