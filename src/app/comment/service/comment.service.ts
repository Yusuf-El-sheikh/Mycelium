import { Types } from "mongoose";
import { AppError } from "../../../lib/error/app.error.js";
import type { AttachmentService } from "../../attachment/service/attachment.service.js";
import type { PostRepository } from "../../post/repository/post.repository.js";
import { toSkip } from "../../user/utils/user.utils.js";
import type { CommentRepository } from "../repository/comment.repository.js";
import type { CreateCommentDto, GetCommentsDto, UpdateCommentDto } from "../dto/comment.dto.js";
import { toCommentResponse, toCreatedComment } from "../utils/comment.utils.js";
import type { PostService } from "../../post/service/post.service.js";

export class CommentService {
    constructor(
        private readonly commentRepository: CommentRepository,
        private readonly postRepository: PostRepository,
        private readonly attachmentService: AttachmentService,
        private readonly postService: PostService
    ) { }

    async createComment(userId: string, postId: string, dto: CreateCommentDto) {
        const post = await this.postService.findVisiblePost(userId, postId);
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
        await this.postService.findVisiblePost(viewerId, postId);
        const comments = await this.commentRepository.findByPost(
            postId, dto.parentCommentId, toSkip(dto.page, dto.limit), dto.limit,
        );
        return await Promise.all(
            comments.map(async (c) =>
                toCommentResponse(c, await this.attachmentService.getDownloads(c.attachmentsPaths)),
            ),
        );
    }

    async getComment(viewerId: string, commentId: string) {
        const comment = await this.commentRepository.findOne({ _id: commentId });
        if (!comment) throw new AppError("Invalid action: Comment not found", 404);

        await this.postService.findVisiblePost(viewerId, comment.postId.toString());

        return toCommentResponse(comment, await this.attachmentService.getDownloads(comment.attachmentsPaths));
    }

    async updateComment(userId: string, commentId: string, dto: UpdateCommentDto) {
        const comment = await this.commentRepository.findOne({ _id: commentId });
        if (!comment) throw new AppError("Invalid action: Comment not found", 404);

        if (comment.userId.toString() !== userId) throw new AppError("Invalid action: You do not own this comment", 403);

        const updated = await this.commentRepository.findOneAndUpdate(
            { _id: comment._id },
            { $set: dto },
        );
        if (!updated) throw new AppError("Invalid action: Comment not found", 404);

        return toCommentResponse(updated, await this.attachmentService.getDownloads(updated.attachmentsPaths));
    }

    async deleteComment(userId: string, commentId: string): Promise<void> {
        const comment = await this.commentRepository.findById(commentId);
        if (!comment) throw new AppError("Invalid action: Comment not found", 404);

        const post = await this.postRepository.findById(comment.postId);
        if (!post) throw new AppError("Invalid action: Post not found", 404);

        const isCommentOwner = comment.userId.toString() === userId;
        const isPostOwner = post.userId.toString() === userId;
        if (!isCommentOwner && !isPostOwner) {
            throw new AppError("Invalid action: You cannot delete this comment", 403);
        }

        // only top-level comments have replies (replies can't be replied to)
        const replies = comment.parentCommentId
            ? []
            : await this.commentRepository.find({ parentCommentId: comment._id }, "attachmentsPaths");

        const keys = [...comment.attachmentsPaths, ...replies.flatMap((r) => r.attachmentsPaths)];

        let deletedReplies = 0;
        if (replies.length > 0) {
            const result = await this.commentRepository.deleteMany({ parentCommentId: comment._id });
            deletedReplies = result.deletedCount;
        }

        await this.commentRepository.deleteOne({ _id: comment._id });
        await this.postRepository.updateOne({ _id: post._id }, { $inc: { commentsCount: -(1 + deletedReplies) } });

        await this.attachmentService.deleteAttachments(keys);
    }
}