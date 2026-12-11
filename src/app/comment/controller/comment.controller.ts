import type { Request, Response, NextFunction } from "express";
import { validateBody } from "../../../lib/validation/validation.js";
import { idParamDto } from "../../user/dto/user.dto.js";
import { createCommentDto, getCommentsDto, updateCommentDto } from "../dto/comment.dto.js";
import type { CommentService } from "../service/comment.service.js";


export class CommentController {
    constructor(private readonly commentService: CommentService) { }

    create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { id } = validateBody(idParamDto, req.params);
            const dto = validateBody(createCommentDto, req.body);
            res.status(201).json(await this.commentService.createComment(req.user!.sub!, id, dto));
        } catch (error) { next(error); }
    };

    list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { id } = validateBody(idParamDto, req.params);
            const dto = validateBody(getCommentsDto, req.query);
            res.status(200).json(await this.commentService.getComments(req.user!.sub!, id, dto));
        } catch (error) { next(error); }
    };

    getOne = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { id } = validateBody(idParamDto, req.params);
            res.status(200).json(await this.commentService.getComment(req.user!.sub!, id));
        } catch (error) { next(error); }
    };

    update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { id } = validateBody(idParamDto, req.params);
            const dto = validateBody(updateCommentDto, req.body);
            res.status(200).json(await this.commentService.updateComment(req.user!.sub!, id, dto));
        } catch (error) { next(error); }
    };

    remove = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { id } = validateBody(idParamDto, req.params);
            await this.commentService.deleteComment(req.user!.sub!, id);
            res.status(204).send();
        } catch (error) { next(error); }
    };
}