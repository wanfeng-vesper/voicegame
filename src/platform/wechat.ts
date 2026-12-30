import type { Platform, CanvasLike, AdsAdapter, AudioAdapter, ShareAdapter, PhotoAdapter, PickedPhoto, AdPlacement, ShareOutcome, VoiceResult } from './types';

declare const wx: any;
declare function requirePlugin(name: string): any;

export const DESIGN_WIDTH = 390;
export const DESIGN_HEIGHT = 844;

const SAVE_KEY = 'save_v1';

/** 微信后台创建激励视频广告位后填入；为空时不请求广告也不发奖 */
export const AD_UNIT_IDS: Record<AdPlacement, string> = {
  revive: '',
  food: '',
};

function computePcmRms(buffer: ArrayBuffer): number {
  const data = new Int16Array(buffer);
  let sum = 0;
  for (let i = 0; i < data.length; i++) {
    const v = data[i] / 32768;
    sum += v * v;
  }
  return Math.sqrt(sum / Math.max(1, data.length));
}

function getSpeechToText(): ((opts: any) => void) | null {
  try {
    const plugin = requirePlugin('WechatSI');
    // 插件实际方法名需在微信开发者工具中实测确认（见 design.md Open Questions）
    return plugin?.speechToText || plugin?.voiceToText || plugin?.translateVoice || null;
  } catch {
    return null;
  }
}

function createWechatAudio(): AudioAdapter {
  const recorder = wx.getRecorderManager();
  let recognize: ((opts: any) => void) | null = null;

  return {
    supported(): boolean {
      return typeof recorder?.start === 'function' && !!getSpeechToText();
    },
    cancel(): void {
      try { recorder.stop(); } catch { /* ignore */ }
    },
    listenOnce(onResult: (result: VoiceResult | null) => void): void {
      recognize = getSpeechToText();
      if (!recognize) { onResult(null); return; }
      let finished = false;
      let peakRms = 0;
      let tempPath = '';
      const finish = (text: string) => {
        if (finished) return;
        finished = true;
        recorder.offStop(handlerStop);
        recorder.offFrameRecorded(handlerFrame);
        onResult({ text, rms: peakRms });
      };
      const handlerFrame = (res: any) => {
        if (res?.frameBuffer) peakRms = Math.max(peakRms, computePcmRms(res.frameBuffer));
      };
      const handlerStop = (res: any) => {
        tempPath = res?.tempFilePath || tempPath;
        if (peakRms < 0.025 || !tempPath || !recognize) {
          finish('');
          return;
        }
        try {
          recognize({
            filePath: tempPath,
            success: (r: any) => finish(String(r?.result || r?.text || '')),
            fail: () => finish(''),
          });
        } catch {
          finish('');
        }
      };
      recorder.onFrameRecorded(handlerFrame);
      recorder.onStop(handlerStop);
      try {
        recorder.start({ duration: 4000, sampleRate: 16000, numberOfChannels: 1 });
      } catch {
        finish('');
      }
    },
  };
}

function createWechatAds(): AdsAdapter {
  const instances: Partial<Record<AdPlacement, any>> = {};
  return {
    showRewarded(placement: AdPlacement): Promise<boolean> {
      const unitId = AD_UNIT_IDS[placement];
      if (!unitId || typeof wx.createRewardedVideoAd !== 'function') return Promise.resolve(false);
      if (!instances[placement]) instances[placement] = wx.createRewardedVideoAd({ adUnitId: unitId });
      const ad = instances[placement];
      return new Promise(resolve => {
        let settled = false;
        const done = (ok: boolean) => {
          if (settled) return;
          settled = true;
          ad.offClose(onClose);
          ad.offError(onError);
          resolve(ok);
        };
        const onClose = (res: any) => done(!!res?.isEnded);
        const onError = () => done(false);
        ad.onClose(onClose);
        ad.onError(onError);
        ad.load().then(() => ad.show()).catch(() => done(false));
      });
    },
  };
}

function createWechatShare(): ShareAdapter {
  return {
    share(canvas: CanvasLike): Promise<ShareOutcome> {
      return new Promise(resolve => {
        if (typeof wx.canvasToTempFilePath !== 'function' || typeof wx.shareAppMessage !== 'function') {
          resolve('unavailable');
          return;
        }
        wx.canvasToTempFilePath({
          canvas,
          success(res: any) {
            wx.shareAppMessage({ title: '带我家伙伴闯过城市传说！', imageUrl: res.tempFilePath });
            resolve('success');
          },
          fail: () => resolve('unavailable'),
        });
      });
    },
    saveImage(canvas: CanvasLike): Promise<boolean> {
      return new Promise(resolve => {
        wx.canvasToTempFilePath({
          canvas,
          success(res: any) {
            wx.saveImageToPhotosAlbum({
              filePath: res.tempFilePath,
              success: () => resolve(true),
              fail: () => resolve(false),
            });
          },
          fail: () => resolve(false),
        });
      });
    },
  };
}

function createWechatPhoto(): PhotoAdapter {
  return {
    choose(): Promise<PickedPhoto | null> {
      return new Promise(resolve => {
        wx.chooseImage({
          count: 1,
          sizeType: ['compressed'],
          sourceType: ['album', 'camera'],
          success(res: any) {
            const path = res.tempFilePaths?.[0];
            if (!path) { resolve(null); return; }
            wx.getImageInfo({
              src: path,
              success(info: any) {
                const img = wx.createImage();
                const sizeBytes = res.tempFiles?.[0]?.size ?? 0;
                img.onload = () => resolve({ source: img, width: info.width, height: info.height, name: path, sizeBytes });
                img.onerror = () => resolve(null);
                img.src = path;
              },
              fail: () => resolve(null),
            });
          },
          fail: () => resolve(null),
        });
      });
    },
  };
}

export function createWechatPlatform(): Platform {
  return {
    kind: 'wechat',
    createCanvas: () => wx.createCanvas() as CanvasLike,
    createOffscreenCanvas(width: number, height: number): CanvasLike {
      const c = wx.createCanvas() as CanvasLike;
      c.width = width;
      c.height = height;
      return c;
    },
    createImage: () => wx.createImage(),
    readRaw(_key: string): string | null {
      try { return wx.getStorageSync(SAVE_KEY) || null; } catch { return null; }
    },
    writeRaw(_key: string, value: string): void {
      try { wx.setStorageSync(SAVE_KEY, value); } catch { /* ignore */ }
    },
    getViewport: () => ({ width: DESIGN_WIDTH, height: DESIGN_HEIGHT }),
    getPixelRatio: () => Math.min(wx.getSystemInfoSync?.()?.pixelRatio || 1, 2),
    onResize: () => { /* 小游戏固定竖屏设计分辨率 */ },
    onTap(cb: (x: number, y: number) => void): void {
      wx.onTouchStart((res: any) => {
        const touch = res?.touches?.[0];
        if (touch) cb(touch.clientX, touch.clientY);
      });
    },
    audio: createWechatAudio(),
    ads: createWechatAds(),
    share: createWechatShare(),
    photo: createWechatPhoto(),
    promptInput(title: string, defaultValue = ''): Promise<string | null> {
      return new Promise(resolve => {
        if (typeof wx.showModal !== 'function') { resolve(null); return; }
        wx.showModal({
          title,
          editable: true,
          placeholderText: defaultValue || '请输入',
          content: defaultValue,
          success: (res: any) => resolve(res?.confirm ? String(res.content ?? '').trim() || null : null),
          fail: () => resolve(null),
        });
      });
    },
  };
}
