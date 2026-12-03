import { S3StorageProvider } from "../../pkg/storage/s3.js";
import type { StorageProvider } from "../../pkg/storage/storage.provider.js";
import { env } from "../config/env.js";

export const storageProvider: StorageProvider = new S3StorageProvider(env.aws.s3);