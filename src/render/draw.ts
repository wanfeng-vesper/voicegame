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

/** 厚涂卡通风场景：冷色城墙雪地 + 暖色石砖战场 + 火把光晕 */
export function drawBackground(
  ctx: any, width: number, height: number,
  sky = '#cbd9e6', ground = '#c9a98c', accent = '#4f9e8b',
): void {
  const fieldTop = 168;
  const fieldBottom = height - 128;
  const side = 34;

  // 深蓝灰底与冷调天空
  ctx.fillStyle = '#2c3947';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, fieldTop);
  ctx.fillStyle = 'rgba(38,56,76,0.34)';
  ctx.fillRect(0, 0, width, fieldTop);

  // 远景屋檐与山影剪影
  ctx.fillStyle = '#3d5265';
  ctx.beginPath();
  ctx.moveTo(0, 118); ctx.lineTo(58, 72); ctx.lineTo(118, 114);
  ctx.lineTo(175, 84); ctx.lineTo(240, 118); ctx.lineTo(310, 66);
  ctx.lineTo(width, 112); ctx.lineTo(width, fieldTop); ctx.lineTo(0, fieldTop);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(232,244,250,0.42)';
  ctx.beginPath(); ctx.moveTo(58, 72); ctx.lineTo(90, 94); ctx.lineTo(28, 94); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(310, 66); ctx.lineTo(344, 92); ctx.lineTo(276, 92); ctx.closePath(); ctx.fill();

  // 两侧城墙与积雪
  ctx.fillStyle = '#607282';
  ctx.fillRect(0, fieldTop - 24, side + 6, fieldBottom - fieldTop + 30);
  ctx.fillRect(width - side - 6, fieldTop - 24, side + 6, fieldBottom - fieldTop + 30);
  ctx.fillStyle = '#dce8ef';
  ctx.fillRect(0, fieldTop - 26, side + 8, 12);
  ctx.fillRect(width - side - 8, fieldTop - 26, side + 8, 12);
  ctx.fillStyle = 'rgba(214,232,242,0.72)';
  ctx.beginPath(); ctx.ellipse(side + 6, fieldTop + 12, 26, 14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(width - side - 6, fieldTop + 12, 26, 14, 0, 0, Math.PI * 2); ctx.fill();

  // 石砖战场底色
  ctx.fillStyle = ground;
  ctx.fillRect(side, fieldTop, width - side * 2, fieldBottom - fieldTop);
  ctx.fillStyle = 'rgba(78,58,48,0.38)';
  ctx.fillRect(side, fieldTop, width - side * 2, fieldBottom - fieldTop);

  // 交错石砖纹理
  const brickH = 46;
  const brickW = 68;
  for (let row = 0, y = fieldTop; y < fieldBottom; row++, y += brickH) {
    const offset = row % 2 === 0 ? 0 : brickW / 2;
    for (let col = -1, x = side - offset; x < width - side; col++, x += brickW) {
      const bx = Math.max(side, x + 2);
      const bw = Math.min(width - side, x + brickW - 2) - bx;
      if (bw <= 2) continue;
      const bh = Math.min(brickH - 3, fieldBottom - y - 2);
      const tone = ((row * 7 + col * 13) % 5) * 0.026;
      ctx.fillStyle = `rgba(255,232,208,${0.05 + tone})`;
      ctx.fillRect(bx, y + 2, bw, bh);
      ctx.fillStyle = 'rgba(42,32,28,0.20)';
      ctx.fillRect(bx, y + bh, bw, 2);
    }
  }

  // 战场边缘压线（城市主题色）
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.strokeRect(side, fieldTop, width - side * 2, fieldBottom - fieldTop);

  // 火把与暖光
  const torches = [[18, fieldTop + 64], [width - 18, fieldTop + 64], [18, fieldBottom - 66], [width - 18, fieldBottom - 66]];
  for (const [tx, ty] of torches) {
    ctx.fillStyle = 'rgba(255,176,84,0.12)';
    ctx.beginPath(); ctx.arc(tx, ty - 10, 44, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,176,84,0.20)';
    ctx.beginPath(); ctx.arc(tx, ty - 10, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5a3c2c';
    ctx.fillRect(tx - 3, ty - 4, 6, 28);
    ctx.fillStyle = '#e87a3c';
    ctx.beginPath(); ctx.ellipse(tx, ty - 12, 8, 14, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.ellipse(tx, ty - 10, 4.5, 9, 0, 0, Math.PI * 2); ctx.fill();
  }

  // 底部城墙护栏与城垛
  ctx.fillStyle = '#455666';
  ctx.fillRect(0, fieldBottom, width, height - fieldBottom);
  ctx.fillStyle = '#8fa2b0';
  ctx.fillRect(0, fieldBottom, width, 10);
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#5c7080' : '#526575';
    ctx.fillRect(6 + i * (width / 8), fieldBottom + 14, width / 8 - 12, 30);
  }

  // 飘雪与微光
  ctx.fillStyle = 'rgba(255,255,255,0.62)';
  for (let i = 0; i < 16; i++) {
    const sx = (i * 73 + 29) % width;
    const sy = (i * 137 + 41) % (fieldBottom - 20) + 20;
    ctx.beginPath(); ctx.arc(sx, sy, i % 3 === 0 ? 2.4 : 1.4, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawBar(ctx: any, x: number, y: number, w: number, h: number, ratio: number, color: string, label: string): void {
  ctx.fillStyle = 'rgba(32,26,22,0.78)';
  roundedRect(ctx, x - 2, y - 2, w + 4, h + 4, h / 2 + 2);
  ctx.fill();
  ctx.fillStyle = '#efe7d8';
  roundedRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = color;
  const fillW = Math.max(0, Math.min(1, ratio)) * (w - 4);
  if (fillW > 0) {
    roundedRect(ctx, x + 2, y + 2, fillW, h - 4, (h - 4) / 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    roundedRect(ctx, x + 3, y + 3, Math.max(0, fillW - 2), Math.max(2, (h - 6) / 2), (h - 6) / 4);
    ctx.fill();
  }
  drawText(ctx, label, x + w / 2, y + h / 2, Math.min(13, h - 3), '#fffdf8', 'center', true);
}

/** Q 版伙伴：身体模板 + 猫/狗特征 + 圆形照片头像 + 配饰，深色描边厚涂风 */
export function drawPet(ctx: any, pet: PetProfile, cx: number, cy: number, scale = 1): void {
  const r = 78 * scale;
  const bodyColor = pet.element === 'fluff' ? '#f6c98b' : pet.element === 'bold' ? '#e99c86'
    : pet.element === 'sly' ? '#9dc4ec' : '#c3dba8';
  const outline = '#4b3b30';
  ctx.save();
  ctx.translate(cx, cy);
  // 落地影
  ctx.fillStyle = 'rgba(28,22,18,0.34)';
  ctx.beginPath(); ctx.ellipse(0, r * 1.08, r * 0.92, r * 0.22, 0, 0, Math.PI * 2); ctx.fill();
  // 耳朵（描边）
  ctx.fillStyle = bodyColor;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 3 * scale;
  const earY = -r * 0.72;
  if (pet.species === 'cat') {
    ctx.beginPath(); ctx.moveTo(-r * 0.72, earY); ctx.lineTo(-r * 0.52, -r * 1.25); ctx.lineTo(-r * 0.2, earY - r * 0.1); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(r * 0.72, earY); ctx.lineTo(r * 0.52, -r * 1.25); ctx.lineTo(r * 0.2, earY - r * 0.1); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.ellipse(-r * 0.62, -r * 0.6, r * 0.26, r * 0.48, -0.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(r * 0.62, -r * 0.6, r * 0.26, r * 0.48, 0.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  // 身体与高光
  ctx.beginPath(); ctx.ellipse(0, r * 0.35, r * 0.82, r * 0.78, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,248,230,0.34)';
  ctx.beginPath(); ctx.ellipse(-r * 0.26, r * 0.16, r * 0.34, r * 0.44, -0.35, 0, Math.PI * 2); ctx.fill();
  // 小爪
  ctx.fillStyle = '#fff4e2';
  ctx.beginPath(); ctx.ellipse(-r * 0.42, r * 0.95, r * 0.25, r * 0.17, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(r * 0.42, r * 0.95, r * 0.25, r * 0.17, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // 圆形裁剪头像
  const headR = r * 0.72;
  const img = avatarCache.get(pet.avatar);
  ctx.save();
  ctx.beginPath(); ctx.arc(0, -r * 0.15, headR, 0, Math.PI * 2); ctx.clip();
  if (img) ctx.drawImage(img, -headR, -r * 0.15 - headR, headR * 2, headR * 2);
  else {
    ctx.fillStyle = '#ffeed3';
    ctx.fillRect(-headR, -r * 0.15 - headR, headR * 2, headR * 2);
    drawText(ctx, pet.name.slice(0, 1), 0, -r * 0.15, headR * 0.94, '#a86b43', 'center', true);
  }
  ctx.restore();
  ctx.strokeStyle = '#fff7e8';
  ctx.lineWidth = 4 * scale;
  ctx.beginPath(); ctx.arc(0, -r * 0.15, headR, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2 * scale;
  ctx.beginPath(); ctx.arc(0, -r * 0.15, headR + 2 * scale, 0, Math.PI * 2); ctx.stroke();
  // 配饰
  if (pet.accessoryId === 'bow') {
    ctx.fillStyle = '#f2748c'; ctx.strokeStyle = outline; ctx.lineWidth = 2 * scale;
    ctx.beginPath(); ctx.ellipse(-r * 0.22, -r * 0.92, r * 0.2, r * 0.12, -0.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(r * 0.22, -r * 0.92, r * 0.2, r * 0.12, 0.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else if (pet.accessoryId === 'scarf') {
    ctx.fillStyle = '#6fbfaa'; ctx.strokeStyle = outline; ctx.lineWidth = 2 * scale;
    roundedRect(ctx, -r * 0.56, r * 0.12, r * 1.12, r * 0.22, r * 0.1); ctx.fill(); ctx.stroke();
  } else if (pet.accessoryId === 'glasses') {
    ctx.strokeStyle = outline; ctx.lineWidth = 3 * scale;
    ctx.beginPath(); ctx.arc(-r * 0.25, -r * 0.15, r * 0.18, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(r * 0.25, -r * 0.15, r * 0.18, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

/** Q 版城市传说怪物（放大 + 厚涂描边表情） */
export function drawMonster(ctx: any, m: MonsterConfig, cx: number, cy: number, scale = 1): void {
  const r = (m.isBoss ? 96 : 72) * scale;
  const outline = '#4b3b30';
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = 'rgba(28,22,18,0.36)';
  ctx.beginPath(); ctx.ellipse(0, r * 1.05, r * 0.92, r * 0.2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = m.color;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 3.5 * scale;
  ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.92, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(-r * 0.6, -r * 0.82, r * 0.22, r * 0.42, -0.35, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(r * 0.6, -r * 0.82, r * 0.22, r * 0.42, 0.35, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // 高光与肚皮
  ctx.fillStyle = 'rgba(255,248,230,0.3)';
  ctx.beginPath(); ctx.ellipse(-r * 0.3, -r * 0.4, r * 0.3, r * 0.24, -0.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = m.accent;
  ctx.beginPath(); ctx.ellipse(0, r * 0.3, r * 0.62, r * 0.42, 0, 0, Math.PI * 2); ctx.fill();
  // 大眼睛 + 高光 + 腮红
  ctx.fillStyle = '#3b2e26';
  ctx.beginPath(); ctx.arc(-r * 0.28, -r * 0.1, r * 0.12, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(r * 0.28, -r * 0.1, r * 0.12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fffdf8';
  ctx.beginPath(); ctx.arc(-r * 0.31, -r * 0.14, r * 0.04, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(r * 0.25, -r * 0.14, r * 0.04, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(232,120,110,0.45)';
  ctx.beginPath(); ctx.ellipse(-r * 0.5, r * 0.08, r * 0.11, r * 0.07, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(r * 0.5, r * 0.08, r * 0.11, r * 0.07, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = outline; ctx.lineWidth = 2.5 * scale;
  ctx.beginPath(); ctx.arc(0, r * 0.08, r * 0.15, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  if (m.isBoss) {
    ctx.fillStyle = '#ffd166'; ctx.strokeStyle = outline; ctx.lineWidth = 2 * scale;
    ctx.beginPath(); ctx.arc(0, -r * 1.08, r * 0.18, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
  // 名字牌
  const label = `${m.name} · ${ELEMENT_NAMES[m.element]}`;
  ctx.font = `bold 13px "PingFang SC", "Microsoft YaHei", sans-serif`;
  const tw = ctx.measureText(label).width;
  ctx.fillStyle = 'rgba(42,34,28,0.8)';
  roundedRect(ctx, cx - tw / 2 - 10, cy + r * 1.12, tw + 20, 24, 8); ctx.fill();
  drawText(ctx, label, cx, cy + r * 1.12 + 12, 13, '#fff7e8', 'center', true);
}
