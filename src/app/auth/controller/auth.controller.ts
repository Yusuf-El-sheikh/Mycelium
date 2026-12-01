// src/app/auth/controller/auth.controller.ts
import type { NextFunction, Request, Response } from "express";
import { env } from "../../../lib/config/env.js";
import { AppError } from "../../../lib/error/app.error.js";
import { validateBody } from "../../../lib/validation/validation.js";
import type { AuthService, Tokens } from "../service/auth.service.js";
import {
    registerDto,
    loginDto,
    verifyEmailDto,
    resendOtpDto,
    forgotPasswordDto,
    resetPasswordDto,
    googleAuthDto,
} from "../dto/auth.dto.js";

export class AuthController {
    constructor(private readonly authService: AuthService) { }

    register = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const dto = validateBody(registerDto, req.body);
            await this.authService.register(dto);
            res.status(201).json({ message: "Registered. Check your email for the verification code." });
        } catch (error) {
            next(error);
        }
    };

    google = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const dto = validateBody(googleAuthDto, req.body);
            const tokens = await this.authService.googleAuth(dto.idToken);
            this.setAuthCookies(res, tokens);
            res.status(200).json({ message: "Logged in" });
        } catch (error) {
            next(error);
        }
    };

    verifyEmail = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const dto = validateBody(verifyEmailDto, req.body);
            await this.authService.verifyEmail(dto);
            res.status(200).json({ message: "Email verified" });
        } catch (error) {
            next(error);
        }
    };

    // generic: same response whether or not the email exists
    resendOtp = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const dto = validateBody(resendOtpDto, req.body);
            await this.authService.resendOtp(dto);
            res.status(200).json({ message: "If the email exists, a code was sent." });
        } catch (error) {
            next(error);
        }
    };

    login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const dto = validateBody(loginDto, req.body);
            const tokens = await this.authService.login(dto);
            this.setAuthCookies(res, tokens);
            res.status(200).json({ message: "Logged in" });
        } catch (error) {
            next(error);
        }
    };

    refresh = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const token: unknown = req.cookies?.refresh_token;
            if (typeof token !== "string") {
                throw new AppError("Invalid action: No refresh token", 401);
            }
            const tokens = await this.authService.refresh(token);
            this.setAuthCookies(res, tokens);
            res.status(200).json({ message: "Token refreshed" });
        } catch (error) {
            next(error);
        }
    };

    logout = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const token: unknown = req.cookies?.refresh_token;
            if (typeof token === "string") {
                await this.authService.logout(token);
            }
            this.clearAuthCookies(res);
            res.status(200).json({ message: "Logged out" });
        } catch (error) {
            next(error);
        }
    };

    // generic: same response whether or not the email exists
    forgotPassword = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const dto = validateBody(forgotPasswordDto, req.body);
            await this.authService.forgotPassword(dto);
            res.status(200).json({ message: "If the email exists, a code was sent." });
        } catch (error) {
            next(error);
        }
    };

    resetPassword = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const dto = validateBody(resetPasswordDto, req.body);
            await this.authService.resetPassword(dto);
            this.clearAuthCookies(res); // old cookies are dead anyway
            res.status(200).json({ message: "Password reset. Please log in." });
        } catch (error) {
            next(error);
        }
    };

    // cookie helpers

    private setAuthCookies(res: Response, tokens: Tokens): void {
        // env expiries are seconds, cookie maxAge is milliseconds
        res.cookie("access_token", tokens.accessToken, {
            httpOnly: true,
            maxAge: env.expiration.access * 1000,
        });
        res.cookie("refresh_token", tokens.refreshToken, {
            httpOnly: true,
            maxAge: env.expiration.refresh * 1000,
        });
    }

    private clearAuthCookies(res: Response): void {
        res.clearCookie("access_token");
        res.clearCookie("refresh_token");
    }
}