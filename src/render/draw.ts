import type { MonsterConfig, PetProfile } from '../core/types';
import { ELEMENT_NAMES } from '../core/stats';

export interface UIButton {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  label?: string;
  color?: string;
  textColor?: string;
  disabled?: boolean;
  small?: boolean;
}

const avatarCache = new Map<string, any>();

export function registerAvatarImage(url: string, image: any): void {
  avatarCache.set(url, image);
}

export function roundedRect(ctx: any, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

export function drawText(
  ctx: any, text: string, x: number, y: number,
  size = 16, color = '#4a3a2c', align: CanvasTextAlign = 'left', bold = false,
): void {
  ctx.fillStyle = color;
  ctx.font = `${bold ? 'bold ' : ''}${size}px "PingFang SC", "Microsoft YaHei", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

export function drawWrappedText(
  ctx: any, text: string, x: number, y: number, maxWidth: number,
  lineHeight = 24, size = 15, color = '#4a3a2c', align: CanvasTextAlign = 'left',
): number {
  ctx.font = `${size}px "PingFang SC", "Microsoft YaHei", sans-serif`;
  const chars = Array.from(text);
  const lines: string[] = [];
  let line = '';
  for (const ch of chars) {
    if (ctx.measureText(line + ch).width > maxWidth && line) {
      lines.push(line);
      line = ch;
    } else line += ch;
  }
  if (line) lines.push(line);
  const anchorX = align === 'center' ? x + maxWidth / 2 : align === 'right' ? x + maxWidth : x;
  lines.forEach((l, i) => drawText(ctx, l, anchorX, y + i * lineHeight, size, color, align));
  return lines.length * lineHeight;
}

export function drawButton(ctx: any, btn: UIButton): void {
  const bg = btn.disabled ? '#d5cec3' : (btn.color ?? '#ff9f68');
  ctx.fillStyle = 'rgba(90,70,50,0.16)';
  roundedRect(ctx, btn.x, btn.y + 3, btn.w, btn.h, 14);
  ctx.fill();
  ctx.fillStyle = bg;
  roundedRect(ctx, btn.x, btn.y, btn.w, btn.h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();
  if (btn.label) drawText(ctx, btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2, btn.small ? 14 : 17,
    btn.textColor ?? '#fffdf8', 'center', true);
}

export function hitButton(buttons: UIButton[], x: number, y: number): UIButton | null {
  for (let i = buttons.length - 1; i >= 0; i--) {
    const b = buttons[i];
    if (!b.disabled && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b;
  }
  return null;
}

export function drawBackground(ctx: any, width: number, height: number, sky = '#fdf3e1', ground = '#f3d9b1'): void {
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath(); ctx.arc(70, 120, 44, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(310, 180, 30, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = ground;
  ctx.beginPath();
  ctx.ellipse(width / 2, height - 60, width * 0.72, 130, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function drawBar(ctx: any, x: number, y: number, w: number, h: number, ratio: number, color: string, label: string): void {
  ctx.fillStyle = '#ffffff';
  roundedRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = color;
  const fillW = Math.max(0, Math.min(1, ratio)) * (w - 4);
  if (fillW > 0) {
    roundedRect(ctx, x + 2, y + 2, fillW, h - 4, (h - 4) / 2);
    ctx.fill();
  }
  drawText(ctx, label, x + w / 2, y + h / 2, Math.min(13, h - 3), '#4a3a2c', 'center', true);
}

/** Q 版宠物：身体模板 + 猫/狗特征 + 圆形照片头像 + 配饰 */
export function drawPet(ctx: any, pet: PetProfile, cx: number, cy: number, scale = 1): void {
  const r = 54 * scale;
  const bodyColor = pet.element === 'fluff' ? '#ffd7a8' : pet.element === 'bold' ? '#f5b097'
    : pet.element === 'sly' ? '#bcd9fa' : '#d5e8bc';
  ctx.save();
  ctx.translate(cx, cy);
  // 影子
  ctx.fillStyle = 'rgba(90,70,50,0.14)';
  ctx.beginPath(); ctx.ellipse(0, r * 1.05, r * 0.9, r * 0.22, 0, 0, Math.PI * 2); ctx.fill();
  // 耳朵
  ctx.fillStyle = bodyColor;
  const earY = -r * 0.72;
  if (pet.species === 'cat') {
    ctx.beginPath(); ctx.moveTo(-r * 0.72, earY); ctx.lineTo(-r * 0.52, -r * 1.25); ctx.lineTo(-r * 0.2, earY - r * 0.1); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(r * 0.72, earY); ctx.lineTo(r * 0.52, -r * 1.25); ctx.lineTo(r * 0.2, earY - r * 0.1); ctx.closePath(); ctx.fill();
  } else {
    ctx.beginPath(); ctx.ellipse(-r * 0.62, -r * 0.6, r * 0.26, r * 0.48, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(r * 0.62, -r * 0.6, r * 0.26, r * 0.48, 0.4, 0, Math.PI * 2); ctx.fill();
  }
  // 身体
  ctx.fillStyle = bodyColor;
  ctx.beginPath(); ctx.ellipse(0, r * 0.35, r * 0.82, r * 0.78, 0, 0, Math.PI * 2); ctx.fill();
  // 小爪
  ctx.fillStyle = '#fff7e8';
  ctx.beginPath(); ctx.ellipse(-r * 0.42, r * 0.95, r * 0.24, r * 0.16, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(r * 0.42, r * 0.95, r * 0.24, r * 0.16, 0, 0, Math.PI * 2); ctx.fill();
  // 圆形裁剪头像
  const headR = r * 0.72;
  const img = avatarCache.get(pet.avatar);
  ctx.save();
  ctx.beginPath(); ctx.arc(0, -r * 0.15, headR, 0, Math.PI * 2); ctx.clip();
  if (img) ctx.drawImage(img, -headR, -r * 0.15 - headR, headR * 2, headR * 2);
  else {
    ctx.fillStyle = '#fff0d9';
    ctx.fillRect(-headR, -r * 0.15 - headR, headR * 2, headR * 2);
    drawText(ctx, pet.name.slice(0, 1), 0, -r * 0.15, headR, '#a87b58', 'center', true);
  }
  ctx.restore();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3 * scale;
  ctx.beginPath(); ctx.arc(0, -r * 0.15, headR, 0, Math.PI * 2); ctx.stroke();
  // 配饰
  if (pet.accessoryId === 'bow') {
    ctx.fillStyle = '#ff7c93';
    ctx.beginPath(); ctx.ellipse(-r * 0.22, -r * 0.92, r * 0.2, r * 0.12, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(r * 0.22, -r * 0.92, r * 0.2, r * 0.12, 0.4, 0, Math.PI * 2); ctx.fill();
  } else if (pet.accessoryId === 'scarf') {
    ctx.fillStyle = '#6fbfaa';
    roundedRect(ctx, -r * 0.55, r * 0.12, r * 1.1, r * 0.22, r * 0.1); ctx.fill();
  } else if (pet.accessoryId === 'glasses') {
    ctx.strokeStyle = '#5a4636'; ctx.lineWidth = 2 * scale;
    ctx.beginPath(); ctx.arc(-r * 0.25, -r * 0.15, r * 0.18, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(r * 0.25, -r * 0.15, r * 0.18, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

/** Q 版城市传说怪物 */
export function drawMonster(ctx: any, m: MonsterConfig, cx: number, cy: number, scale = 1): void {
  const r = (m.isBoss ? 66 : 50) * scale;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = 'rgba(90,70,50,0.14)';
  ctx.beginPath(); ctx.ellipse(0, r * 1.05, r * 0.9, r * 0.2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = m.color;
  ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.92, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(-r * 0.6, -r * 0.82, r * 0.22, r * 0.42, -0.35, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(r * 0.6, -r * 0.82, r * 0.22, r * 0.42, 0.35, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = m.accent;
  ctx.beginPath(); ctx.ellipse(0, r * 0.25, r * 0.62, r * 0.42, 0, 0, Math.PI * 2); ctx.fill();
  // 眼睛
  ctx.fillStyle = '#4a3a2c';
  ctx.beginPath(); ctx.arc(-r * 0.28, -r * 0.1, r * 0.09, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(r * 0.28, -r * 0.1, r * 0.09, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#4a3a2c'; ctx.lineWidth = 2 * scale;
  ctx.beginPath(); ctx.arc(0, r * 0.08, r * 0.14, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  if (m.isBoss) {
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(0, -r * 1.08, r * 0.18, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  drawText(ctx, `${m.name} · ${ELEMENT_NAMES[m.element]}`, cx, cy + r * 1.28, 13, '#5a4636', 'center', true);
}
