import { Router } from "express";
import { guard } from "../../lib/auth/guard.js";
import { storageProvider } from "../../lib/storage/init.js";            
import { uploadSingleImage } from "../../lib/media/multer.js";          
import { memoryValidation } from "../../lib/media/file.validation.js";  
import { UserRepository } from "./repository/user.repository.js";
import { FollowRepository } from "../follow/repository/follow.repository.js";
import { UserService } from "./service/user.service.js";
import { UserController } from "./controller/user.controller.js";

// temporary wiring, replaced when the DI library arrives
const userRepository = new UserRepository();
const followRepository = new FollowRepository();
const userService = new UserService(userRepository, followRepository, storageProvider); // third arg
const userController = new UserController(userService);

export const userRouter = Router();

userRouter.use(guard);

// static paths first
userRouter.get("/search", userController.search);
userRouter.get("/suggestions", userController.getSuggestions);
userRouter.get("/me", userController.getMe);
userRouter.patch("/me", userController.updateMe);
userRouter.patch("/me/picture", uploadSingleImage("picture"), memoryValidation(), userController.updateProfilePicture);
userRouter.patch("/me/privacy", userController.setPrivacy);
userRouter.get("/me/requests", userController.getPendingRequests);
userRouter.post("/me/requests/:id/accept", userController.acceptRequest);
userRouter.delete("/me/requests/:id", userController.declineRequest);
userRouter.get("/:id", userController.getProfile);
userRouter.get("/:id/picture", userController.getProfilePicture);
userRouter.post("/:id/follow", userController.follow);
userRouter.delete("/:id/follow", userController.unfollow);