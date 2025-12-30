import sharp from 'sharp';
import fs from 'fs/promises';
import path from 'path';

// Store images in public/uploads/images so Next.js can serve them
const UPLOAD_DIR = path.join(process.cwd(), 'public', 'uploads', 'images');
const MAX_WIDTH = 800;
const WEBP_QUALITY = 80;

/**
 * Ensure upload directory exists
 */
export async function ensureUploadDir(): Promise<void> {
  try {
    await fs.mkdir(UPLOAD_DIR, { recursive: true });
  } catch (error) {
    console.error('Error creating upload directory:', error);
    throw new Error('Failed to create upload directory');
  }
}

/**
 * Process and save image
 * @param buffer - Image buffer from upload
 * @param originalFilename - Original filename for extension
 * @returns Path to saved file (relative to public)
 */
export async function processAndSaveImage(
  buffer: Buffer,
  originalFilename: string
): Promise<string> {
  try {
    // Ensure upload directory exists
    await ensureUploadDir();

    // Generate unique filename
    const ext = path.extname(originalFilename).toLowerCase();
    const baseName = path.basename(originalFilename, ext);
    const timestamp = Date.now();
    const randomStr = Math.random().toString(36).substring(2, 9);
    const filename = `${baseName}_${timestamp}_${randomStr}.webp`;
    const filepath = path.join(UPLOAD_DIR, filename);

    // Process image: resize and convert to WebP
    await sharp(buffer)
      .resize(MAX_WIDTH, null, {
        withoutEnlargement: true,
        fit: 'inside',
      })
      .webp({ quality: WEBP_QUALITY })
      .toFile(filepath);

    // Return relative path for database storage
    return `/uploads/images/${filename}`;
  } catch (error: any) {
    console.error('Error processing image:', error);
    throw new Error(`Failed to process image: ${error.message}`);
  }
}

/**
 * Delete image file
 * @param imagePath - Relative path to image (e.g., /uploads/images/xxx.webp)
 */
export async function deleteImage(imagePath: string): Promise<void> {
  try {
    if (!imagePath || !imagePath.startsWith('/uploads/images/')) {
      // Not a local file, skip deletion (might be external URL)
      return;
    }

    const filepath = path.join(process.cwd(), 'public', imagePath);
    await fs.unlink(filepath);
  } catch (error: any) {
    // File might not exist, log but don't throw
    console.warn('Error deleting image:', error.message);
  }
}

/**
 * Validate image file
 * @param file - File object
 * @returns true if valid
 */
export function validateImageFile(file: File): boolean {
  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
  const maxSize = 5 * 1024 * 1024; // 5MB

  if (!allowedTypes.includes(file.type)) {
    return false;
  }

  if (file.size > maxSize) {
    return false;
  }

  return true;
}

