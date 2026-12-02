import { fileTypeFromBuffer } from "file-type";
import type { NextFunction, Request, Response } from "express";
import { AppError } from "../error/app.error.js";
// Middleware to validate file type by magic number (file signatures)
export const memoryValidation = (allowedTypes: string[] = ["image/png", "image/jpeg"]) => {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.file || !req.file.buffer) {
        throw new AppError("Invalid action: No file uploaded", 400);
      }
      const fileType = await fileTypeFromBuffer(req.file.buffer);

      if (!fileType || !allowedTypes.includes(fileType.mime)) {
        throw new AppError("Invalid action: Invalid file type", 400);
      }
      next();
    } catch (error) {
      next(error);
    }
  }
}