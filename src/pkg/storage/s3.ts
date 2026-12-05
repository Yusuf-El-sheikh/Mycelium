import { DeleteObjectCommand, GetObjectCommand, NoSuchKey, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import type { PresignedDownloadInput, PresignedUploadInput, StorageProvider, UploadInput } from "./storage.provider.js";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export interface S3Config {
    accessKeyId: string,
    secret: string,
    region: string,
    bucket: string,
}

export class S3StorageProvider implements StorageProvider {
    private readonly client: S3Client;
    private readonly bucket: string;
    constructor(config: S3Config) {
        this.client = new S3Client({
            region: config.region,
            credentials: {
                accessKeyId: config.accessKeyId,
                secretAccessKey: config.secret
            }
        });
        this.bucket = config.bucket;
    }

    async upload(file: UploadInput): Promise<void> {
        const command = new PutObjectCommand({ Bucket: this.bucket, Key: file.key, ContentType: file.contentType, Body: file.buffer });

        await this.client.send(command);
    }

    async delete(key: string): Promise<void> {
        const command = new DeleteObjectCommand({ Bucket: this.bucket, Key: key });

        await this.client.send(command);
    }

    async download(key: string): Promise<Buffer | null> {
        const command = new GetObjectCommand({ Bucket: this.bucket, Key: key });

        try {
            const response = await this.client.send(command);
            if (!response.Body) throw new Error("S3 returned an empty body");

            const bytes = await response.Body.transformToByteArray();
            return Buffer.from(bytes);
        } catch (error) {
            if (error instanceof NoSuchKey) return null;
            throw error;
        }
    }

    async presignedUpload(input: PresignedUploadInput): Promise<string> {
        const command = new PutObjectCommand({ Bucket: this.bucket, Key: input.key, ContentType: input.contentType});
        return await getSignedUrl(this.client, command, {expiresIn: input.expiryInSeconds});
    }

    async presignedDownload(input: PresignedDownloadInput): Promise<string> {
        const command = new GetObjectCommand({Bucket: this.bucket, Key: input.key,});
        return await getSignedUrl(this.client, command, {expiresIn: input.expiryInSeconds});
    }
}