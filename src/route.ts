import { Router } from "express";
import { authRouter } from "./app/auth/route.js";
import { userRouter } from "./app/user/route.js";
import { postRouter } from "./app/post/route.js";
import { commentRouter } from "./app/comment/route.js";

export const router = Router();

router.use("/auth", authRouter);
router.use("/user", userRouter);
router.use("/post", postRouter);
router.use("/comment", commentRouter);