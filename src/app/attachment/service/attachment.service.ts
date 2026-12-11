import { logger } from "../../../pkg/logger/logger.js";
import type { StorageProvider } from "../../../pkg/storage/storage.provider.js";
import { PRESIGNED_UPLOAD_EXPIRY, PRESIGNED_DOWNLOAD_EXPIRY, type MimeType } from "../constants/attachment.constants.js";
import { buildKey } from "../utils/attachment.utils.js";

export interface DeclaredAttachment {
    contentType: MimeType;
}

export class AttachmentService {
    constructor(private readonly storageProvider: StorageProvider) { }

    async createUploads(userId: string, attachments: DeclaredAttachment[]) {
        const results = await Promise.all(attachments.map(async (value) => {
            const key = buildKey(userId, value.contentType);
            const uploadUrl = await this.storageProvider.presignedUpload(
                {
                    key: key,
                    contentType: value.contentType,
                    expiryInSeconds: PRESIGNED_UPLOAD_EXPIRY
                });
            return { key, uploadUrl };
        }));

        return results;
    }

    async getDownloads(keys: string[]) {
        const results = await Promise.all(keys.map(async (value) => {
            const url = await this.storageProvider.presignedDownload(
                {
                    key: value,
                    expiryInSeconds: PRESIGNED_DOWNLOAD_EXPIRY
                });
            return { key: value, url };
        }));

        return results;
    }

    async deleteAttachments(keys: string[]): Promise<void> {
        if (keys.length === 0) {
            return;
        }
        const results = await Promise.allSettled(
            keys.map(async (key) => {
                await this.storageProvider.delete(key);
            })
        );

        for (let i = 0; i < results.length; i++) {
            const result = results[i];
            if (result.status === "rejected") {
                logger.warn("Failed to delete attachment", {
                    key: keys[i],
                    error: result.reason instanceof Error ? result.reason.message : String(result.reason),
                })
            }
        }
    }
}