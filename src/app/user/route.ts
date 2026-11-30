import { Router } from "express";
import { guard } from "../../lib/auth/guard.js";
import { UserRepository } from "./repository/user.repository.js";
import { FollowRepository } from "../follow/repository/follow.repository.js";
import { UserService } from "./service/user.service.js";
import { UserController } from "./controller/user.controller.js";

// temporary wiring, replaced when the DI library arrives
const userRepository = new UserRepository();
const followRepository = new FollowRepository();
const userService = new UserService(userRepository, followRepository);
const userController = new UserController(userService);

export const userRouter = Router();

userRouter.use(guard);

// static paths (/me, /search, /suggestions) must be declared before "/:id"
userRouter.get("/me", userController.getMe);
userRouter.patch("/me", userController.updateMe);
userRouter.patch("/me/privacy", userController.setPrivacy); 
userRouter.get("/search", userController.search);
userRouter.get("/suggestions", userController.getSuggestions);
userRouter.get("/:id", userController.getProfile);
userRouter.post("/:id/follow", userController.follow);
userRouter.delete("/:id/follow", userController.unfollow);
userRouter.get("/me/requests", userController.getPendingRequests);
userRouter.post("/me/requests/:id/accept", userController.acceptRequest);
userRouter.delete("/me/requests/:id", userController.declineRequest);