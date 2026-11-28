import { cacheProvider } from "../../../lib/cache/init.js";
import type { CacheProvider } from "../../../pkg/cache/cache.provider.js";

export type OtpPurpose = "verify" | "reset";

export class AuthRepository {
    constructor(private readonly cache: CacheProvider) { }

    // ---- key builders (the only place key formats live) ----
    private otpKey(purpose: OtpPurpose, email: string): string {
        return `otp:${purpose}:${email}`;
    }

    private attemptsKey(purpose: OtpPurpose, email: string): string {
        return `otp:attempts:${purpose}:${email}`;
    }

    private cooldownKey(purpose: OtpPurpose, email: string): string {
        return `otp:cooldown:${purpose}:${email}`;
    }

    private sessionKey(userId: string, tokenId: string): string {
        return `refresh:${userId}:${tokenId}`;
    }

    private sessionsSetKey(userId: string): string {
        return `sessions:${userId}`;
    }

    // ---- OTP ----
    async saveOtp(purpose: OtpPurpose, email: string, hashedOtp: string, ttlSeconds: number): Promise<void> {
        await this.cache.set(this.otpKey(purpose, email), hashedOtp, ttlSeconds);
    }

    async getOtp(purpose: OtpPurpose, email: string): Promise<string | null> {
        return await this.cache.get(this.otpKey(purpose, email));
    }

    async deleteOtp(purpose: OtpPurpose, email: string): Promise<void> {
        await this.cache.del(this.otpKey(purpose, email));
    }

    // ---- OTP attempts ----
    async incrementAttempts(purpose: OtpPurpose, email: string, ttlSeconds: number): Promise<number> {
        return await this.cache.incr(this.attemptsKey(purpose, email), ttlSeconds);
    }

    async resetAttempts(purpose: OtpPurpose, email: string): Promise<void> {
        await this.cache.del(this.attemptsKey(purpose, email));
    }

    // ---- resend cooldown ----
    async setCooldown(purpose: OtpPurpose, email: string, ttlSeconds: number): Promise<void> {
        await this.cache.set(this.cooldownKey(purpose, email), "1", ttlSeconds);
    }

    async isOnCooldown(purpose: OtpPurpose, email: string): Promise<boolean> {
        return (await this.cache.get(this.cooldownKey(purpose, email))) !== null;
    }

    // ---- refresh sessions ----
    async saveSession(userId: string, tokenId: string, tokenHash: string, ttlSeconds: number): Promise<void> {
        await this.cache.set(this.sessionKey(userId, tokenId), tokenHash, ttlSeconds);
        await this.cache.sadd(this.sessionsSetKey(userId), tokenId, ttlSeconds);
    }

    async getSession(userId: string, tokenId: string): Promise<string | null> {
        return await this.cache.get(this.sessionKey(userId, tokenId));
    }

    async deleteSession(userId: string, tokenId: string): Promise<void> {
        await this.cache.del(this.sessionKey(userId, tokenId));
        await this.cache.srem(this.sessionsSetKey(userId), tokenId);
    }

    async deleteAllSessions(userId: string): Promise<void> {
        const setKey = this.sessionsSetKey(userId);
        const tokenIds = await this.cache.smembers(setKey);
        await Promise.all(tokenIds.map((tokenId) => this.cache.del(this.sessionKey(userId, tokenId))));
        await this.cache.del(setKey);
    }
}

export const authRepository = new AuthRepository(cacheProvider);