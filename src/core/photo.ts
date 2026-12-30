export const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
export const ALLOWED_PHOTO_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

export interface PhotoValidation {
  ok: boolean;
  reason?: string;
}

/** 校验上传文件类型与大小；仅接受图片且不超过 8MB */
export function validatePhoto(name: string, sizeBytes: number, mime?: string): PhotoValidation {
  const lower = name.toLowerCase();
  const byExt = /\.(png|jpe?g|webp)$/.test(lower);
  const byMime = !mime || ALLOWED_PHOTO_TYPES.includes(mime);
  if (!byExt || !byMime) return { ok: false, reason: '仅支持 PNG / JPG / WEBP 图片' };
  if (sizeBytes <= 0 || sizeBytes > MAX_PHOTO_BYTES) return { ok: false, reason: '图片不能超过 8MB' };
  return { ok: true };
}

/** 取中心正方形裁剪区域，避免拉伸伙伴脸 */
export function computeSquareCrop(width: number, height: number): { sx: number; sy: number; size: number } {
  const size = Math.min(width, height);
  return { sx: Math.floor((width - size) / 2), sy: Math.floor((height - size) / 2), size };
}

/**
 * 将图片重绘到纯像素画布并输出圆形头像 PNG。
 * 重绘过程天然丢弃 EXIF 等元数据，不上传原图。
 */
export function createCircularAvatar(
  source: unknown,
  width: number,
  height: number,
  createCanvas: (size: number) => { width: number; height: number; getContext(type: '2d'): any; toDataURL?: (type?: string) => string },
  outputSize = 160,
): string {
  const canvas = createCanvas(outputSize);
  const ctx = canvas.getContext('2d');
  const crop = computeSquareCrop(width, height);
  ctx.clearRect(0, 0, outputSize, outputSize);
  ctx.save();
  ctx.beginPath();
  ctx.arc(outputSize / 2, outputSize / 2, outputSize / 2 - 2, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(source, crop.sx, crop.sy, crop.size, crop.size, 0, 0, outputSize, outputSize);
  ctx.restore();
  return canvas.toDataURL?.('image/png') ?? '';
}
