import { cacheProvider } from "../../../lib/cache/init.js";
import type { CacheProvider } from "../../../pkg/cache/cache.provider.js";

export type OtpPurpose = "verify" | "reset";

export class AuthRepository {
    constructor(private readonly cache: CacheProvider) { }
    private otpKey(purpose: OtpPurpose, email: string): string {
        return `otp:${purpose}:${email}`;
    }
    private attemptsKey(purpose: OtpPurpose, email: string): string {
        return `attempts:${purpose}:${email}`;
    }
    
    async saveOtp(purpose: OtpPurpose, email: string, hashedOtp: string, ttlSeconds: number): Promise<void> {
        const key = this.otpKey(purpose, email);
        await this.cache.set(key, hashedOtp, ttlSeconds);
    }

    async getOtp(purpose: OtpPurpose, email: string): Promise<string | null> {
        const key = this.otpKey(purpose, email);
        return await this.cache.get(key);
    }

    async deleteOtp(purpose: OtpPurpose, email: string): Promise<void> {
        const key = this.otpKey(purpose, email);
        await this.cache.del(key);
    }
}

export const authRepository: AuthRepository = new AuthRepository(cacheProvider);