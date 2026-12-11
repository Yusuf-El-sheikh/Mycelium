// src/app/post/route.ts
import { Router } from "express";
import { guard } from "../../lib/auth/guard.js";
import { storageProvider } from "../../lib/storage/init.js";
import { UserRepository } from "../user/repository/user.repository.js";
import { FollowRepository } from "../follow/repository/follow.repository.js";
import { AttachmentService } from "../attachment/service/attachment.service.js";
import { PostRepository } from "./repository/post.repository.js";
import { PostService } from "./service/post.service.js";
import { PostController } from "./controller/post.controller.js";
import { idempotency } from "../../lib/idempotency/idempotency.js";
import { CommentRepository } from "../comment/repository/comment.repository.js";

const postRepository = new PostRepository();
const attachmentService = new AttachmentService(storageProvider);
const userRepository = new UserRepository();
const followRepository = new FollowRepository();
const commentRepository = new CommentRepository();
const postService = new PostService(postRepository, attachmentService, userRepository, followRepository, commentRepository);
const postController = new PostController(postService);

export const postRouter = Router();

postRouter.use(guard);

postRouter.post("/", idempotency(300), postController.create);
postRouter.get("/user/:id", postController.getUserPosts);
postRouter.get("/:id", postController.getOne);
postRouter.patch("/:id", postController.update);
postRouter.delete("/:id", postController.remove);