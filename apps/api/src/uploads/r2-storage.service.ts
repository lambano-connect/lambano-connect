import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import {
  ALLOWED_UPLOAD_MIME_TYPES,
  type AllowedUploadMimeType,
  DEFAULT_PRESIGN_EXPIRES_SECONDS,
} from "@lambano/shared";
import { Inject, Injectable, Optional, ServiceUnavailableException } from "@nestjs/common";

export const R2_STORAGE_CONFIG_TOKEN = Symbol("LAMBANO_R2_STORAGE_CONFIG");
export const R2_PRESIGN_FN_TOKEN = Symbol("LAMBANO_R2_PRESIGN_FN");

export interface R2StorageConfig {
  endpoint: string;
  bucketName: string;
  accessKeyId: string;
  secretAccessKey: string;
  region: string;
  forcePathStyle: boolean;
  presignExpiresSeconds: number;
}

export type R2PresignFn = (
  client: S3Client,
  command: PutObjectCommand | GetObjectCommand,
  options: { expiresIn: number },
) => Promise<string>;

export function resolveR2StorageConfig(
  env: NodeJS.ProcessEnv = process.env,
): R2StorageConfig | null {
  const explicitEndpoint = env.R2_ENDPOINT?.trim();
  const accountId = env.R2_ACCOUNT_ID?.trim();
  const endpoint =
    explicitEndpoint || (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : "");
  const accessKeyId = env.R2_ACCESS_KEY_ID?.trim() ?? "";
  const secretAccessKey = env.R2_SECRET_ACCESS_KEY?.trim() ?? "";
  const bucketName = env.R2_BUCKET_NAME?.trim() || "lambano-connect";

  const rawExpires = Number(env.R2_PRESIGN_EXPIRES_SECONDS ?? DEFAULT_PRESIGN_EXPIRES_SECONDS);
  const presignExpiresSeconds =
    Number.isFinite(rawExpires) && rawExpires >= 60 && rawExpires <= 3600
      ? Math.floor(rawExpires)
      : DEFAULT_PRESIGN_EXPIRES_SECONDS;

  if (!endpoint || !accessKeyId || !secretAccessKey || !bucketName) {
    return null;
  }

  return {
    endpoint,
    bucketName,
    accessKeyId,
    secretAccessKey,
    region: "auto",
    forcePathStyle: Boolean(explicitEndpoint),
    presignExpiresSeconds,
  };
}

@Injectable()
export class R2StorageService {
  private readonly config: R2StorageConfig | null;
  private readonly s3Client: S3Client | null;
  private readonly signUrl: R2PresignFn;

  constructor(
    @Optional()
    @Inject(R2_STORAGE_CONFIG_TOKEN)
    injectedConfig?: R2StorageConfig | null,
    @Optional()
    @Inject(R2_PRESIGN_FN_TOKEN)
    injectedPresignFn?: R2PresignFn,
  ) {
    this.config = injectedConfig !== undefined ? injectedConfig : resolveR2StorageConfig();
    this.signUrl =
      injectedPresignFn ?? ((client, command, options) => getSignedUrl(client, command, options));

    if (this.config) {
      this.s3Client = new S3Client({
        region: this.config.region,
        endpoint: this.config.endpoint,
        forcePathStyle: this.config.forcePathStyle,
        credentials: {
          accessKeyId: this.config.accessKeyId,
          secretAccessKey: this.config.secretAccessKey,
        },
      });
    } else {
      this.s3Client = null;
    }
  }

  getPresignExpiresSeconds(): number {
    return this.config?.presignExpiresSeconds ?? DEFAULT_PRESIGN_EXPIRES_SECONDS;
  }

  getBucketName(): string | null {
    return this.config?.bucketName ?? null;
  }

  isForcePathStyle(): boolean {
    return this.config?.forcePathStyle ?? false;
  }

  private requireClientAndConfig(): { client: S3Client; config: R2StorageConfig } {
    if (!this.s3Client || !this.config) {
      throw new ServiceUnavailableException(
        "Le stockage objet R2/S3 n'est pas configuré sur ce serveur.",
      );
    }
    return { client: this.s3Client, config: this.config };
  }

  async createPresignedPutUrl(params: {
    key: string;
    contentType: AllowedUploadMimeType;
    contentLength: number;
  }): Promise<{ uploadUrl: string; expiresInSeconds: number }> {
    if (!ALLOWED_UPLOAD_MIME_TYPES.includes(params.contentType)) {
      throw new Error(`Type MIME non autorisé pour R2 : ${params.contentType}`);
    }
    const { client, config } = this.requireClientAndConfig();
    const command = new PutObjectCommand({
      Bucket: config.bucketName,
      Key: params.key,
      ContentType: params.contentType,
      ContentLength: params.contentLength,
    });
    const uploadUrl = await this.signUrl(client, command, {
      expiresIn: config.presignExpiresSeconds,
    });
    return {
      uploadUrl,
      expiresInSeconds: config.presignExpiresSeconds,
    };
  }

  async createPresignedGetUrl(params: {
    key: string;
  }): Promise<{ downloadUrl: string; expiresInSeconds: number }> {
    const { client, config } = this.requireClientAndConfig();
    const command = new GetObjectCommand({
      Bucket: config.bucketName,
      Key: params.key,
    });
    const downloadUrl = await this.signUrl(client, command, {
      expiresIn: config.presignExpiresSeconds,
    });
    return {
      downloadUrl,
      expiresInSeconds: config.presignExpiresSeconds,
    };
  }
}
