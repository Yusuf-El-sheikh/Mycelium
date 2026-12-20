// src/app/auth/service/auth.service.ts
import { env } from "../../../lib/config/env.js";
import { AppError } from "../../../lib/error/app.error.js";
import type { INotificationProvider } from "../../../pkg/mail/mail.provider.js";
import type { UserRepository } from "../../user/repository/user.repository.js";
import type { AuthRepository, OtpPurpose } from "../repository/auth.repository.js";
import type {
    RegisterDto,
    LoginDto,
    VerifyEmailDto,
    ResendOtpDto,
    ForgotPasswordDto,
    ResetPasswordDto,
} from "../dto/auth.dto.js";
import {
    sha256,
    safeEqual,
    hashPassword,
    comparePassword,
    generateOtp,
    hashOtp,
    generateTokenId,
    signAccessToken,
    signRefreshToken,
    verifyRefreshToken,
} from "../utils/auth.utils.js";
import { OAuth2Client, TokenPayload } from "google-auth-library";
import { Provider } from "../../user/enum/user.enum.js";

const OTP_MAX_ATTEMPTS = 5;
const OTP_RESEND_COOLDOWN = 60; // seconds
const oAuth2Client = new OAuth2Client(env.google.clientId);

export interface Tokens {
    accessToken: string;
    refreshToken: string;
}

export class AuthService {
    constructor(
        private readonly userRepository: UserRepository,
        private readonly authRepository: AuthRepository,
        private readonly mailProvider: INotificationProvider,
    ) { }

    // register / verify

    async register(dto: RegisterDto): Promise<void> {
        const existing = await this.userRepository.findByEmail(dto.email);

        if (existing) {
            if (existing.isEmailVerified) {
                throw new AppError("Invalid action: Email already registered", 409);
            }
            // unverified: just send a fresh code
            await this.sendOtpWithCooldown("verify", dto.email);
            return;
        }

        const hashedPassword = await hashPassword(dto.password);

        try {
            await this.userRepository.create({
                userName: dto.userName,
                email: dto.email,
                password: hashedPassword,
            });
        } catch (error) {
            // two simultaneous registrations hit the unique email index
            if ((error as { code?: number }).code === 11000) {
                throw new AppError("Invalid action: Email already registered", 409);
            }
            throw error;
        }

        await this.sendOtpWithCooldown("verify", dto.email);
    }

    async googleAuth(googleIdToken: string): Promise<Tokens> {
        let payload: TokenPayload | undefined;

        try {
            const ticket = await oAuth2Client.verifyIdToken({ idToken: googleIdToken, audience: env.google.clientId });
            payload = ticket.getPayload();
        } catch (error) {
            throw new AppError("Invalid action: User could not be authenticated", 401);
        }

        if (payload === undefined || !payload.email_verified || payload.sub === undefined || !payload.email) {
            throw new AppError("Invalid action: User could not be authenticated", 401);
        }

        const googleIdFound = await this.userRepository.findByGoogleId(payload.sub);

        if (googleIdFound) {
            return this.issueTokens(String(googleIdFound._id));
        }

        const emailFound = await this.userRepository.findByEmail(payload.email);

        if (emailFound) {
            // link the google account; the repo drops the password only if the local account was never verified
            await this.userRepository.linkGoogle(emailFound._id, payload.sub, emailFound.isEmailVerified === false);
            return this.issueTokens(String(emailFound._id));
        }

        const created = await this.userRepository.create({
            userName: payload.name ?? payload.email.split("@")[0],
            email: payload.email,
            googleId: payload.sub,
            provider: Provider.GOOGLE,
            isEmailVerified: true,
        });

        return this.issueTokens(String(created._id));

    }

    async verifyEmail(dto: VerifyEmailDto): Promise<void> {
        await this.consumeOtp("verify", dto.email, dto.otp);

        const user = await this.userRepository.findByEmail(dto.email);
        if (!user) throw new AppError("Invalid action: Invalid or expired code", 400);

        const result = await this.userRepository.markEmailVerified(user._id);
        if (result.matchedCount === 0) {
            throw new AppError("Invalid action: User not found", 404);
        }
    }

    // generic: never reveals whether the email exists
    async resendOtp(dto: ResendOtpDto): Promise<void> {
        if (await this.authRepository.isOnCooldown("verify", dto.email)) return;
        await this.authRepository.setCooldown("verify", dto.email, OTP_RESEND_COOLDOWN);

        const user = await this.userRepository.findByEmail(dto.email);
        if (!user || user.isEmailVerified) return;

        await this.issueOtp("verify", dto.email);
    }

    // login / tokens

    async login(dto: LoginDto): Promise<Tokens> {
        const user = await this.userRepository.findByEmail(dto.email, true);

        // same error for "no such user", "google-only user" and "wrong password"
        if (!user || !user.password) {
            throw new AppError("Invalid action: Invalid email or password", 401);
        }

        const matches = await comparePassword(dto.password, user.password);
        if (!matches) {
            throw new AppError("Invalid action: Invalid email or password", 401);
        }

        // only someone with the right password learns the account is unverified
        if (!user.isEmailVerified) {
            throw new AppError("Invalid action: Email not verified", 403);
        }

        return await this.issueTokens(user._id.toString());
    }

