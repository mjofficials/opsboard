/**
 * Finds the type of an image from its first bytes, because the name and type sent by the
 * browser can be faked. SVG is not supported, since it can contain scripts.
 */
export function detectImageType(file: Buffer) {
  const text = (start: number, end: number) => file.toString('latin1', start, end);

  if (text(0, 8) === '\x89PNG\r\n\x1a\n') return { extension: 'png', mimeType: 'image/png' };
  if (text(0, 3) === '\xff\xd8\xff') return { extension: 'jpg', mimeType: 'image/jpeg' };
  if (['GIF87a', 'GIF89a'].includes(text(0, 6))) return { extension: 'gif', mimeType: 'image/gif' };
  if (text(0, 4) === 'RIFF' && text(8, 12) === 'WEBP') return { extension: 'webp', mimeType: 'image/webp' };
  return undefined;
}
