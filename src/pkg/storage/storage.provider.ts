export interface UploadInput {
    key: string,
    buffer: Buffer,
    contentType: string
}

export interface StorageProvider {
    upload(file: UploadInput): Promise<void>;
    delete(key: string): Promise<void>;
    download(key: string): Promise<Buffer | null>;
}