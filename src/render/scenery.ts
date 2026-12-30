import type { CityConfig, CityScenery } from '../core/types';
import { roundedRect } from './draw';

type Landmark = CityScenery['landmark'];
type FoodIcon = CityScenery['foodIcon'];
type Decor = CityScenery['decor'];

/** 城市地标剪影：以 (bx, by) 为底边中心 */
function drawLandmark(ctx: any, kind: Landmark, bx: number, by: number, accent: string, dir: number): void {
  ctx.save();
  ctx.translate(bx, by);
  ctx.scale(dir, 1);
  const dark = '#334656';
  const mid = '#4d6475';
  ctx.fillStyle = dark;
  ctx.strokeStyle = '#25343f';
  ctx.lineWidth = 2;

  switch (kind) {
    case 'bridge_tower': {
      // 断桥拱洞
      ctx.fillRect(-42, -20, 84, 20);
      ctx.fillStyle = '#7d94a3';
      ctx.beginPath(); ctx.arc(0, 0, 18, Math.PI, 0); ctx.fill();
      // 雷峰塔三层
      ctx.fillStyle = dark;
      for (let i = 0; i < 3; i++) {
        const y = -24 - i * 17;
        const w = 30 - i * 6;
        ctx.fillRect(-w / 2, y - 12, w, 12);
        ctx.beginPath(); ctx.moveTo(-w / 2 - 5, y - 12); ctx.lineTo(0, y - 21); ctx.lineTo(w / 2 + 5, y - 12); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(-2, y - 7, 4, 5);
        ctx.fillStyle = dark;
      }
      break;
    }
    case 'garden': {
      // 月亮门与飞檐
      ctx.fillRect(-34, -54, 68, 54);
      ctx.fillStyle = mid;
      ctx.fillRect(-24, -42, 48, 42);
      ctx.fillStyle = '#b7c9d8';
      ctx.beginPath(); ctx.arc(0, -20, 17, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.moveTo(-46, -54); ctx.quadraticCurveTo(0, -78, 46, -54); ctx.lineTo(38, -48); ctx.lineTo(-38, -48); ctx.closePath(); ctx.fill();
      break;
    }
    case 'bamboo_teahouse': {
      // 竹叶与茶铺
      ctx.fillStyle = '#5b7a63';
      for (const x of [-36, -29, 30, 37]) ctx.fillRect(x, -62, 4, 62);
      ctx.fillStyle = dark;
      ctx.fillRect(-26, -32, 52, 32);
      ctx.beginPath(); ctx.moveTo(-40, -32); ctx.lineTo(0, -52); ctx.lineTo(40, -32); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd166'; ctx.fillRect(-10, -22, 20, 14);
      break;
    }
    case 'belltower': {
      // 城墙与钟楼
      ctx.fillRect(-44, -24, 88, 24);
      for (let i = -40; i < 40; i += 16) ctx.fillRect(i, -30, 10, 8);
      ctx.fillStyle = dark;
      ctx.fillRect(-22, -54, 44, 30);
      ctx.beginPath(); ctx.moveTo(-36, -54); ctx.lineTo(0, -74); ctx.lineTo(36, -54); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(0, -40, 7, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'kapok_arcade': {
      // 骑楼拱廊 + 木棉
      ctx.fillRect(-40, -48, 80, 48);
      ctx.fillStyle = '#b7c9d8';
      for (const x of [-24, 0, 24]) {
        ctx.beginPath(); ctx.arc(x, -12, 9, Math.PI, 0); ctx.lineTo(x + 9, 0); ctx.lineTo(x - 9, 0); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#d96662';
      ctx.beginPath(); ctx.arc(-34, -56, 6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(34, -58, 5, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'stilt_cableway': {
      // 吊脚楼层叠 + 索道
      ctx.fillStyle = dark;
      ctx.fillRect(-38, -40, 30, 40); ctx.fillRect(12, -56, 28, 56);
      ctx.beginPath(); ctx.moveTo(-44, -40); ctx.lineTo(-23, -54); ctx.lineTo(-2, -40); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(6, -56); ctx.lineTo(26, -72); ctx.lineTo(46, -56); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = mid; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-50, -66); ctx.lineTo(50, -48); ctx.stroke();
      ctx.fillStyle = '#ffd166';
      roundedRect(ctx, -4, -58, 14, 10, 2); ctx.fill();
      break;
    }
    case 'onion_dome': {
      // 洋葱顶与雪松
      ctx.fillStyle = dark;
      ctx.fillRect(-18, -40, 36, 40);
      ctx.beginPath(); ctx.moveTo(-18, -40); ctx.quadraticCurveTo(-22, -64, 0, -76); ctx.quadraticCurveTo(22, -64, 18, -40); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(0, -78, 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#dce8ef';
      ctx.beginPath(); ctx.moveTo(-44, 0); ctx.lineTo(-34, -40); ctx.lineTo(-24, 0); ctx.closePath(); ctx.fill();
      break;
    }
    case 'dunes_grotto': {
      // 沙丘、石窟与月牙泉
      ctx.fillStyle = '#b08b66';
      ctx.beginPath(); ctx.moveTo(-48, 0); ctx.quadraticCurveTo(-14, -46, 48, -6); ctx.lineTo(48, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = dark;
      ctx.fillRect(-26, -52, 52, 34);
      for (const x of [-16, 0, 14]) {
        ctx.fillStyle = '#314150';
        roundedRect(ctx, x - 4, -42, 8, 16, 4); ctx.fill();
      }
      ctx.fillStyle = '#8fc6d4';
      ctx.beginPath(); ctx.ellipse(22, -6, 18, 6, -0.2, 0, Math.PI * 2); ctx.fill();
      break;
    }
  }
  ctx.fillStyle = accent;
  ctx.fillRect(-2, -4, 4, 4);
  ctx.restore();
}

/** 城市地形与气氛点缀，避开中央战斗区 */
function drawDecor(ctx: any, decor: Decor, width: number, height: number): void {
  const bottom = height - 128;
  ctx.save();
  switch (decor) {
    case 'ripple':
      ctx.strokeStyle = 'rgba(200,235,240,0.38)'; ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath(); ctx.arc(width / 2, bottom - 20 + i * 10, 60 + i * 38, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
      }
      break;
    case 'petal':
      ctx.fillStyle = 'rgba(255,214,224,0.85)';
      for (let i = 0; i < 9; i++) {
        ctx.beginPath(); ctx.ellipse(42 + (i * 47) % (width - 84), 190 + (i * 83) % 460, 4, 2.5, 0.6, 0, Math.PI * 2); ctx.fill();
      }
      break;
    case 'leaf':
      ctx.fillStyle = 'rgba(126,180,116,0.75)';
      for (let i = 0; i < 8; i++) {
        const x = i % 2 === 0 ? 44 : width - 44;
        ctx.beginPath(); ctx.ellipse(x, 200 + i * 58, 11, 4, i % 2 ? -0.5 : 0.5, 0, Math.PI * 2); ctx.fill();
      }
      break;
    case 'lantern':
      for (const x of [52, width - 52]) {
        ctx.strokeStyle = '#6b5a48'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x, 170); ctx.lineTo(x, 196); ctx.stroke();
        ctx.fillStyle = '#e2695a';
        ctx.beginPath(); ctx.ellipse(x, 210, 10, 13, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffd166'; ctx.fillRect(x - 5, 224, 10, 3);
      }
      break;
    case 'cotton':
      ctx.fillStyle = 'rgba(255,248,240,0.8)';
      for (let i = 0; i < 10; i++) {
        ctx.beginPath(); ctx.arc(46 + (i * 53) % (width - 92), 190 + (i * 97) % 440, 3, 0, Math.PI * 2); ctx.fill();
      }
      break;
    case 'fog':
      ctx.fillStyle = 'rgba(226,232,242,0.18)';
      for (let i = 0; i < 3; i++) {
        roundedRect(ctx, 34, 210 + i * 150, width - 68, 24, 12);
        ctx.fill();
      }
      break;
    case 'snow':
      ctx.fillStyle = 'rgba(240,248,255,0.75)';
      for (const x of [46, width - 46]) {
        ctx.beginPath(); ctx.ellipse(x, bottom - 8, 32, 14, 0, 0, Math.PI * 2); ctx.fill();
      }
      break;
    case 'sand':
      ctx.strokeStyle = 'rgba(255,232,190,0.36)'; ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath(); ctx.arc(width / 2, bottom + 12, 70 + i * 40, 1.1 * Math.PI, 1.9 * Math.PI); ctx.stroke();
      }
      break;
  }
  ctx.restore();
}

/** 当地特色美食图标，可用于背景城垛、传说页与美食补给页 */
export function drawFoodIcon(ctx: any, scenery: CityScenery, cx: number, cy: number, scale = 1): void {
  const r = 24 * scale;
  ctx.save();
  ctx.translate(cx, cy);
  // 暖色托盘
  ctx.fillStyle = 'rgba(255,176,84,0.18)';
  ctx.beginPath(); ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff3dd';
  ctx.strokeStyle = '#4b3b30';
  ctx.lineWidth = 2 * scale;
  ctx.beginPath(); ctx.arc(0, 0, r * 1.12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#4b3b30';
  ctx.lineWidth = 2 * scale;

  switch (scenery.foodIcon) {
    case 'bowl': {
      ctx.fillStyle = scenery.foodColor;
      ctx.beginPath(); ctx.arc(0, 2 * scale, r * 0.72, 0, Math.PI); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fffdf8';
      ctx.beginPath(); ctx.ellipse(0, 2 * scale, r * 0.72, r * 0.2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      for (const x of [-8, 0, 8]) {
        ctx.beginPath(); ctx.moveTo(x * scale, -6 * scale); ctx.quadraticCurveTo((x + 4) * scale, -12 * scale, x * scale, -18 * scale); ctx.stroke();
      }
      break;
    }
    case 'cake': {
      ctx.fillStyle = scenery.foodColor;
      ctx.beginPath(); ctx.ellipse(0, 4 * scale, r * 0.75, r * 0.42, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#7e3f24';
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.55, r * 0.18, 0, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'pastry': {
      ctx.fillStyle = '#e8b878';
      ctx.beginPath(); ctx.arc(0, 2 * scale, r * 0.72, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#8c4b32';
      ctx.fillRect(-r * 0.55, 2 * scale, r * 1.1, 6 * scale);
      ctx.fillStyle = '#d9a166';
      ctx.fillRect(-r * 0.6, 8 * scale, r * 1.2, 5 * scale);
      break;
    }
    case 'steamer': {
      ctx.fillStyle = '#c79a6b';
      roundedRect(ctx, -r * 0.75, -r * 0.1, r * 1.5, r * 0.75, 4 * scale); ctx.fill(); ctx.stroke();
      ctx.fillStyle = scenery.foodColor;
      for (const x of [-10, 0, 10]) {
        ctx.beginPath(); ctx.ellipse(x * scale, -4 * scale, 7 * scale, 5 * scale, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      break;
    }
    case 'skewer': {
      ctx.strokeStyle = '#8c6a48'; ctx.lineWidth = 2.5 * scale;
      ctx.beginPath(); ctx.moveTo(-12 * scale, 14 * scale); ctx.lineTo(12 * scale, -14 * scale); ctx.stroke();
      ctx.fillStyle = scenery.foodColor; ctx.strokeStyle = '#4b3b30'; ctx.lineWidth = 1.5 * scale;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath(); ctx.arc((-8 + i * 8) * scale, (10 - i * 9) * scale, 6 * scale, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      break;
    }
    case 'cup': {
      ctx.fillStyle = scenery.foodColor;
      roundedRect(ctx, -r * 0.42, -r * 0.55, r * 0.84, r * 1.15, 4 * scale); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#d96662'; ctx.lineWidth = 3 * scale;
      ctx.beginPath(); ctx.moveTo(4 * scale, -r * 0.8); ctx.lineTo(8 * scale, -r * 0.3); ctx.stroke();
      ctx.fillStyle = '#ffe08a';
      ctx.beginPath(); ctx.arc(-r * 0.42, -r * 0.2, 5 * scale, -Math.PI / 2, Math.PI / 2); ctx.fill();
      break;
    }
  }
  ctx.restore();
}

/** 在城市通用战场背景之上叠加当地建筑、地形与美食 */
export function drawCityScenery(ctx: any, city: CityConfig, width: number, height: number): void {
  const base = 168;
  drawLandmark(ctx, city.scenery.landmark, 74, base, city.palette.accent, 1);
  drawLandmark(ctx, city.scenery.landmark, width - 74, base, city.palette.accent, -1);
  drawDecor(ctx, city.scenery.decor, width, height);
  drawFoodIcon(ctx, city.scenery, 66, height - 58, 0.85);
  drawFoodIcon(ctx, city.scenery, width - 66, height - 58, 0.85);
}
