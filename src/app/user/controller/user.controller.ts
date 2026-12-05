import type { Request, Response, NextFunction } from "express";
import { validateBody } from "../../../lib/validation/validation.js";
import { UserService } from "../service/user.service.js";
import {
    updateProfileDto,
    setPrivacyDto,
    paginationDto,
    searchDto,
    userIdParamDto
} from "../dto/user.dto.js";
import { AppError } from "../../../lib/error/app.error.js";

export class UserController {
    constructor(private readonly userService: UserService) { }

    getMe = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const profile = await this.userService.getMe(req.user!.sub!);
            res.status(200).json(profile);
        } catch (error) {
            next(error);
        }
    }

    updateMe = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const dto = validateBody(updateProfileDto, req.body);
            const profile = await this.userService.updateMe(req.user!.sub!, dto);
            res.status(200).json(profile);
        }
        catch (error) {
            next(error);
        }
    }

    setPrivacy = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const dto = validateBody(setPrivacyDto, req.body);
            const profile = await this.userService.setPrivacy(req.user!.sub!, dto.isPrivate);
            res.status(200).json(profile);
        } catch (error) {
            next(error);
        }
    }

    search = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const dto = validateBody(searchDto, req.query);
            const results = await this.userService.search(req.user!.sub!, dto);
            res.status(200).json(results);
        } catch (error) {
            next(error);
        }
    }

    getSuggestions = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const dto = validateBody(paginationDto, req.query);
            const results = await this.userService.getSuggestions(req.user!.sub!, dto.limit);
            res.status(200).json(results);
        } catch (error) {
            next(error);
        }
    }

    getProfile = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { id } = validateBody(userIdParamDto, req.params)
            const profile = await this.userService.getProfile(req.user!.sub!, id)
            res.status(200).json(profile);
        } catch (error) {
            next(error);
        }
    }

    follow = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { id } = validateBody(userIdParamDto, req.params);
            const result = await this.userService.follow(req.user!.sub!, id);
            res.status(201).json(result);
        } catch (error) {
            next(error);
        }
    };

    unfollow = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { id } = validateBody(userIdParamDto, req.params);
            await this.userService.unfollow(req.user!.sub!, id);
            res.status(204).send();
        } catch (error) {
            next(error);
        }
    };

    getPendingRequests = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const dto = validateBody(paginationDto, req.query);
            const users = await this.userService.getPendingRequests(req.user!.sub!, dto);
            res.status(200).json(users);
        } catch (error) {
            next(error);
        }
    };

    acceptRequest = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { id } = validateBody(userIdParamDto, req.params);
            await this.userService.acceptRequest(req.user!.sub!, id);
            res.status(204).send();
        } catch (error) {
            next(error);
        }
    };

    declineRequest = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { id } = validateBody(userIdParamDto, req.params);
            await this.userService.declineRequest(req.user!.sub!, id);
            res.status(204).send();
        } catch (error) {
            next(error);
        }
    };

    updateProfilePicture = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            if (!req.file || !req.file.buffer) {
                throw new AppError("Invalid action: No file uploaded", 400);
            }
            const profile = await this.userService.updateProfilePicture(req.user!.sub!, req.file.buffer);
            res.status(200).json(profile);
        } catch (error) {
            next(error);
        }
    }

    getProfilePicture = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { id } = validateBody(userIdParamDto, req.params);
            const { buffer, contentType } = await this.userService.getProfilePicture(id);

            res.setHeader("Content-Type", contentType);
            res.setHeader("Cache-Control", "private, max-age=3600");
            res.status(200).send(buffer);
        } catch (error) {
            next(error);
        }
    };
}
