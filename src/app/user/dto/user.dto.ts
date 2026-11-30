// src/app/user/dto/user.dto.ts
import { z } from "zod";
import { Gender } from "../enum/user.enum.js";

// this also covers the parked "malformed id" problem: bad ids fail here with a 400
export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

export const userIdParamDto = z.object({ id: objectIdSchema });

export const updateProfileDto = z
    .strictObject({
        userName: z.string().trim().min(3).optional(),
        phoneNumber: z.string().trim().optional(),
        gender: z.enum(Gender).optional(),
        dob: z.coerce.date().optional(),
    })
    .refine((d) => Object.keys(d).length > 0, "At least one field is required");

export const setPrivacyDto = z.object({ isPrivate: z.boolean() });

export const paginationDto = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const searchDto = paginationDto.extend({
    q: z.string().trim().min(1).max(50),
});

export type UpdateProfileDto = z.infer<typeof updateProfileDto>;
export type SetPrivacyDto = z.infer<typeof setPrivacyDto>;
export type PaginationDto = z.infer<typeof paginationDto>;
export type SearchDto = z.infer<typeof searchDto>;