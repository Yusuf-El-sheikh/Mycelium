export interface UploadInput {
    key: string,
    buffer: Buffer,
    contentType: string
}

export interface PresignedUploadInput {
    key: string,
    contentType: string,
    expiryInSeconds: number,
}

export interface PresignedDownloadInput {
    key: string,
    expiryInSeconds: number,
}

export interface StorageProvider {
    upload(file: UploadInput): Promise<void>;
    download(key: string): Promise<Buffer | null>;
    presignedUpload(input: PresignedUploadInput): Promise<string>;
    presignedDownload(input: PresignedDownloadInput): Promise<string>;
    delete(key: string): Promise<void>;
}