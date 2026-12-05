/**
 * Client-side Image Compression Utility
 *
 * Compresses images to max 1024px width at 0.8 JPEG quality
 * to stay within Vercel's 4.5 MB payload limit.
 * Uses HTML5 Canvas for zero-dependency compression.
 */

export interface CompressedImage {
  base64: string;
  mimeType: string;
  originalSize: number;
  compressedSize: number;
  width: number;
  height: number;
}

/**
 * Compresses an image file to meet API payload requirements
 * @param file - The image file to compress
 * @param maxWidth - Maximum width in pixels (default: 1024)
 * @param quality - JPEG quality 0-1 (default: 0.8)
 * @returns Promise resolving to compressed image data
 */
export async function compressImage(
  file: File,
  maxWidth: number = 1024,
  quality: number = 0.8
): Promise<CompressedImage> {
  return new Promise((resolve, reject) => {
    // Validate file type
    if (!file.type.startsWith("image/")) {
      reject(new Error("File must be an image"));
      return;
    }

    // Check if already small enough (skip compression for very small images)
    if (file.size < 100 * 1024 && file.type === "image/jpeg") {
      // Under 100KB JPEG - just convert to base64
      const reader = new FileReader();
      reader.onload = (e) => {
        const base64 = (e.target?.result as string).split(",")[1];
        resolve({
          base64,
          mimeType: "image/jpeg",
          originalSize: file.size,
          compressedSize: file.size,
          width: 0,
          height: 0,
        });
      };
      reader.onerror = () => reject(new Error("Failed to read file"));
      reader.readAsDataURL(file);
      return;
    }

    const img = new Image();
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");

    if (!ctx) {
      reject(new Error("Canvas context not available"));
      return;
    }

    img.onload = () => {
      // Calculate new dimensions maintaining aspect ratio
      let { width, height } = img;
      if (width > maxWidth) {
        height = Math.round((height * maxWidth) / width);
        width = maxWidth;
      }

      canvas.width = width;
      canvas.height = height;

      // Draw and compress
      ctx.drawImage(img, 0, 0, width, height);

      // Convert to JPEG base64
      const dataUrl = canvas.toDataURL("image/jpeg", quality);
      const base64 = dataUrl.split(",")[1];
      const compressedSize = Math.round((base64.length * 3) / 4); // Approximate byte size

      resolve({
        base64,
        mimeType: "image/jpeg",
        originalSize: file.size,
        compressedSize,
        width,
        height,
      });
    };

    img.onerror = () => reject(new Error("Failed to load image"));
    img.src = URL.createObjectURL(file);
  });
}

/**
 * Compresses multiple images in parallel
 * @param files - Array of image files
 * @param maxWidth - Maximum width in pixels
 * @param quality - JPEG quality 0-1
 * @returns Promise resolving to array of compressed images
 */
export async function compressImages(
  files: File[],
  maxWidth: number = 1024,
  quality: number = 0.8
): Promise<CompressedImage[]> {
  return Promise.all(files.map((file) => compressImage(file, maxWidth, quality)));
}

/**
 * Validates if a file is a supported image type
 * @param file - File to validate
 * @returns True if supported
 */
export function isSupportedImage(file: File): boolean {
  const supportedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp", "image/heic", "image/heif"];
  return supportedTypes.includes(file.type.toLowerCase());
}

/**
 * Formats file size for display
 * @param bytes - Size in bytes
 * @returns Human-readable string
 */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}