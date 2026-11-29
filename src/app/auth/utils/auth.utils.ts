import bcrypt from "bcrypt";
import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { env } from "../../../lib/config/env.js";
import type { OtpPurpose } from "../repository/auth.repository.js";

const BCRYPT_ROUNDS = 10;

// hashing / comparing
export function sha256(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export function comparePassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

// OTP
export function generateOtp(): string {
  return crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");
}

export function hashOtp(purpose: OtpPurpose, email: string, otp: string): string {
  return sha256(`${purpose}:${email}:${otp}`);
}

// tokens
export function generateTokenId(): string {
  return crypto.randomUUID();
}

export function signAccessToken(userId: string): string {
  return jwt.sign({ sub: userId }, env.jwt.accessSecret, {
    expiresIn: env.expiration.access,
  });
}

export function signRefreshToken(userId: string, tokenId: string): string {
  return jwt.sign({ sub: userId, jti: tokenId }, env.jwt.refreshSecret, {
    expiresIn: env.expiration.refresh,
  });
}

// returns null for any invalid/expired token; the service decides the error
export function verifyRefreshToken(token: string): { userId: string; tokenId: string } | null {
  try {
    const payload = jwt.verify(token, env.jwt.refreshSecret);
    if (typeof payload === "string" || !payload.sub || !payload.jti) return null;
    return { userId: payload.sub, tokenId: payload.jti };
  } catch {
    return null;
  }
}