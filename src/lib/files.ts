export const MAX_IMAGE_BYTES = 25e6;
export const ACCEPTED_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;

/** Returns a user-facing error message, or null when the file can be processed. */
export function validateImage(file: { type: string; size: number }): string | null {
  if (!(ACCEPTED_TYPES as readonly string[]).includes(file.type)) {
    return 'Use a PNG, JPG, or WEBP image.';
  }
  if (file.size === 0) return 'This image is empty. Choose a complete PNG, JPG, or WEBP file.';
  if (file.size > MAX_IMAGE_BYTES) {
    return 'This image is too large to process safely on this device. Try a file under 25 MB.';
  }
  return null;
}

const EXTENSIONS: Record<string, string> = {
  'image/png': 'png',
  'image/webp': 'webp',
  'image/jpeg': 'jpg',
};

/** "holiday photo.jpeg" + image/png -> "holiday photo-clearcut.png" */
export function exportName(sourceName: string | undefined, format: string): string {
  const base = sourceName?.replace(/\.[^.]+$/, '').trim() || 'image';
  return `${base}-clearcut.${EXTENSIONS[format] ?? 'png'}`;
}

/** True when a keyboard event comes from a field where the user is typing text. */
export function isTypingTarget(target: EventTarget | null): boolean {
  const el = target as { tagName?: string; isContentEditable?: boolean } | null;
  if (!el || typeof el.tagName !== 'string') return false;
  return el.isContentEditable === true || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName);
}
