import type { NextFunction, Request, Response } from "express";
import { validateBody } from "../../../lib/validation/validation.js";
import { paginationDto, userIdParamDto } from "../../user/dto/user.dto.js";
import { createPostDto, updatePostDto } from "../dto/post.dto.js";
import type { PostService } from "../service/post.service.js";

export class PostController {
    constructor(private readonly postService: PostService) { }

    create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const dto = validateBody(createPostDto, req.body);
            const post = await this.postService.createPost(req.user!.sub!, dto);
            res.status(201).json(post);
        } catch (error) {
            next(error);
        }
    };

    getUserPosts = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { id } = validateBody(userIdParamDto, req.params);
            const dto = validateBody(paginationDto, req.query);
            const posts = await this.postService.getUserPosts(req.user!.sub!, id, dto);
            res.status(200).json(posts);
        } catch (error) {
            next(error);
        }
    };

    getOne = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { id } = validateBody(userIdParamDto, req.params);
            res.status(200).json(await this.postService.getPost(req.user!.sub!, id));
        } catch (error) {
            next(error);
        }
    };

    update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { id } = validateBody(userIdParamDto, req.params);
            const dto = validateBody(updatePostDto, req.body);
            res.status(200).json(await this.postService.updatePost(req.user!.sub!, id, dto));
        } catch (error) {
            next(error);
        }
    };

    remove = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            //validates the post id
            const { id } = validateBody(userIdParamDto, req.params);
            await this.postService.deletePost(req.user!.sub!, id);
            res.status(204).send();
        } catch (error) {
            next(error);
        }
    }
}