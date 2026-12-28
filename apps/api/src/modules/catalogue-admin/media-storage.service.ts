import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';

function resolveWorkspaceRoot(): string {
  let dir = __dirname;
  for (let i = 0; i < 8; i++) {
    if (fsSync.existsSync(path.join(dir, 'pnpm-workspace.yaml'))) {
      return dir;
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return path.resolve(__dirname, '../../../../');
}

const MEDIA_STORAGE_ROOT = path.join(resolveWorkspaceRoot(), 'storage', 'uploads', 'media');
const SAFE_STORAGE_KEY_REGEX = /^[a-f0-9-]{36}\.(webp|jpg|png)$/;
const MAX_DIMENSION_PX = 4096;
const MIN_DIMENSION_PX = 50;
const ALLOWED_INPUT_FORMATS = new Set(['jpeg', 'jpg', 'png', 'webp']);

export interface ProcessedMediaResult {
  storageKey: string;
  mimeType: string;
  width: number;
  height: number;
  sizeBytes: number;
}

export class MediaStorageService {
  /**
   * Ensures local upload storage directory exists outside executable source trees.
   */
  async ensureStorageDir(): Promise<string> {
    await fs.mkdir(MEDIA_STORAGE_ROOT, { recursive: true });
    return MEDIA_STORAGE_ROOT;
  }

  /**
   * Validates magic bytes by decoding raster pixels with sharp, rejects SVG/HTML/scripts,
   * strips EXIF/metadata, enforces dimension bounds, and re-encodes as clean WebP.
   */
  async processAndStoreImage(buffer: Buffer): Promise<ProcessedMediaResult> {
    if (!buffer || buffer.length === 0) {
      const err = new Error('Uploaded file buffer is empty.');
      (err as any).statusCode = 400;
      (err as any).code = 'ERR_INVALID_MEDIA';
      throw err;
    }

    // Reject obvious SVG / HTML / script payloads before even decoding
    const headAscii = buffer.subarray(0, 256).toString('utf8').toLowerCase().trimStart();
    if (
      headAscii.startsWith('<svg') ||
      headAscii.startsWith('<?xml') ||
      headAscii.startsWith('<!doctype') ||
      headAscii.startsWith('<html') ||
      headAscii.includes('<script')
    ) {
      const err = new Error('Unsupported or active document format rejected. Only raster PNG, JPEG, or WebP images are permitted.');
      (err as any).statusCode = 400;
      (err as any).code = 'ERR_UNSUPPORTED_MEDIA_FORMAT';
      throw err;
    }

    let metadata: sharp.Metadata;
    try {
      metadata = await sharp(buffer, {
        limitInputPixels: MAX_DIMENSION_PX * MAX_DIMENSION_PX,
        failOn: 'error',
      }).metadata();
    } catch {
      const err = new Error('Invalid or corrupted image file. Unable to decode raster image data.');
      (err as any).statusCode = 400;
      (err as any).code = 'ERR_INVALID_MEDIA';
      throw err;
    }

    const fmt = (metadata.format || '').toLowerCase();
    if (!ALLOWED_INPUT_FORMATS.has(fmt)) {
      const err = new Error(`Image format '${fmt || 'unknown'}' is not allowed. Permitted formats: JPEG, PNG, WebP.`);
      (err as any).statusCode = 400;
      (err as any).code = 'ERR_UNSUPPORTED_MEDIA_FORMAT';
      throw err;
    }

    const rawWidth = metadata.width || 0;
    const rawHeight = metadata.height || 0;
    if (
      rawWidth < MIN_DIMENSION_PX ||
      rawHeight < MIN_DIMENSION_PX ||
      rawWidth > MAX_DIMENSION_PX ||
      rawHeight > MAX_DIMENSION_PX
    ) {
      const err = new Error(
        `Image dimensions (${rawWidth}x${rawHeight}) out of permitted bounds (${MIN_DIMENSION_PX}px - ${MAX_DIMENSION_PX}px).`
      );
      (err as any).statusCode = 400;
      (err as any).code = 'ERR_INVALID_MEDIA_DIMENSIONS';
      throw err;
    }

    // Re-encode safely (strips EXIF/ICC/metadata, auto-orients, constrains max width to 1600px)
    const pipeline = sharp(buffer, { limitInputPixels: MAX_DIMENSION_PX * MAX_DIMENSION_PX })
      .rotate()
      .resize({ width: 1600, height: 2000, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 88, effort: 2 });

    const { data: outputBuffer, info } = await pipeline.toBuffer({ resolveWithObject: true });

    const dir = await this.ensureStorageDir();
    const storageKey = `${randomUUID()}.webp`;
    const destPath = this.resolveSafeFilePath(dir, storageKey);

    await fs.writeFile(destPath, outputBuffer);

    return {
      storageKey,
      mimeType: 'image/webp',
      width: info.width,
      height: info.height,
      sizeBytes: info.size,
    };
  }

  /**
   * Resolves a storageKey to an absolute file path strictly within MEDIA_STORAGE_ROOT.
   */
  resolveSafeFilePath(baseDir: string, storageKey: string): string {
    const cleanKey = path.basename(storageKey);
    if (!SAFE_STORAGE_KEY_REGEX.test(cleanKey)) {
      const err = new Error('Malformed or unsafe media storage key.');
      (err as any).statusCode = 400;
      (err as any).code = 'ERR_INVALID_MEDIA_KEY';
      throw err;
    }
    const resolved = path.resolve(baseDir, cleanKey);
    if (!resolved.startsWith(baseDir + path.sep) && resolved !== baseDir) {
      const err = new Error('Path traversal attempt blocked.');
      (err as any).statusCode = 400;
      (err as any).code = 'ERR_INVALID_PATH';
      throw err;
    }
    return resolved;
  }

  /**
   * Reads stored file bytes for controlled serving.
   */
  async readStoredFile(storageKey: string): Promise<Buffer | null> {
    try {
      const filePath = this.resolveSafeFilePath(MEDIA_STORAGE_ROOT, storageKey);
      return await fs.readFile(filePath);
    } catch {
      return null;
    }
  }

  /**
   * Removes stored file from local disk when no DB records reference it.
   */
  async removeStoredFile(storageKey: string): Promise<void> {
    try {
      const filePath = this.resolveSafeFilePath(MEDIA_STORAGE_ROOT, storageKey);
      await fs.unlink(filePath);
    } catch {
      // File already missing or cleaned up
    }
  }
}
