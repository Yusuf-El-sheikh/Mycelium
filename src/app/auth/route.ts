import { Router } from "express";
import { mailProvider } from "../../lib/email/init.js";
import { UserRepository } from "../user/repository/user.repository.js";
import { authRepository } from "./repository/auth.repository.js";
import { AuthService } from "./service/auth.service.js";
import { AuthController } from "./controller/auth.controller.js";

// temporary wiring, replaced when the DI library arrives
const userRepository = new UserRepository();
const authService = new AuthService(userRepository, authRepository, mailProvider);
const authController = new AuthController(authService);

export const authRouter = Router();

authRouter.post("/register", authController.register);
authRouter.post("/verify-email", authController.verifyEmail);
authRouter.post("/resend-otp", authController.resendOtp);
authRouter.post("/login", authController.login);
authRouter.post("/google", authController.google);
authRouter.post("/refresh", authController.refresh);
authRouter.post("/logout", authController.logout);
authRouter.post("/forgot-password", authController.forgotPassword);
authRouter.post("/reset-password", authController.resetPassword);