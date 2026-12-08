import type { Bg, Transform, Edge } from '../types';
export async function render(
  original: HTMLImageElement,
  result: HTMLImageElement,
  bg: Bg,
  t: Transform,
  edge: Edge,
  format = 'image/png',
  quality = 0.94,
) {
  const c = document.createElement('canvas');
  c.width = original.naturalWidth;
  c.height = original.naturalHeight;
  const x = c.getContext('2d')!;
  if (bg.type === 'color') {
    x.fillStyle = bg.value;
    x.fillRect(0, 0, c.width, c.height);
  } else if (bg.type === 'gradient') {
    const g = x.createLinearGradient(0, 0, c.width, c.height);
    g.addColorStop(0, '#ffdfc7');
    g.addColorStop(1, '#c9d9ff');
    x.fillStyle = g;
    x.fillRect(0, 0, c.width, c.height);
  }
  x.save();
  x.globalAlpha = edge.opacity / 100;
  x.translate(c.width / 2 + t.x, c.height / 2 + t.y);
  x.rotate((t.rotation * Math.PI) / 180);
  x.scale(t.scale * (t.flipX ? -1 : 1), t.scale * (t.flipY ? -1 : 1));
  x.filter = `blur(${edge.feather / 2}px)`;
  x.drawImage(result, -c.width / 2, -c.height / 2, c.width, c.height);
  x.restore();
  return new Promise<Blob>((res, rej) =>
    c.toBlob((b) => (b ? res(b) : rej(new Error('Export failed'))), format, quality),
  );
}
export function download(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
