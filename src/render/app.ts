import type { CanvasLike, Platform, VoiceResult } from '../platform/types';
import type { CityConfig, Element, EquippedSkill, PetProfile, SaveData, Species } from '../core/types';
import { loadSave, persistSave, refreshTimers, defaultSave } from '../core/storage';
import { CITIES, canEnterCity, completeCity } from '../core/cities';
import { createPetProfile, createDefaultPartner, DEFAULT_PARTNERS, updatePetSkills } from '../core/pet';
import { createCircularAvatar, validatePhoto } from '../core/photo';
import { ELEMENT_NAMES } from '../core/stats';
import { SKILL_POOL, validateEquippedSkills, defaultEquippedSkills } from '../core/skills';
import { Battle } from '../core/battle';
import { CATEGORY_META } from '../core/citySkills';
import { matchCommand, passesVolumeGate } from '../core/voice';
import { canClaimFreeFood, canStartRun, consumeStamina, grantFood } from '../core/stamina';
import { buildReportData, type ReportData } from '../core/report';
import { renderReportCard } from './reportCard';
import { drawCityScenery, drawFoodIcon } from './scenery';
import { drawBackground, drawBar, drawButton, drawMonster, drawPet, drawText, drawWrappedText, hitButton, registerAvatarImage, roundedRect, type UIButton } from './draw';

type Screen = 'home' | 'create' | 'skills' | 'codex' | 'stamina' | 'intro' | 'battle' | 'reward' | 'food' | 'defeated' | 'victory';

interface CreateDraft {
  name: string;
  species: Species;
  element: Element;
  accessoryId: string;
  avatar: string;
}

const ACCESSORIES = [
  { id: 'none', name: '无' },
  { id: 'bow', name: '蝴蝶结' },
  { id: 'scarf', name: '小围巾' },
  { id: 'glasses', name: '圆眼镜' },
];

export class GameApp {
  private platform: Platform;
  private canvas: CanvasLike;
  private ctx: any;
  private dpr: number;
  private width = 390;
  private height = 844;
  private save: SaveData;
  private screen: Screen = 'home';
  private buttons: UIButton[] = [];
  private toast = '';
  private toastUntil = 0;
  private battle: Battle | null = null;
  private activeCityIndex = 0;
  private reportData: ReportData | null = null;
  private reportCanvas: CanvasLike | null = null;
  private draft: CreateDraft | null = null;
  private selectedDefaultPartner = DEFAULT_PARTNERS[0].id;
  private skillDraft: EquippedSkill[] | null = null;
  private selectedPoolIndex = 0;
  private listening = false;
  private lastFrame = 0;
  private victoryRecorded = false;
  private loadedAvatars = new Set<string>();

  constructor(platform: Platform) {
    this.platform = platform;
    this.canvas = platform.createCanvas();
    this.ctx = this.canvas.getContext('2d');
    this.dpr = platform.getPixelRatio();
    const size = platform.getViewport();
    this.width = size.width;
    this.height = size.height;
    this.canvas.width = this.width * this.dpr;
    this.canvas.height = this.height * this.dpr;
    this.save = loadSave(k => platform.readRaw(k));
    this.syncAvatar();
    platform.onResize(() => {
      this.canvas.width = this.width * this.dpr;
      this.canvas.height = this.height * this.dpr;
    });
    platform.onTap((x, y) => this.onTap(x, y));
  }

