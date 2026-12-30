import type { CityConfig, PetProfile } from '../core/types';
import type { ReportData } from '../core/report';
import type { CanvasLike, Platform } from '../platform/types';
import { drawPet, drawText, drawWrappedText, roundedRect, drawMonster } from './draw';

/** 渲染仅含公开展示字段的战报卡；不写入原图、EXIF 或身份信息 */
export function renderReportCard(
  platform: Platform,
  data: ReportData,
  pet: PetProfile,
  city: CityConfig,
): CanvasLike {
  const w = 390;
  const h = 520;
  const canvas = platform.createOffscreenCanvas(w, h);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = city.palette.sky;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  roundedRect(ctx, 22, 22, w - 44, h - 44, 22);
  ctx.fill();
  drawText(ctx, '小智的宠物城市传说', w / 2, 62, 20, '#7b5b3e', 'center', true);
  drawText(ctx, data.headline, w / 2, 102, 21, '#4a3a2c', 'center', true);
  drawPet(ctx, pet, 120, 230, 0.9);
  drawMonster(ctx, city.boss, 275, 230, 0.68);
  drawText(ctx, `VS ${data.bossName}`, w / 2, 330, 16, '#a25f3c', 'center', true);
  drawText(ctx, `${data.result} · Lv.${data.level}`, w / 2, 362, 15, '#4a3a2c', 'center');
  drawWrappedText(ctx, city.codexText, 48, 396, w - 96, 22, 14, '#6b5a48', 'center');
  if (data.easterEgg) drawText(ctx, data.easterEgg, w / 2, 462, 13, '#c06c48', 'center');
  drawText(ctx, `家乡美食：${data.foodName}`, w / 2, 488, 12, '#8a7660', 'center');
  return canvas as any;
}
