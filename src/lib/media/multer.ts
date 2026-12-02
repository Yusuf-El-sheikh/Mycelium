import multer, { diskStorage, memoryStorage } from "multer";
import crypto from "node:crypto";
import path from "node:path";
import type { RequestHandler } from "express";
import { AppError } from "../error/app.error.js";
import { MAX_SIZE } from "./media.constants.js";

const DEFAULT_TYPES = ["image/png", "image/jpeg"];

// cheap first filter on the client-claimed mimetype; the real check is the magic number later
function createFileFilter(allowedTypes: string[]): multer.Options["fileFilter"] {
  return (req, file, callback) => {
    if (!allowedTypes.includes(file.mimetype)) {
      callback(new AppError("Invalid action: invalid file format", 400));
      return;
    }

    callback(null, true);
  };
}

const diskStorageEngine = diskStorage({
  destination: "uploads",
  filename: (req, file, callback) => {
    // only keep the extension, never trust the client's full filename
    callback(null, `${crypto.randomUUID()}${path.extname(file.originalname)}`);
  },
});

function createUploader(
  storage: multer.StorageEngine,
  allowedTypes: string[],
  limits?: multer.Options["limits"],
) {
  return multer({
    storage,
    fileFilter: createFileFilter(allowedTypes),
    limits,
  });
}

// disk: for files that can be big
export function uploadSingleFile(
  fieldName: string,
  allowedTypes: string[] = DEFAULT_TYPES,
): RequestHandler {
  return createUploader(diskStorageEngine, allowedTypes).single(fieldName);
}

// memory: images only, size cap is enforced while streaming so it never fills RAM
export function uploadSingleImage(fieldName: string): RequestHandler {
  return createUploader(memoryStorage(), DEFAULT_TYPES, {
    fileSize: MAX_SIZE,
    files: 1,
  }).single(fieldName);
}

//primitive methods very unlikely to be further developed for lack of purpose, yet declared just in case
export function uploadArrayFiles(fieldName: string, maxCount?: number): RequestHandler {
  return createUploader(diskStorageEngine, DEFAULT_TYPES).array(fieldName, maxCount);
}

//primitive methods very unlikely to be further developed for lack of purpose, yet declared just in case
export function uploadFields(fields: multer.Field[]): RequestHandler {
  return createUploader(diskStorageEngine, DEFAULT_TYPES).fields(fields);
}