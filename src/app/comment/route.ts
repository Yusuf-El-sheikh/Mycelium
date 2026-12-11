import { Router } from "express";
import { guard } from "../../lib/auth/guard.js";
import { idempotency } from "../../lib/idempotency/idempotency.js";
import { storageProvider } from "../../lib/storage/init.js";
import { AttachmentService } from "../attachment/service/attachment.service.js";
import { FollowRepository } from "../follow/repository/follow.repository.js";
import { PostRepository } from "../post/repository/post.repository.js";
import { UserRepository } from "../user/repository/user.repository.js";
import { CommentRepository } from "./repository/comment.repository.js";
import { CommentService } from "./service/comment.service.js";
import { CommentController } from "./controller/comment.controller.js";
import { PostService } from "../post/service/post.service.js";

// temporary wiring, replaced when the DI library arrives
const commentRepository = new CommentRepository();
const postRepository = new PostRepository();
const userRepository = new UserRepository();
const followRepository = new FollowRepository();
const attachmentService = new AttachmentService(storageProvider);
const postService = new PostService(postRepository, attachmentService, userRepository, followRepository, commentRepository);
const commentService = new CommentService(commentRepository, postRepository, attachmentService, postService);
const commentController = new CommentController(commentService);

export const commentRouter = Router();

commentRouter.use(guard);

commentRouter.post("/post/:id", idempotency(300), commentController.create);
commentRouter.get("/post/:id", commentController.list);
commentRouter.get("/:id", commentController.getOne);
commentRouter.patch("/:id", commentController.update);
commentRouter.delete("/:id", commentController.remove);