import { describe, it, expect } from 'vitest';
import type { CanvasLike, Platform, ShareOutcome, VoiceResult } from '../src/platform/types';
import { GameApp } from '../src/render/app';
import { loadSave } from '../src/core/storage';

function fakeCanvas(): CanvasLike {
  const ctx: any = new Proxy({}, {
    get: (_t, prop) => {
      if (prop === 'measureText') return (s: string) => ({ width: s.length * 10 });
      return () => {};
    },
    set: () => true,
  });
  return { width: 390, height: 844, getContext: () => ctx, toDataURL: () => 'data:image/png;base64,PUREPIXELS' };
}

class FakePlatform implements Platform {
  kind = 'web' as const;
  store = new Map<string, string>();
  voiceQueue: Array<VoiceResult | null> = [];
  adResult = true;
  shareResult: ShareOutcome = 'success';
  adCalls: string[] = [];
  private canvas = fakeCanvas();
  private tapHandler: (x: number, y: number) => void = () => {};
  audio = {
    supported: () => true,
    listenOnce: (cb: (r: VoiceResult | null) => void) => cb(this.voiceQueue.shift() ?? { text: '', rms: 0.2 }),
    cancel: () => {},
  };
  ads = {
    showRewarded: async (placement: string) => { this.adCalls.push(placement); return this.adResult; },
  };
  share = {
    share: async () => this.shareResult,
    saveImage: async () => true,
  };
  photo = {
    choose: async () => ({ source: {}, width: 300, height: 200, name: 'cat.png', sizeBytes: 1024, mime: 'image/png' }),
  };
  createCanvas = () => this.canvas;
  createOffscreenCanvas = (w: number, h: number) => {
    const c = fakeCanvas();
    c.width = w;
    c.height = h;
    return c;
  };
  createImage = () => ({ onload: null as any, src: '' });
  readRaw = (k: string) => this.store.get(k) ?? null;
  writeRaw = (k: string, v: string) => { this.store.set(k, v); };
  getViewport = () => ({ width: 390, height: 844 });
  getPixelRatio = () => 1;
  onResize = () => {};
  onTap = (cb: (x: number, y: number) => void) => { this.tapHandler = cb; };
  promptInput = async (_title: string, def = '') => def;
  tap(x: number, y: number): void { this.tapHandler(x, y); }
}

async function click(app: GameApp, platform: FakePlatform, id: string): Promise<void> {
  app['render']();
  const btn = app['buttons'].find(b => b.id === id);
  expect(btn, `按钮不存在: ${id}（当前界面 ${app['screen']}）`).toBeDefined();
  platform.tap(btn!.x + 1, btn!.y + 1);
  for (let i = 0; i < 4; i++) await new Promise(r => setTimeout(r, 0));
}

function advance(app: GameApp, seconds: number): void {
  for (let i = 0; i < seconds * 20; i++) {
    app['update'](0.05);
    app['render']();
  }
}

async function createPet(app: GameApp, platform: FakePlatform): Promise<void> {
  await click(app, platform, 'home:create');
  await click(app, platform, 'create:photo');
  await click(app, platform, 'create:confirm');
  expect(app['save'].pet).not.toBeNull();
}

