import type { Request, Response, NextFunction } from "express";
import { validateBody } from "../../../lib/validation/validation.js";
import { userIdParamDto } from "../../user/dto/user.dto.js";
import { createCommentDto, getCommentsDto } from "../dto/comment.dto.js";
import type { CommentService } from "../service/comment.service.js";


export class CommentController {
    constructor(private readonly commentService: CommentService) { }
    
    create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { id } = validateBody(userIdParamDto, req.params);
            const dto = validateBody(createCommentDto, req.body);
            res.status(201).json(await this.commentService.createComment(req.user!.sub!, id, dto));
        } catch (error) { next(error); }
    };

    list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { id } = validateBody(userIdParamDto, req.params);
            const dto = validateBody(getCommentsDto, req.query);
            res.status(200).json(await this.commentService.getComments(req.user!.sub!, id, dto));
        } catch (error) { next(error); }
    };
}