    async refresh(refreshToken: string): Promise<Tokens> {
        const { userId, tokenId } = this.parseRefreshToken(refreshToken);

        const storedHash = await this.authRepository.getSession(userId, tokenId);
        if (!storedHash || !safeEqual(storedHash, sha256(refreshToken))) {
            throw new AppError("Invalid action: Invalid refresh token", 401);
        }

        // user may have been deleted since the token was issued
        const user = await this.userRepository.findOne({ _id: userId, isDeleted: false });
        if (!user) throw new AppError("Invalid action: Invalid refresh token", 401);

        // rotation: old session dies, new one is created
        await this.authRepository.deleteSession(userId, tokenId);
        return await this.issueTokens(userId);
    }

    async logout(refreshToken: string): Promise<void> {
        const parsed = verifyRefreshToken(refreshToken);
        if (!parsed) return; // already invalid, nothing to revoke
        await this.authRepository.deleteSession(parsed.userId, parsed.tokenId);
    }

    // password reset

    // generic: never reveals whether the email exists
    async forgotPassword(dto: ForgotPasswordDto): Promise<void> {
        if (await this.authRepository.isOnCooldown("reset", dto.email)) return;
        // cooldown is set for every email, so behavior is identical either way
        await this.authRepository.setCooldown("reset", dto.email, OTP_RESEND_COOLDOWN);

        const user = await this.userRepository.findByEmail(dto.email, true);
        if (!user || !user.password) return;

        await this.issueOtp("reset", dto.email);
    }

    async resetPassword(dto: ResetPasswordDto): Promise<void> {
        await this.consumeOtp("reset", dto.email, dto.otp);

        const user = await this.userRepository.findByEmail(dto.email);
        if (!user) throw new AppError("Invalid action: Invalid or expired code", 400);

        const hashedPassword = await hashPassword(dto.newPassword);
        const result = await this.userRepository.updatePassword(user._id, hashedPassword);
        if (result.matchedCount === 0) {
            throw new AppError("Invalid action: User not found", 404);
        }

        // password changed: every device must log in again
        await this.authRepository.deleteAllSessions(user._id.toString());
    }

    // private helpers 

    // used by register: respects the cooldown with a visible 429
    private async sendOtpWithCooldown(purpose: OtpPurpose, email: string): Promise<void> {
        if (await this.authRepository.isOnCooldown(purpose, email)) {
            throw new AppError("Invalid action: Please wait before requesting another code", 429);
        }
        await this.issueOtp(purpose, email);
        await this.authRepository.setCooldown(purpose, email, OTP_RESEND_COOLDOWN);
    }

    private async issueOtp(purpose: OtpPurpose, email: string): Promise<void> {
        const otp = generateOtp();

        await this.authRepository.saveOtp(purpose, email, hashOtp(purpose, email, otp), env.expiration.otpTtl);
        await this.authRepository.resetAttempts(purpose, email);

        const subject = purpose === "verify" ? "Verify your email" : "Reset your password";
        await this.mailProvider.sendMail(
            email,
            subject,
            `<p>Your code is <b>${otp}</b>. It expires in ${Math.floor(env.expiration.otpTtl / 60)} minutes.</p>`,
        );
    }

    // checks the code, enforces the attempt limit, deletes the OTP on success
    private async consumeOtp(purpose: OtpPurpose, email: string, otp: string): Promise<void> {
        const storedHash = await this.authRepository.getOtp(purpose, email);
        if (!storedHash) {
            throw new AppError("Invalid action: Invalid or expired code", 400);
        }

        const attempts = await this.authRepository.incrementAttempts(purpose, email, env.expiration.otpTtl);
        if (attempts > OTP_MAX_ATTEMPTS) {
            await this.authRepository.deleteOtp(purpose, email);
            throw new AppError("Invalid action: Too many attempts, request a new code", 429);
        }

        if (!safeEqual(storedHash, hashOtp(purpose, email, otp))) {
            throw new AppError("Invalid action: Invalid or expired code", 400);
        }

        await this.authRepository.deleteOtp(purpose, email);
        await this.authRepository.resetAttempts(purpose, email);
    }

    private async issueTokens(userId: string): Promise<Tokens> {
        const tokenId = generateTokenId();
        const accessToken = signAccessToken(userId);
        const refreshToken = signRefreshToken(userId, tokenId);

        // only a hash of the refresh token is stored
        await this.authRepository.saveSession(userId, tokenId, sha256(refreshToken), env.expiration.refresh);

        return { accessToken, refreshToken };
    }

    private parseRefreshToken(token: string): { userId: string; tokenId: string } {
        const parsed = verifyRefreshToken(token);
        if (!parsed) throw new AppError("Invalid action: Invalid refresh token", 401);
        return parsed;
    }
}