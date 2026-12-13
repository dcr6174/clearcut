import { describe, expect, it } from 'vitest';
import { exportName, isTypingTarget, validateImage, MAX_IMAGE_BYTES } from '../src/lib/files';

describe('validateImage', () => {
  it('accepts PNG, JPEG and WEBP under the size limit', () => {
    for (const type of ['image/png', 'image/jpeg', 'image/webp']) {
      expect(validateImage({ type, size: 1024 })).toBeNull();
    }
  });
  it('rejects other types', () => {
    expect(validateImage({ type: 'image/gif', size: 10 })).toMatch(/PNG, JPG, or WEBP/);
    expect(validateImage({ type: '', size: 10 })).not.toBeNull();
  });
  it('rejects files over the limit but allows exactly the limit', () => {
    expect(validateImage({ type: 'image/png', size: MAX_IMAGE_BYTES })).toBeNull();
    expect(validateImage({ type: 'image/png', size: MAX_IMAGE_BYTES + 1 })).toMatch(/too large/);
  });
});

describe('exportName', () => {
  it('replaces the extension and adds the suffix', () => {
    expect(exportName('holiday photo.jpeg', 'image/png')).toBe('holiday photo-clearcut.png');
    expect(exportName('a.b.png', 'image/webp')).toBe('a.b-clearcut.webp');
    expect(exportName('scan.png', 'image/jpeg')).toBe('scan-clearcut.jpg');
  });
  it('falls back for missing names and unknown formats', () => {
    expect(exportName(undefined, 'image/png')).toBe('image-clearcut.png');
    expect(exportName('.png', 'image/png')).toBe('image-clearcut.png');
    expect(exportName('x.png', 'image/avif')).toBe('x-clearcut.png');
  });
});

describe('isTypingTarget', () => {
  it('detects text fields', () => {
    expect(isTypingTarget({ tagName: 'INPUT' } as any)).toBe(true);
    expect(isTypingTarget({ tagName: 'TEXTAREA' } as any)).toBe(true);
    expect(isTypingTarget({ tagName: 'DIV', isContentEditable: true } as any)).toBe(true);
  });
  it('ignores everything else', () => {
    expect(isTypingTarget({ tagName: 'BUTTON' } as any)).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
    expect(isTypingTarget({} as any)).toBe(false);
  });
});

it('rejects empty images before loading a model', () => {
  expect(validateImage({ type: 'image/jpeg', size: 0 })).toMatch(/empty/i);
});
