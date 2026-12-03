import { DeleteObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import type { StorageProvider, UploadInput } from "./storage.provider.js";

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
}