  start(): void {
    const loop = (ts: number) => {
      const dt = this.lastFrame ? Math.min(0.1, (ts - this.lastFrame) / 1000) : 0;
      this.lastFrame = ts;
      this.update(dt);
      this.render();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  private commit(): void {
    persistSave((k, v) => this.platform.writeRaw(k, v), this.save);
  }

  private say(text: string, seconds = 2.4): void {
    this.toast = text;
    this.toastUntil = Date.now() + seconds * 1000;
  }

  private syncAvatar(): void {
    const avatar = this.save.pet?.avatar;
    if (avatar && !this.loadedAvatars.has(avatar)) {
      this.loadedAvatars.add(avatar);
      const img = this.createImage();
      img.onload = () => registerAvatarImage(avatar, img);
      img.src = avatar;
    }
  }

  private createImage(): any {
    return this.platform.createImage();
  }

  private update(dt: number): void {
    this.save = refreshTimers(this.save);
    if (!this.battle) return;
    const before = this.battle.phase;
    const changed = this.battle.tick(dt);
    if (changed || before !== this.battle.phase) this.syncBattleScreen();
  }

  private syncBattleScreen(): void {
    if (!this.battle) return;
    const p = this.battle.phase;
    if (p === 'intro') this.screen = 'intro';
    else if (p === 'fighting' || p === 'boss_charge' || p === 'boss_stun') this.screen = 'battle';
    else if (p === 'reward') this.screen = 'reward';
    else if (p === 'food') this.screen = 'food';
    else if (p === 'defeated') this.screen = 'defeated';
    else if (p === 'victory') this.onVictory();
  }

  private onVictory(): void {
    if (this.victoryRecorded) return;
    this.victoryRecorded = true;
    this.save = completeCity(this.save, this.activeCityIndex);
    this.commit();
    if (this.battle && this.save.pet) {
      const city = CITIES[this.activeCityIndex];
      this.reportData = buildReportData(this.save.pet, city, this.battle.easterEgg);
      this.reportCanvas = renderReportCard(this.platform, this.reportData, this.save.pet, city);
    }
    this.screen = 'victory';
  }

  private onTap(x: number, y: number): void {
    const btn = hitButton(this.buttons, x, y);
    if (btn) this.handleButton(btn.id);
  }

  private async handleButton(id: string): Promise<void> {
    if (id === 'voice' || id === 'voice_interrupt' || id === 'voice_reward') { this.startListening(); return; }
    if (id.startsWith('nav:')) { this.screen = id.split(':')[1] as Screen; return; }
    if (id.startsWith('city:')) {
      const idx = Number(id.split(':')[1]);
      if (canEnterCity(this.save, idx)) this.startCity(idx);
      else this.say('请先通关前一城');
      return;
    }
    if (id.startsWith('partner:preset:')) {
      this.selectedDefaultPartner = id.slice('partner:preset:'.length);
      this.draft = null;
      return;
    }
    switch (id) {
      case 'home:play': {
        if (!this.save.pet) { this.screen = 'create'; this.draft = null; return; }
        this.save = refreshTimers(this.save);
        if (!canStartRun(this.save)) { this.screen = 'stamina'; return; }
        this.save = consumeStamina(this.save);
        this.commit();
        this.startCity(Math.min(this.save.unlockedCityIndex, CITIES.length - 1));
        return;
      }
      case 'home:create': this.draft = null; this.screen = 'create'; return;
      case 'home:skills':
        if (!this.save.pet) { this.say('先选一只伙伴吧'); return; }
        this.skillDraft = this.save.pet.skills.map(s => ({ ...s }));
        this.screen = 'skills';
        return;
      case 'home:codex': this.screen = 'codex'; return;
      case 'home:mute':
        this.save.muteMode = !this.save.muteMode;
        this.commit();
        this.say(this.save.muteMode ? '已切换为纯按钮模式' : '语音已开启');
        return;
      case 'home:ads':
        this.save.adsEnabled = !this.save.adsEnabled;
        this.commit();
        return;
      case 'stamina:free': {
        const r = grantFood(this.save, 'free');
        if (!r.ok) this.say(r.reason ?? '无法领取');
        else { this.save = r.save; this.commit(); this.say('吃了一份当地美食，体力 +1'); }
        return;
      }
      case 'stamina:ad': {
        if (!this.save.adsEnabled) { this.say('广告已关闭'); return; }
        const ok = await this.platform.ads.showRewarded('food');
        if (!ok) { this.say('未完成观看，未发放奖励'); return; }
        const r = grantFood(this.save, 'ad');
        if (!r.ok) this.say(r.reason ?? '无法领取');
        else { this.save = r.save; this.commit(); this.say('看广告领到当地美食，体力 +1'); }
        return;
      }
      case 'create:photo': await this.pickPhoto(); return;
      case 'create:name': {
        const base = this.draft ?? this.customDraftFromSelected();
        const input = await this.platform.promptInput('给伙伴起个名字', base.name);
        if (input) base.name = input.slice(0, 8);
        this.draft = base;
        return;
      }
      case 'create:confirm': this.confirmCreate(); return;
      case 'skills:toggle': case 'skills:toggle:0': case 'skills:toggle:1': case 'skills:toggle:2':
      case 'skills:toggle:3': case 'skills:toggle:4': case 'skills:toggle:5': case 'skills:toggle:6':
      case 'skills:toggle:7': case 'skills:toggle:8': case 'skills:toggle:9': {
        const idx = id.includes(':') ? Number(id.split(':')[2]) : this.selectedPoolIndex;
        const def = SKILL_POOL[idx];
        if (!this.skillDraft) return;
        const equippedIdx = this.skillDraft.findIndex(s => s.poolId === def.id);
        if (equippedIdx >= 0) {
          if (this.skillDraft.length <= 2) { this.say('至少保留 2 个技能'); return; }
          this.skillDraft.splice(equippedIdx, 1);
        } else {
          if (this.skillDraft.length >= 3) { this.say('最多装配 3 个技能'); return; }
          this.skillDraft.push({ poolId: def.id, name: def.name, phrase: def.name });
        }
        return;
      }
      case 'skills:save': {
        if (!this.skillDraft || !this.save.pet) return;
        const check = validateEquippedSkills(this.skillDraft);
        if (!check.ok) { this.say(check.reason ?? '技能配置有误'); return; }
        const interrupt = await this.platform.promptInput('Boss 打断口令（2~4 字）', this.save.pet.interruptPhrase);
        this.save = { ...this.save, pet: { ...updatePetSkills(this.save.pet, this.skillDraft), interruptPhrase: (interrupt || this.save.pet.interruptPhrase).trim() || '打断' } };
        this.commit();
        this.screen = 'home';
        this.say('技能与口令已保存');
        return;
      }
      case 'intro:go': this.battle?.beginRun(); this.syncBattleScreen(); return;
      case 'food:eat': this.battle?.eatFood(); this.syncBattleScreen(); return;
      case 'reward:0': case 'reward:1': case 'reward:2': {
        this.battle?.chooseReward(Number(id.split(':')[1]));
        this.syncBattleScreen();
        return;
      }
      case 'battle:interrupt': {
        const res = this.battle?.attemptInterrupt('button');
        if (res && !res.ok) this.say(res.reason ?? '当前无法打断');
        this.syncBattleScreen();
        return;
      }
      case 'defeated:revive': {
        if (!this.save.adsEnabled) { this.say('广告已关闭'); return; }
        const ok = await this.platform.ads.showRewarded('revive');
        if (!ok) { this.say('未完成观看，未发放复活'); return; }
        if (this.battle?.revive()) this.syncBattleScreen();
        else this.say('本局复活次数已用完');
        return;
      }
      case 'defeated:quit': this.battle = null; this.screen = 'home'; return;
      case 'victory:share': {
        if (!this.reportCanvas) return;
        const res = await this.platform.share.share(this.reportCanvas);
        if (res === 'cancel') this.say('已取消分享');
        else if (res === 'unavailable') this.say('当前不支持直接分享，可保存图片');
        return;
      }
      case 'victory:save': {
        if (!this.reportCanvas) return;
        const ok = await this.platform.share.saveImage(this.reportCanvas);
        this.say(ok ? '战报卡已保存' : '保存失败，请重试');
        return;
      }
      case 'victory:home': this.battle = null; this.screen = 'home'; return;
    }
    if (id.startsWith('skill:')) {
      const poolId = id.slice(6);
      if (this.battle?.queueSkill(poolId)) this.say(`已排入：${this.save.pet?.skills.find(s => s.poolId === poolId)?.name ?? ''}`, 0.8);
      else this.say('技能冷却中或当前不可释放', 1);
    }
    if (id.startsWith('draft:species:')) { const d = this.draft ?? this.customDraftFromSelected(); d.species = id.split(':')[2] as Species; this.draft = d; }
    if (id.startsWith('draft:element:')) { const d = this.draft ?? this.customDraftFromSelected(); d.element = id.split(':')[2] as Element; this.draft = d; }
    if (id.startsWith('draft:acc:')) { const d = this.draft ?? this.customDraftFromSelected(); d.accessoryId = id.split(':')[2]; this.draft = d; }
    if (id.startsWith('pool:')) this.selectedPoolIndex = Number(id.split(':')[1]);
    if (id.startsWith('edit:skill:')) {
      const idx = Number(id.split(':')[2]);
      const s = this.skillDraft?.[idx];
      if (!s) return;
      const name = await this.platform.promptInput('技能名称', s.name);
      const phrase = await this.platform.promptInput('语音口令（2~4 字）', s.phrase);
      if (name && phrase && this.skillDraft) {
        this.skillDraft[idx] = { ...s, name: name.slice(0, 8), phrase: phrase.slice(0, 6) };
      }
    }
  }

  private emptyDraft(): CreateDraft {
    return { name: '小基米', species: 'cat', element: 'fluff', accessoryId: 'none', avatar: '' };
  }

  private customDraftFromSelected(): CreateDraft {
    const p = createDefaultPartner(this.selectedDefaultPartner);
    return { name: p.name, species: p.species, element: p.element, accessoryId: p.accessoryId, avatar: p.avatar };
  }

  private async pickPhoto(): Promise<void> {
    const picked = await this.platform.photo.choose();
    if (!picked) return;
    const check = validatePhoto(picked.name, picked.sizeBytes, picked.mime);
    if (!check.ok) { this.say(check.reason ?? '图片不合法'); return; }
    if (!this.draft) this.draft = this.emptyDraft();
    const avatar = createCircularAvatar(picked.source, picked.width, picked.height, size => this.platform.createOffscreenCanvas(size, size));
    if (!avatar) { this.say('图片处理失败，请换一张'); return; }
    this.draft.avatar = avatar;
    const img = this.createImage();
    img.onload = () => registerAvatarImage(avatar, img);
    img.src = avatar;
    this.say('头像已裁剪，EXIF 已剥离');
  }

  private confirmCreate(): void {
    const pet = this.draft ? createPetProfile({ ...this.draft }) : createDefaultPartner(this.selectedDefaultPartner);
    this.save = { ...this.save, pet };
    this.commit();
    this.syncAvatar();
    this.screen = 'home';
    this.say(`${pet.name} 来啦，一起出发吧！`);
  }

  private startCity(index: number): void {
    const city = CITIES[index];
    if (!city || !this.save.pet) return;
    this.activeCityIndex = index;
    this.victoryRecorded = false;
    this.battle = new Battle(city, this.save.pet, index);
    this.battle.start();
    this.reportData = null;
    this.reportCanvas = null;
    this.screen = 'intro';
  }

  private startListening(): void {
    if (this.save.muteMode) { this.say('当前为纯按钮模式'); return; }
    if (!this.platform.audio.supported()) {
      this.save.muteMode = true;
      this.commit();
      this.say('麦克风不可用，已切换按钮模式');
      return;
    }
    if (this.listening) return;
    this.listening = true;
    this.say('请说出口令…', 3);
    this.platform.audio.listenOnce(result => {
      this.listening = false;
      this.handleVoiceResult(result);
    });
  }

  private handleVoiceResult(result: VoiceResult | null): void {
    if (result === null) {
      this.save.muteMode = true;
      this.commit();
      this.say('麦克风不可用，已切换按钮模式');
      return;
    }
    if (!passesVolumeGate(result.rms)) {
      if (this.battle?.phase === 'boss_charge') {
        this.battle.failInterrupt();
        this.syncBattleScreen();
      }
      this.say('没听清，再说一次或点按钮');
      return;
    }
    const pet = this.save.pet;
    if (!pet) return;
    const ctx = this.battle?.phase === 'boss_charge' ? 'boss_charge'
      : this.battle?.phase === 'reward' ? 'reward' : 'battle';
    const cmd = matchCommand(result.text, pet, ctx);
    if (!cmd) { this.say('没听懂口令，可直接点按钮'); return; }
    if (cmd.kind === 'skill') {
      if (this.battle?.queueSkill(cmd.poolId)) this.say(`收到：${cmd.phrase}`, 0.8);
      else this.say('技能冷却中', 1);
    } else if (cmd.kind === 'reward') {
      this.battle?.chooseReward(cmd.index);
      this.syncBattleScreen();
    } else if (cmd.kind === 'interrupt') {
      this.battle?.attemptInterrupt('voice');
      this.syncBattleScreen();
    }
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);
    this.buttons = [];
    const city = CITIES[this.activeCityIndex] ?? CITIES[0];
    drawBackground(ctx, this.width, this.height, city.palette.sky, city.palette.ground, city.palette.accent);
    drawCityScenery(ctx, city, this.width, this.height);
    switch (this.screen) {
      case 'home': this.renderHome(); break;
      case 'create': this.renderCreate(); break;
      case 'skills': this.renderSkills(); break;
      case 'codex': this.renderCodex(); break;
      case 'stamina': this.renderStamina(); break;
      case 'intro': this.renderIntro(); break;
      case 'battle': this.renderBattle(); break;
      case 'reward': this.renderReward(); break;
      case 'food': this.renderFood(); break;
      case 'defeated': this.renderDefeated(); break;
      case 'victory': this.renderVictory(); break;
    }
    if (this.toast && Date.now() < this.toastUntil) {
      ctx.fillStyle = 'rgba(60,45,32,0.88)';
      roundedRect(ctx, 35, this.height - 110, this.width - 70, 44, 14);
      ctx.fill();
      drawText(ctx, this.toast, this.width / 2, this.height - 88, 14, '#fffaf2', 'center', true);
    }
  }

  private addButton(b: UIButton): void {
    this.buttons.push(b);
    drawButton(this.ctx, b);
  }

  private header(title: string): void {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(32,44,56,0.86)';
    roundedRect(ctx, 16, 20, this.width - 32, 74, 14); ctx.fill();
    drawText(ctx, title, this.width / 2, 48, 22, '#fff7e8', 'center', true);
    drawText(ctx, `体力 ${this.save.stamina}/${this.save.maxStamina}  ·  美食 ${this.save.dailyFreeMeals}  ·  图鉴 ${this.save.clearedCities.length}/${CITIES.length}`,
      this.width / 2, 80, 13, '#d3e1ec', 'center');
  }

  private titleBar(text: string): void {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(32,44,56,0.86)';
    roundedRect(ctx, 16, 18, this.width - 32, 40, 12); ctx.fill();
    drawText(ctx, text, this.width / 2, 38, 18, '#fff7e8', 'center', true);
  }

  private renderHome(): void {
    const ctx = this.ctx;
    this.header('小游的伙伴城市传说');
    const city = CITIES[Math.min(this.save.unlockedCityIndex, CITIES.length - 1)];
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    roundedRect(ctx, 24, 104, this.width - 48, 320, 20); ctx.fill();
    if (this.save.pet) drawPet(ctx, this.save.pet, this.width / 2, 230, 0.95);
    drawText(ctx, this.save.pet ? `${this.save.pet.name} · Lv.${this.save.pet.level}` : '还没有伙伴，先挑一个吧',
      this.width / 2, 340, 17, '#4a3a2c', 'center', true);
    drawText(ctx, `下一站：${city.name}（${city.difficulty}/${CITIES.length}）`, this.width / 2, 380, 15, '#a25f3c', 'center', true);
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    roundedRect(ctx, 24, 442, this.width - 48, 120, 18); ctx.fill();
    drawText(ctx, '城市线路（所有人同线路、难度递增）', this.width / 2, 460, 12, '#6b5a48', 'center', true);
    drawText(ctx, CITIES.slice(0, 4).map(c => c.name).join(' → '), this.width / 2, 484, 12, '#6b5a48', 'center');
    drawText(ctx, CITIES.slice(4).map(c => c.name).join(' → '), this.width / 2, 506, 12, '#6b5a48', 'center');
    drawText(ctx, `已解锁 ${this.save.unlockedCityIndex + 1} 城 · 通关前一城解锁下一城`, this.width / 2, 530, 12, '#8a7660', 'center');
    drawText(ctx, `语音：${this.save.muteMode ? '按钮模式' : '开启'} · 广告：${this.save.adsEnabled ? '开启' : '关闭'}`, this.width / 2, 550, 12, '#8a7660', 'center');

    this.addButton({ id: 'home:play', x: 55, y: 590, w: 280, h: 58, label: this.save.pet ? '出发！去下一城' : '选个伙伴出发' });
    this.addButton({ id: 'home:create', x: 40, y: 666, w: 145, h: 48, label: '更换伙伴', color: '#8fc7b2', small: true });
    this.addButton({ id: 'home:skills', x: 205, y: 666, w: 145, h: 48, label: '技能与口令', color: '#b9a6e3', small: true });
    this.addButton({ id: 'home:codex', x: 40, y: 726, w: 145, h: 48, label: '城市图鉴', color: '#f3c677', small: true });
    this.addButton({ id: 'home:mute', x: 205, y: 726, w: 145, h: 48, label: this.save.muteMode ? '开启语音' : '静音模式', color: '#c9bfb2', small: true });
    this.addButton({ id: 'home:ads', x: 140, y: 786, w: 110, h: 34, label: this.save.adsEnabled ? '广告:开' : '广告:关', color: '#d8cfc2', small: true });
  }

  private renderCreate(): void {
    const ctx = this.ctx;
    this.header('挑选你的伙伴');
    ctx.fillStyle = 'rgba(32,44,56,0.72)';
    roundedRect(ctx, 32, 90, this.width - 64, 22, 7); ctx.fill();
    drawText(ctx, '默认伙伴一键开玩，也可以上传照片定制', this.width / 2, 101, 11, '#d3e1ec', 'center');
    drawText(ctx, '系统默认伙伴', 30, 128, 13, '#fff7e8', 'left', true);
    DEFAULT_PARTNERS.forEach((p, i) => {
      const x = 24 + i * 88;
      const y = 142;
      const active = !this.draft && this.selectedDefaultPartner === p.id;
      ctx.fillStyle = active ? '#fff1db' : 'rgba(255,255,255,0.82)';
      roundedRect(ctx, x, y, 80, 72, 12); ctx.fill();
      if (active) {
        ctx.strokeStyle = '#ff9f68'; ctx.lineWidth = 2; ctx.stroke();
      }
      drawText(ctx, p.name, x + 40, y + 26, 15, '#4a3a2c', 'center', true);
      drawText(ctx, `${ELEMENT_NAMES[p.element]}·${p.species === 'cat' ? '猫' : '狗'}`, x + 40, y + 52, 11, '#8a7660', 'center');
      this.buttons.push({ id: `partner:preset:${p.id}`, x, y, w: 80, h: 72 });
    });

    const d = this.draft;
    const preview = d
      ? createPetProfile({ ...d })
      : createDefaultPartner(this.selectedDefaultPartner);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    roundedRect(ctx, 24, 228, this.width - 48, 176, 18); ctx.fill();
    drawPet(ctx, preview, this.width / 2, 306, 0.62);
    drawText(ctx, d ? `${d.name}（自定义）` : `${preview.name} · ${DEFAULT_PARTNERS.find(p => p.id === this.selectedDefaultPartner)?.tagline ?? ''}`,
      this.width / 2, 376, 15, '#4a3a2c', 'center', true);

    this.addButton({ id: 'create:photo', x: 45, y: 416, w: 140, h: 42, label: d?.avatar ? '更换照片' : '上传伙伴照片', color: '#8fc7b2', small: true });
    this.addButton({ id: 'create:name', x: 205, y: 416, w: 140, h: 42, label: '改名字', color: '#f3c677', small: true });
    ctx.fillStyle = 'rgba(250,244,232,0.9)';
    roundedRect(ctx, 24, 462, this.width - 48, 242, 16); ctx.fill();
    drawText(ctx, '自定义外形', 36, 478, 13, '#6b5a48', 'left', true);
    drawText(ctx, '物种', 44, 496, 13, '#6b5a48', 'left', true);
    this.addButton({ id: 'draft:species:cat', x: 40, y: 512, w: 145, h: 38, label: '猫猫', color: d?.species === 'cat' ? '#ff9f68' : '#d8cfc2', small: true });
    this.addButton({ id: 'draft:species:dog', x: 205, y: 512, w: 145, h: 38, label: '狗狗', color: d?.species === 'dog' ? '#ff9f68' : '#d8cfc2', small: true });
    drawText(ctx, '属性（绒→猛→巧→糯→绒）', 44, 566, 12, '#6b5a48', 'left', true);
    (['fluff', 'bold', 'sly', 'calm'] as Element[]).forEach((el, i) => {
      this.addButton({ id: `draft:element:${el}`, x: 35 + i * 84, y: 584, w: 76, h: 36, label: ELEMENT_NAMES[el], color: d?.element === el ? '#ff9f68' : '#d8cfc2', small: true });
    });
    drawText(ctx, '配饰', 44, 638, 13, '#6b5a48', 'left', true);
    ACCESSORIES.forEach((a, i) => {
      this.addButton({ id: `draft:acc:${a.id}`, x: 35 + i * 84, y: 656, w: 76, h: 36, label: a.name, color: d?.accessoryId === a.id ? '#b9a6e3' : '#d8cfc2', small: true });
    });
    drawText(ctx, '照片仅在本地裁剪成头像，自动剥离 EXIF', this.width / 2, 718, 11, '#d3e1ec', 'center');
    this.addButton({ id: 'create:confirm', x: 55, y: 738, w: 280, h: 52, label: d ? '生成伙伴，开始旅行' : '就选它，开始旅行' });
    this.addButton({ id: 'nav:home', x: 145, y: 802, w: 100, h: 30, label: '返回', color: '#c9bfb2', small: true });
  }

  private renderSkills(): void {
    const ctx = this.ctx;
    if (!this.save.pet) return;
    const draft = this.skillDraft ?? this.save.pet.skills;
    this.skillDraft = draft;
    this.header('猫狗梗技能与语音口令');
    drawText(ctx, `已装配 ${draft.length}/3（点技能名改口令）`, 30, 112, 14, '#6b5a48', 'left', true);
    const chosen = SKILL_POOL.slice(0, 10);
    chosen.forEach((s, i) => {
      const y = 136 + i * 52;
      const equipped = draft.find(d => d.poolId === s.id);
      ctx.fillStyle = equipped ? '#fff3df' : 'rgba(255,255,255,0.75)';
      roundedRect(ctx, 22, y, this.width - 44, 46, 12); ctx.fill();
      drawText(ctx, equipped ? `${equipped.name} · 喊「${equipped.phrase}」` : s.name, 36, y + 16, 14, '#4a3a2c', 'left', true);
      drawText(ctx, s.description, 36, y + 34, 11, '#8a7660', 'left');
      this.addButton({ id: `skills:toggle:${i}`, x: this.width - 100, y: y + 6, w: 70, h: 34, label: equipped ? '卸下' : '装配', color: equipped ? '#8fc7b2' : '#d8cfc2', small: true });
      if (equipped) {
        const idx = draft.indexOf(equipped);
        // 虚拟点击区：点击技能文字编辑名称与口令
        this.buttons.push({ id: `edit:skill:${idx}`, x: 26, y, w: this.width - 130, h: 46 });
        drawText(ctx, '编辑', this.width - 120, y + 23, 11, '#a25f3c', 'center', true);
      }
    });
    this.addButton({ id: 'skills:save', x: 55, y: 678, w: 280, h: 52, label: '保存技能与打断口令' });
    this.addButton({ id: 'nav:home', x: 145, y: 748, w: 100, h: 36, label: '返回', color: '#c9bfb2', small: true });
    drawText(ctx, `Boss 打断口令：「${this.save.pet.interruptPhrase}」（保存时可改）`, this.width / 2, 804, 12, '#8a7660', 'center');
  }

  private renderCodex(): void {
    const ctx = this.ctx;
    this.header('城市传说图鉴');
    drawText(ctx, `按固定线路逐城解锁 · 已收集 ${this.save.clearedCities.length}/${CITIES.length}`, this.width / 2, 108, 13, '#7b634c', 'center');
    CITIES.forEach((c, i) => {
      const y = 128 + i * 76;
      const unlocked = canEnterCity(this.save, i);
      const cleared = this.save.clearedCities.some(e => e.cityId === c.id);
      ctx.fillStyle = cleared ? 'rgba(255,255,255,0.92)' : 'rgba(255,255,255,0.55)';
      roundedRect(ctx, 22, y, this.width - 44, 68, 14); ctx.fill();
      drawText(ctx, `${i + 1}. ${unlocked ? c.name : '未解锁'}`, 36, y + 22, 15, '#4a3a2c', 'left', true);
      drawText(ctx, cleared ? `Boss：${c.boss.name} · 美食：${c.food.name}` : unlocked ? '可挑战' : '通关前一城解锁',
        36, y + 46, 12, '#8a7660', 'left');
      if (unlocked) this.buttons.push({ id: `city:${i}`, x: 22, y, w: this.width - 44, h: 68 });
    });
    this.addButton({ id: 'nav:home', x: 145, y: 754, w: 100, h: 40, label: '返回', color: '#c9bfb2', small: true });
  }

  private renderStamina(): void {
    const ctx = this.ctx;
    this.header('美食与体力');
    const city = CITIES[Math.min(this.save.unlockedCityIndex, CITIES.length - 1)];
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    roundedRect(ctx, 30, 120, this.width - 60, 260, 20); ctx.fill();
    drawText(ctx, `当前体力 ${this.save.stamina}/${this.save.maxStamina}`, this.width / 2, 170, 20, '#4a3a2c', 'center', true);
    drawText(ctx, `当地美食：${city.food.name}`, this.width / 2, 215, 17, '#a25f3c', 'center', true);
    drawText(ctx, '每天免费美食可补体力，也可等 15 分钟自然恢复 1 点', this.width / 2, 260, 13, '#6b5a48', 'center');
    drawText(ctx, `今日剩余免费美食：${this.save.dailyFreeMeals} 份`, this.width / 2, 296, 14, '#6b5a48', 'center');
    drawText(ctx, '不设内购，广告完全可选', this.width / 2, 336, 12, '#8a7660', 'center');
    this.addButton({ id: 'stamina:free', x: 55, y: 430, w: 280, h: 54, label: `免费吃一份${city.food.name}（+1）`, color: '#8fc7b2' });
    this.addButton({ id: 'stamina:ad', x: 55, y: 500, w: 280, h: 54, label: '看激励视频领一份美食（+1）', color: '#f3c677' });
    this.addButton({ id: 'nav:home', x: 145, y: 590, w: 100, h: 40, label: '返回', color: '#c9bfb2', small: true });
  }

  private renderIntro(): void {
    const ctx = this.ctx;
    const city = CITIES[this.activeCityIndex];
    this.titleBar(`第 ${city.difficulty} 城 · ${city.name}`);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    roundedRect(ctx, 26, 120, this.width - 52, 210, 20); ctx.fill();
    city.legend.forEach((line, i) => {
      drawWrappedText(ctx, line, 48, 164 + i * 62, this.width - 96, 24, 16, '#5a4636', 'center');
    });
    drawMonster(ctx, city.boss, this.width / 2, 426, 0.78);
    drawText(ctx, `传说 Boss：${city.boss.name}`, this.width / 2, 576, 17, '#ffd166', 'center', true);
    ctx.fillStyle = 'rgba(32,44,56,0.72)';
    roundedRect(ctx, 88, 592, 214, 36, 10); ctx.fill();
    drawFoodIcon(ctx, city.scenery, 118, 610, 0.7);
    drawText(ctx, `本地美食：${city.food.name}`, 142, 610, 14, '#fff7e8', 'left', true);
    this.addButton({ id: 'intro:go', x: 55, y: 680, w: 280, h: 58, label: '带伙伴出发！' });
    this.addButton({ id: 'nav:home', x: 145, y: 760, w: 100, h: 36, label: '返回', color: '#c9bfb2', small: true });
  }

  private renderBattle(): void {
    const ctx = this.ctx;
    const b = this.battle;
    if (!b || !this.save.pet) return;
    const city = CITIES[this.activeCityIndex];
    this.titleBar(`${city.name} · 节点 ${b.nodeIndex + 1}/${city.nodes.length}`);
    drawBar(ctx, 22, 70, this.width - 44, 22, b.player.spirit / b.player.maxSpirit, '#66bd8b', `战意 ${b.player.spirit}/${b.player.maxSpirit}`);
    drawBar(ctx, 22, 98, this.width - 44, 18, b.player.morale / 100, '#e8a849', `士气 ${b.player.morale}/100`);
    drawPet(ctx, this.save.pet, 105, 285, 0.95);
    ctx.fillStyle = 'rgba(42,34,28,0.8)';
    roundedRect(ctx, 56, 370, 98, 24, 8); ctx.fill();
    drawText(ctx, this.save.pet.name, 105, 382, 13, '#fff7e8', 'center', true);
    drawMonster(ctx, b.currentMonster, 285, 280, 0.78);
    drawBar(ctx, 195, 400, 175, 16, b.enemy.spirit / b.enemy.maxSpirit, '#e07a6e', `战意 ${b.enemy.spirit}/${b.enemy.maxSpirit}`);
    if (b.isSuperEffectiveNow()) drawText(ctx, '属性克制！', this.width / 2, 436, 14, '#ffd166', 'center', true);

    ctx.fillStyle = 'rgba(250,244,232,0.88)';
    roundedRect(ctx, 22, 454, this.width - 44, 84, 14); ctx.fill();
    const recent = b.log.slice(-3);
    recent.forEach((line, i) => drawText(ctx, line.slice(0, 28), 36, 474 + i * 24, 12, '#5a4636', 'left'));

    if (b.phase === 'boss_charge') {
      ctx.fillStyle = 'rgba(196,66,52,0.96)';
      roundedRect(ctx, 26, 556, this.width - 52, 106, 16); ctx.fill();
      drawText(ctx, `BOSS 蓄力大招！${b.chargeSecondsLeft.toFixed(1)}s`, this.width / 2, 584, 19, '#fff', 'center', true);
      drawText(ctx, `喊「${this.save.pet.interruptPhrase}」或点下方按钮打断`, this.width / 2, 620, 14, '#fff3e6', 'center');
      this.addButton({ id: 'battle:interrupt', x: 35, y: 674, w: 150, h: 52, label: '立即打断！', color: '#ffd166', textColor: '#5a4636' });
      if (!this.save.muteMode) {
        this.addButton({ id: 'voice_interrupt', x: 205, y: 674, w: 150, h: 52, label: this.listening ? '聆听中…' : '喊口令打断', color: '#b9a6e3', small: true });
      }
    } else {
      if (b.easterEgg) drawText(ctx, b.easterEgg, this.width / 2, 548, 13, '#ffd166', 'center', true);
      const skills = this.save.pet.skills;
      skills.forEach((s, i) => {
        const y = 562 + i * 52;
        this.addButton({ id: `skill:${s.poolId}`, x: 26, y, w: 215, h: 44, label: `${s.name} · 喊「${s.phrase}」`, color: '#f08c5a', small: true });
      });
      if (!this.save.muteMode) {
        this.addButton({ id: 'voice', x: 252, y: 562, w: 112, h: 148, label: this.listening ? '聆听中…' : '喊口令', color: '#9f8bd6', small: true });
      } else {
        drawText(ctx, '纯按钮模式', 308, 640, 13, '#d3e1ec', 'center');
      }
    }
    drawText(ctx, '语音不奖励大声，太小声会减分', this.width / 2, 788, 10, '#d3e1ec', 'center');
  }

  private renderReward(): void {
    const ctx = this.ctx;
    const b = this.battle;
    if (!b) return;
    this.header('三选一随机主题技能');
    ctx.fillStyle = 'rgba(32,44,56,0.72)';
    roundedRect(ctx, 16, 106, this.width - 32, 30, 8); ctx.fill();
    drawText(ctx, '美食 / 搞笑梗 / 抖音梗，每城随机刷新 · 可喊「第一个/第二个/第三个」',
      this.width / 2, 121, 11, '#d3e1ec', 'center');
    b.rewardOptions.forEach((opt, i) => {
      const y = 170 + i * 150;
      const meta = opt.category ? CATEGORY_META[opt.category] : null;
      ctx.fillStyle = 'rgba(250,244,232,0.94)';
      roundedRect(ctx, 30, y, this.width - 60, 128, 18); ctx.fill();
      if (meta) {
        ctx.fillStyle = meta.color;
        roundedRect(ctx, 30, y + 10, 7, 108, 4); ctx.fill();
        roundedRect(ctx, 48, y + 14, 76, 24, 8); ctx.fill();
        drawText(ctx, meta.label, 86, y + 26, 11, '#fffdf8', 'center', true);
      }
      drawText(ctx, `第${['一', '二', '三'][i]}个`, 138, y + 26, 13, '#a25f3c', 'left', true);
      drawText(ctx, opt.name, 48, y + 70, 20, '#4a3a2c', 'left', true);
      drawText(ctx, opt.description, 48, y + 104, 13, '#6b5a48', 'left');
      this.buttons.push({ id: `reward:${i}`, x: 30, y, w: this.width - 60, h: 128 });
    });
    if (!this.save.muteMode) {
      this.addButton({ id: 'voice_reward', x: 85, y: 636, w: 220, h: 50, label: this.listening ? '聆听中…' : '喊「第一个/第二个/第三个」', color: '#b9a6e3', small: true });
    }
    this.addButton({ id: 'nav:home', x: 145, y: 716, w: 100, h: 36, label: '返回', color: '#c9bfb2', small: true });
  }

  private renderFood(): void {
    const ctx = this.ctx;
    const city = CITIES[this.activeCityIndex];
    this.titleBar(`${city.name} · 美食补给`);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    roundedRect(ctx, 30, 120, this.width - 60, 340, 22); ctx.fill();
    drawFoodIcon(ctx, city.scenery, this.width / 2, 250, 2.5);
    drawText(ctx, city.food.name, this.width / 2, 330, 22, '#a25f3c', 'center', true);
    drawText(ctx, `吃下${city.food.name}，恢复 ${Math.round(city.food.healRatio * 100)}% 战意`, this.width / 2, 375, 15, '#6b5a48', 'center');
    drawText(ctx, '补给不触发广告', this.width / 2, 412, 12, '#8a7660', 'center');
    this.addButton({ id: 'food:eat', x: 55, y: 540, w: 280, h: 56, label: '开心吃掉！' });
  }

  private renderDefeated(): void {
    const ctx = this.ctx;
    const b = this.battle;
    this.titleBar('战意耗尽了…');
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    roundedRect(ctx, 30, 200, this.width - 60, 220, 20); ctx.fill();
    drawText(ctx, `在${CITIES[this.activeCityIndex].name}遇到强敌`, this.width / 2, 260, 17, '#4a3a2c', 'center', true);
    drawText(ctx, '可以看一次激励视频原地复活（半血、士气清零）', this.width / 2, 310, 14, '#6b5a48', 'center');
    drawText(ctx, '不看也完全可以下一局再来', this.width / 2, 350, 13, '#8a7660', 'center');
    if (b && !b.reviveUsed && this.save.adsEnabled) {
      this.addButton({ id: 'defeated:revive', x: 55, y: 470, w: 280, h: 56, label: '看激励视频复活（本局 1 次）', color: '#f3c677' });
    }
    this.addButton({ id: 'defeated:quit', x: 55, y: 560, w: 280, h: 52, label: '结束本局，返回线路', color: '#c9bfb2' });
  }

  private renderVictory(): void {
    const ctx = this.ctx;
    const city = CITIES[this.activeCityIndex];
    this.titleBar(`通关 ${city.name}！`);
    drawText(ctx, '城市图鉴已解锁，战报卡可以分享啦', this.width / 2, 88, 13, '#d3e1ec', 'center');
    if (this.reportCanvas) {
      const scale = 0.72;
      const rw = 390 * scale;
      const rh = 520 * scale;
      ctx.drawImage(this.reportCanvas, (this.width - rw) / 2, 112, rw, rh);
    }
    if (this.reportData?.easterEgg) {
      drawText(ctx, this.reportData.easterEgg, this.width / 2, 500, 13, '#c06c48', 'center');
    }
    this.addButton({ id: 'victory:share', x: 45, y: 560, w: 300, h: 52, label: '一键分享战报卡' });
    this.addButton({ id: 'victory:save', x: 45, y: 626, w: 300, h: 48, label: '保存图片', color: '#8fc7b2' });
    this.addButton({ id: 'victory:home', x: 45, y: 690, w: 300, h: 48, label: '返回线路，去下一城', color: '#f3c677' });
    drawText(ctx, `体力 ${this.save.stamina}/${this.save.maxStamina}`, this.width / 2, 770, 12, '#8a7660', 'center');
  }
}

export function createApp(platform: Platform): GameApp {
  return new GameApp(platform);
}
