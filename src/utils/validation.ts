// File size limit: 10MB
export const MAX_FILE_SIZE = 10 * 1024 * 1024;

// Allowed image formats
export const ALLOWED_IMAGE_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp'
];

export const ALLOWED_IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];

/**
 * Validates if a file is within size limits
 */
export function validateFileSize(file: File): { valid: boolean; error?: string } {
  if (file.size > MAX_FILE_SIZE) {
    return {
      valid: false,
      error: `File size exceeds ${MAX_FILE_SIZE / 1024 / 1024}MB limit. Please upload a smaller image.`
    };
  }
  return { valid: true };
}

/**
 * Validates if a file is an allowed image format
 */
export function validateImageFormat(file: File): { valid: boolean; error?: string } {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return {
      valid: false,
      error: `Invalid file format. Please upload a JPEG, PNG, or WebP image.`
    };
  }
  return { valid: true };
}

/**
 * Validates both size and format
 */
export function validateImageFile(file: File): { valid: boolean; error?: string } {
  const sizeValidation = validateFileSize(file);
  if (!sizeValidation.valid) {
    return sizeValidation;
  }
  
  const formatValidation = validateImageFormat(file);
  if (!formatValidation.valid) {
    return formatValidation;
  }
  
  return { valid: true };
}

/**
 * Validates a data URL represents an image and is within size limits
 */
export function validateDataUrl(dataUrl: string): { valid: boolean; error?: string } {
  // Check if it's a valid data URL
  if (!dataUrl.startsWith('data:image/')) {
    return { valid: false, error: 'Invalid image data' };
  }

  // Extract the mime type
  const mimeMatch = dataUrl.match(/^data:(image\/[a-z]+);base64,/);
  if (!mimeMatch) {
    return { valid: false, error: 'Invalid image format' };
  }

  const mimeType = mimeMatch[1];
  if (!ALLOWED_IMAGE_TYPES.includes(mimeType)) {
    return {
      valid: false,
      error: 'Invalid file format. Only JPEG, PNG, and WebP are allowed.'
    };
  }

  // Check size (base64 is ~33% larger than the original binary)
  const base64Data = dataUrl.split(',')[1];
  const sizeInBytes = (base64Data.length * 3) / 4;
  
  if (sizeInBytes > MAX_FILE_SIZE) {
    return {
      valid: false,
      error: `Image size exceeds ${MAX_FILE_SIZE / 1024 / 1024}MB limit`
    };
  }

  return { valid: true };
}

/**
 * Sanitizes a string to prevent XSS attacks
 */
export function sanitizeString(input: string, maxLength: number = 1000): string {
  // Remove any HTML tags
  const withoutTags = input.replace(/<[^>]*>/g, '');
  // Truncate to max length
  return withoutTags.slice(0, maxLength).trim();
}

/**
 * Validates a share ID format
 */
export function validateShareId(shareId: string): boolean {
  // Should be a UUID first segment (8 hex characters)
  return /^[0-9a-f]{8}$/.test(shareId);
}
