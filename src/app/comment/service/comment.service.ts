import { Types } from "mongoose";
import { AppError } from "../../../lib/error/app.error.js";
import type { AttachmentService } from "../../attachment/service/attachment.service.js";
import { FollowStatus } from "../../follow/enum/follow.enum.js";
import type { FollowRepository } from "../../follow/repository/follow.repository.js";
import type { PostRepository } from "../../post/repository/post.repository.js";
import type { UserRepository } from "../../user/repository/user.repository.js";
import { toSkip } from "../../user/utils/user.utils.js";
import type { CommentRepository } from "../repository/comment.repository.js";
import type { CreateCommentDto, GetCommentsDto } from "../dto/comment.dto.js";
import { toCommentResponse, toCreatedComment } from "../utils/comment.utils.js";

export class CommentService {
    constructor(
        private readonly commentRepository: CommentRepository,
        private readonly postRepository: PostRepository,
        private readonly userRepository: UserRepository,
        private readonly followRepository: FollowRepository,
        private readonly attachmentService: AttachmentService,
    ) { }

    async createComment(userId: string, postId: string, dto: CreateCommentDto) {
        const post = await this.findVisiblePost(userId, postId);
        if (!post.allowsComments) throw new AppError("Invalid action: Comments are disabled", 403);

        if (dto.parentCommentId) {
            const parent = await this.commentRepository.findOne({
                _id: dto.parentCommentId, postId: post._id, isDeleted: false,
            });
            if (!parent) throw new AppError("Invalid action: Parent comment not found", 404);
            if (parent.parentCommentId) throw new AppError("Invalid action: Cannot reply to a reply", 400);
        }

        const uploads = await this.attachmentService.createUploads(userId, dto.attachments);
        const comment = await this.commentRepository.create({
            userId: new Types.ObjectId(userId),
            postId: post._id,
            content: dto.content,
            parentCommentId: dto.parentCommentId ? new Types.ObjectId(dto.parentCommentId) : undefined,
            attachmentsPaths: uploads.map((u) => u.key),
        });

        await this.postRepository.updateOne({ _id: post._id }, { $inc: { commentsCount: 1 } });

        return toCreatedComment(comment, uploads);
    }

    async getComments(viewerId: string, postId: string, dto: GetCommentsDto) {
        await this.findVisiblePost(viewerId, postId);
        const comments = await this.commentRepository.findByPost(
            postId, dto.parentCommentId, toSkip(dto.page, dto.limit), dto.limit,
        );
        return await Promise.all(
            comments.map(async (c) =>
                toCommentResponse(c, await this.attachmentService.getDownloads(c.attachmentsPaths)),
            ),
        );
    }

    // post exists, isn't deleted, and the viewer may see its author's content
    private async findVisiblePost(viewerId: string, postId: string) {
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