describe('端到端游玩流程', () => {
  it('创建伙伴后自动存档，重开无需重新上传照片', async () => {
    const platform = new FakePlatform();
    const app = new GameApp(platform);
    await createPet(app, platform);
    expect(platform.store.get('save')).toContain('小基米');
    const reopened = new GameApp(platform);
    expect(reopened['save'].pet?.name).toBe('小基米');
  });

  it('语音路径完整通关第一城：技能、增益、美食、Boss 语音打断、战报分享', async () => {
    const platform = new FakePlatform();
    const app = new GameApp(platform);
    await createPet(app, platform);
    await click(app, platform, 'home:play');
    expect(app['screen']).toBe('intro');
    await click(app, platform, 'intro:go');

    // 用语音喊技能
    platform.voiceQueue.push({ text: '抓挠', rms: 0.2 });
    await click(app, platform, 'voice');
    expect(app['battle']?.['queuedSkillId']).toBe('scratch');

    // 推进至第一个三选一，语音选第二个
    for (let i = 0; i < 100 && app['screen'] === 'battle'; i++) advance(app, 0.2);
    expect(app['screen']).toBe('reward');
    platform.voiceQueue.push({ text: '第二个', rms: 0.2 });
    await click(app, platform, 'voice_reward');
    expect(app['screen']).not.toBe('reward');

    // 推进经过美食节点与后续增益，持续用语音喊技能
    for (let guard = 0; guard < 200; guard++) {
      if (app['screen'] === 'battle') {
        if (app['battle']?.phase === 'boss_charge') break;
        if (guard % 3 === 0) {
          platform.voiceQueue.push({ text: '抓挠', rms: 0.3 });
          await click(app, platform, 'voice');
        }
        advance(app, 0.2);
      }
      else if (app['screen'] === 'reward') await click(app, platform, 'reward:0');
      else if (app['screen'] === 'food') await click(app, platform, 'food:eat');
      else break;
    }
    expect(app['screen']).toBe('battle');
    expect(app['battle']?.currentMonster.isBoss).toBe(true);

    // Boss 蓄力 -> 语音打断（含彩蛋）
    for (let i = 0; i < 40 && app['battle']?.phase !== 'boss_charge'; i++) advance(app, 0.1);
    expect(app['battle']?.phase).toBe('boss_charge');
    platform.voiceQueue.push({ text: '打断', rms: 0.3 });
    await click(app, platform, 'voice_interrupt');
    expect(app['battle']?.easterEgg).toBeTruthy();
    expect(platform.adCalls).toEqual([]);

    // 打完 Boss 通关并生成战报（打断后继续用语音喊技能）
    for (let i = 0; i < 400 && app['screen'] !== 'victory' && app['screen'] !== 'defeated'; i++) {
      if (i % 2 === 0 && app['battle']?.phase !== 'boss_charge') {
        const s = [...(app['save'].pet?.skills ?? [])]
          .reverse()
          .find(s => (app['battle']?.['cooldowns'][s.poolId] ?? 0) === 0);
        if (s) {
          platform.voiceQueue.push({ text: s.phrase, rms: 0.3 });
          await click(app, platform, 'voice');
        }
      }
      advance(app, 0.1);
    }
    expect(app['screen'], `日志：${app['battle']?.log.slice(-8).join(' | ')}；增益：${JSON.stringify(app['battle']?.buffs)}`).toBe('victory');
    expect(app['reportData']?.cityName).toBe('杭州');
    expect(app['save'].clearedCities.map(c => c.cityId)).toContain('hangzhou');
    expect(app['save'].unlockedCityIndex).toBe(1);
    await click(app, platform, 'victory:share');
    expect(platform.shareResult).toBe('success');
  });

  it('纯按钮路径与麦克风降级：拒绝麦克风仍可打断 Boss 通关', async () => {
    const platform = new FakePlatform();
    const app = new GameApp(platform);
    await createPet(app, platform);
    // 麦克风不可用 -> 自动降级
    platform.audio.supported = () => false;
    await click(app, platform, 'home:mute');
    expect(app['save'].muteMode).toBe(true);
    await click(app, platform, 'home:play');
    await click(app, platform, 'intro:go');

    for (let guard = 0; guard < 300; guard++) {
      if (app['screen'] === 'battle') {
        if (app['battle']?.phase === 'boss_charge') {
          await click(app, platform, 'battle:interrupt');
          expect(app['battle']?.easterEgg).toBeNull();
        } else {
          const skill = app['save'].pet?.skills[0];
          if (skill && guard % 4 === 0) await click(app, platform, `skill:${skill.poolId}`);
          advance(app, 0.2);
        }
      } else if (app['screen'] === 'reward') await click(app, platform, 'reward:0');
      else if (app['screen'] === 'food') await click(app, platform, 'food:eat');
      else break;
    }
    expect(app['screen']).toBe('victory');
    expect(platform.adCalls).toEqual([]);
  });

  it('音量过小会提示且在 Boss 窗口判打断失败；体力不足提供免费与广告两条路', async () => {
    const platform = new FakePlatform();
    const app = new GameApp(platform);
    await createPet(app, platform);
    app['save'].stamina = 0;
    await click(app, platform, 'home:play');
    expect(app['screen']).toBe('stamina');
    await click(app, platform, 'stamina:free');
    expect(app['save'].stamina).toBe(1);
    app['save'].stamina = 0;
    await click(app, platform, 'stamina:ad');
    expect(platform.adCalls).toEqual(['food']);
    expect(app['save'].stamina).toBe(1);

    await click(app, platform, 'nav:home');
    await click(app, platform, 'home:play');
    await click(app, platform, 'intro:go');
    app['battle']?.['enterNode'](app['battle'].city.nodes.length - 1);
    for (let i = 0; i < 40 && app['battle']?.phase !== 'boss_charge'; i++) advance(app, 0.1);
    expect(app['battle']?.phase).toBe('boss_charge');
    const before = app['battle']!.player.spirit;
    platform.voiceQueue.push({ text: '打断', rms: 0.001 });
    await click(app, platform, 'voice_interrupt');
    expect(app['battle']!.player.spirit).toBeLessThan(before);
    expect(app['toast']).toContain('没听清');
  });

  it('战败复活每局限一次，关闭广告开关后不会请求广告', async () => {
    const platform = new FakePlatform();
    const app = new GameApp(platform);
    await createPet(app, platform);
    await click(app, platform, 'home:play');
    await click(app, platform, 'intro:go');
    const battle = app['battle']!;
    battle.player.spirit = 0;
    battle.phase = 'defeated';
    app['syncBattleScreen']();
    expect(app['screen']).toBe('defeated');
    await click(app, platform, 'defeated:revive');
    expect(platform.adCalls).toEqual(['revive']);
    expect(battle.reviveUsed).toBe(true);
    battle.player.spirit = 0;
    battle.phase = 'defeated';
    app['syncBattleScreen']();
    await click(app, platform, 'defeated:quit');
    expect(app['screen']).toBe('home');

    app['save'].adsEnabled = false;
    expect(platform.adCalls).toHaveLength(1);
  });

  it('无需上传照片即可选用系统默认伙伴开局，并支持切换预设与照片定制', async () => {
    const platform = new FakePlatform();
    const app = new GameApp(platform);
    await click(app, platform, 'home:play');
    expect(app['screen']).toBe('create');
    await click(app, platform, 'create:confirm');
    expect(app['screen']).toBe('home');
    expect(app['save'].pet?.name).toBe('橘子');
    expect(app['save'].pet?.avatar).toBe('');
    expect(loadSave(k => platform.readRaw(k)).pet?.name).toBe('橘子');

    await click(app, platform, 'home:create');
    await click(app, platform, 'partner:preset:tuanzi');
    await click(app, platform, 'create:confirm');
    expect(app['save'].pet?.name).toBe('团子');
    expect(app['save'].pet?.element).toBe('sly');

    await click(app, platform, 'home:create');
    await click(app, platform, 'create:photo');
    await click(app, platform, 'create:confirm');
    expect(app['save'].pet?.avatar).toContain('data:image/png');
  });

  it('系统默认伙伴可完整通关第一城', async () => {
    const platform = new FakePlatform();
    const app = new GameApp(platform);
    await click(app, platform, 'home:play');
    await click(app, platform, 'create:confirm');
    await click(app, platform, 'home:play');
    await click(app, platform, 'intro:go');
    for (let guard = 0; guard < 400; guard++) {
      if (app['screen'] === 'battle') {
        const skill = [...(app['save'].pet?.skills ?? [])]
          .reverse()
          .find(s => (app['battle']?.['cooldowns'][s.poolId] ?? 0) === 0);
        if (app['battle']?.phase === 'boss_charge') await click(app, platform, 'battle:interrupt');
        else {
          if (skill && guard % 2 === 0) await click(app, platform, `skill:${skill.poolId}`);
          advance(app, 0.2);
        }
      } else if (app['screen'] === 'reward') await click(app, platform, 'reward:0');
      else if (app['screen'] === 'food') await click(app, platform, 'food:eat');
      else break;
    }
    expect(app['screen'], `默认伙伴未通关，日志：${app['battle']?.log.slice(-5).join(' | ')}`).toBe('victory');
    expect(app['reportData']?.petName).toBe('橘子');
  }, 20000);

  it('固定线路跨两城：语音路径与纯按钮路径各通关杭州与苏州', async () => {
    for (const mode of ['voice', 'button'] as const) {
      const platform = new FakePlatform();
      const app = new GameApp(platform);
      await createPet(app, platform);
      if (mode === 'button') {
        platform.audio.supported = () => false;
        await click(app, platform, 'home:mute');
      }

      for (let city = 0; city < 2; city++) {
        await click(app, platform, 'home:play');
        expect(app['screen']).toBe('intro');
        expect(app['battle']?.city.name).toBe(city === 0 ? '杭州' : '苏州');
        await click(app, platform, 'intro:go');
        for (let guard = 0; guard < 400; guard++) {
          if (app['screen'] === 'battle') {
            const skill = [...(app['save'].pet?.skills ?? [])]
              .reverse()
              .find(s => (app['battle']?.['cooldowns'][s.poolId] ?? 0) === 0);
            if (app['battle']?.phase === 'boss_charge') {
              if (mode === 'voice') {
                platform.voiceQueue.push({ text: '打断', rms: 0.3 });
                await click(app, platform, 'voice_interrupt');
              } else await click(app, platform, 'battle:interrupt');
            } else {
              if (skill && guard % 2 === 0) {
                if (mode === 'voice') {
                  platform.voiceQueue.push({ text: skill.phrase, rms: 0.3 });
                  await click(app, platform, 'voice');
                } else await click(app, platform, `skill:${skill.poolId}`);
              }
              advance(app, 0.2);
            }
          } else if (app['screen'] === 'reward') {
            if (mode === 'voice') {
              platform.voiceQueue.push({ text: '第一个', rms: 0.3 });
              await click(app, platform, 'voice_reward');
            } else await click(app, platform, 'reward:0');
          } else if (app['screen'] === 'food') await click(app, platform, 'food:eat');
          else break;
        }
        expect(app['screen'], `${mode} 第 ${city + 1} 城未通关，日志：${app['battle']?.log.slice(-5).join(' | ')}`).toBe('victory');
        await click(app, platform, 'victory:home');
      }
      expect(app['save'].clearedCities.map(c => c.cityId)).toEqual(['hangzhou', 'suzhou']);
      expect(app['save'].unlockedCityIndex).toBe(2);
      expect(platform.adCalls).toEqual([]);
    }
  }, 40000);
});
