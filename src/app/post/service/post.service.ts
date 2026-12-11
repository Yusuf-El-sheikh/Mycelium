import { Types } from "mongoose";
import type { AttachmentService } from "../../attachment/service/attachment.service.js";
import type { CreatePostDto, UpdatePostDto } from "../dto/post.dto.js";
import type { PostRepository } from "../repository/post.repository.js";
import { toCreatedPost, toPostResponse } from "../utils/post.utils.js";
import type { FollowRepository } from "../../follow/repository/follow.repository.js";
import type { UserRepository } from "../../user/repository/user.repository.js";
import { AppError } from "../../../lib/error/app.error.js";
import { FollowStatus } from "../../follow/enum/follow.enum.js";
import type { PaginationDto } from "../../user/dto/user.dto.js";
import { toSkip } from "../../user/utils/user.utils.js";
import type { CommentRepository } from "../../comment/repository/comment.repository.js";

export class PostService {
    constructor(
        private readonly postRepository: PostRepository,
        private readonly attachmentService: AttachmentService,
        private readonly userRepository: UserRepository,
        private readonly followRepository: FollowRepository,
        private readonly commentRepository: CommentRepository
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

    async getPost(viewerId: string, postId: string) {
        const post = await this.findVisiblePost(viewerId, postId);
        return toPostResponse(post, await this.attachmentService.getDownloads(post.attachmentsPaths));
    }

    async updatePost(userId: string, postId: string, dto: UpdatePostDto) {
        const post = await this.postRepository.findOne({ _id: postId, isDeleted: false });
        if (!post) throw new AppError("Invalid action: Post not found", 404);
        if (post.userId.toString() !== userId) throw new AppError("Invalid action: You do not own this post", 403);

        const updated = await this.postRepository.findOneAndUpdate(
            { _id: post._id, isDeleted: false },
            { $set: dto },
        );
        if (!updated) throw new AppError("Invalid action: Post not found", 404);

        return toPostResponse(updated, await this.attachmentService.getDownloads(updated.attachmentsPaths));
    }

    async deletePost(userId: string, postId: string): Promise<void> {
        //check post exists
        const post = await this.postRepository.findById(postId);

        if (!post) {
            throw new AppError("Invalid action: Post not found", 404);
        }

        // check ownership
        if (post.userId.toString() !== userId) {
            throw new AppError("Invalid action: You do not own this post", 403);
        }

        // posts exists now we must fetch all its attachments before deleting it
        const attachments: string[] = post.attachmentsPaths;

        // now we must get all comments so we can get their attachments keys
        const commentAttachments = await this.commentRepository.find({ postId: post._id }, "attachmentsPaths");

        // now we safely delete post and comments
        await this.commentRepository.deleteMany({ postId: post._id });
        await this.postRepository.deleteOne({ _id: post._id });

        // flatten the comment attachments array of attachments
        const flatCommentsAttachments = commentAttachments.flatMap((value) => {
            return value.attachmentsPaths;
        });

        const allKeys = [...attachments, ...flatCommentsAttachments];

        await this.attachmentService.deleteAttachments(allKeys);
    }

    async findVisiblePost(viewerId: string, postId: string) {
        const post = await this.postRepository.findOne({ _id: postId, isDeleted: false });
        if (!post) throw new AppError("Invalid action: Post not found", 404);

        const author = await this.userRepository.findActiveById(post.userId);
        if (!author) throw new AppError("Invalid action: Post not found", 404);

        if (author.isPrivate && post.userId.toString() !== viewerId) {
            const follow = await this.followRepository.findFollow(viewerId, post.userId.toString());
            if (follow?.status !== FollowStatus.ACCEPTED) {
                throw new AppError("Invalid action: This account is private", 403);
            }
        }
        return post;
    }

}