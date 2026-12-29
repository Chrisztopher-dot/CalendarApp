/**
 * Media compression and file utility helpers for client-side storage.
 * Compresses images via Canvas to prevent localStorage quota overflows.
 */

const ALLOWED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
const MAX_IMAGE_FILE_BYTES = 15 * 1024 * 1024; // 15 MB

export function validateImageFile(file) {
  if (!file || typeof file !== 'object') {
    throw new Error('No image file selected.');
  }
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error('Only PNG, JPEG, WebP, and GIF images are allowed.');
  }
  if (file.size > MAX_IMAGE_FILE_BYTES) {
    throw new Error('Image file is too large (max 15 MB).');
  }
}

export async function compressImageFile(file, maxWidth = 900, maxHeight = 900, quality = 0.75) {
  validateImageFile(file);
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        try {
          let { width, height } = img;

          if (width > maxWidth || height > maxHeight) {
            if (width > height) {
              height = Math.round((height * maxWidth) / width);
              width = maxWidth;
            } else {
              width = Math.round((width * maxHeight) / height);
              height = maxHeight;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Could not initialize image canvas context'));
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);

          // Prefer WebP and fall back to JPEG on browsers without WebP encoding support
          let dataUrl = canvas.toDataURL('image/webp', quality);
          if (!dataUrl.startsWith('data:image/webp')) {
            dataUrl = canvas.toDataURL('image/jpeg', quality);
          }
          resolve(dataUrl);
        } catch (err) {
          reject(err instanceof Error ? err : new Error('Failed to compress image'));
        }
      };
      img.onerror = () => reject(new Error('Failed to load image for compression'));
      img.src = event.target.result;
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export async function createThumbnail(file, size = 160) {
  return compressImageFile(file, size, size, 0.6);
}

export function formatFileSize(bytes) {
  if (!bytes) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}
