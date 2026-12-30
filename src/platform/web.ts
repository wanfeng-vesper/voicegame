import type { Platform, CanvasLike, AdsAdapter, AudioAdapter, ShareAdapter, PhotoAdapter, PickedPhoto, AdPlacement, ShareOutcome, VoiceResult } from './types';

export const DESIGN_WIDTH = 390;
export const DESIGN_HEIGHT = 844;

const STORAGE_KEY = 'voice_pet_game';

function fitCanvas(canvas: HTMLCanvasElement): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const scale = Math.min(window.innerWidth / DESIGN_WIDTH, window.innerHeight / DESIGN_HEIGHT);
  canvas.width = DESIGN_WIDTH * dpr;
  canvas.height = DESIGN_HEIGHT * dpr;
  canvas.style.width = `${Math.floor(DESIGN_WIDTH * scale)}px`;
  canvas.style.height = `${Math.floor(DESIGN_HEIGHT * scale)}px`;
}

function createWebCanvas(): CanvasLike {
  let canvas = document.getElementById('game') as HTMLCanvasElement | null;
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.id = 'game';
    document.body.appendChild(canvas);
  }
  fitCanvas(canvas);
  return canvas;
}

function computeRms(buffer: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < buffer.length; i++) sum += buffer[i] * buffer[i];
  return Math.sqrt(sum / Math.max(1, buffer.length));
}

function createWebAudio(): AudioAdapter {
  const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  let activeCleanup: (() => void) | null = null;

  return {
    supported(): boolean {
      return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
    },
    cancel(): void {
      activeCleanup?.();
      activeCleanup = null;
    },
    listenOnce(onResult: (result: VoiceResult | null) => void): void {
      if (!this.supported()) {
        onResult(null);
        return;
      }
      let stream: MediaStream | null = null;
      let audioCtx: AudioContext | null = null;
      let recognition: any = null;
      let done = false;
      const cleanup = () => {
        if (done) return;
        done = true;
        try { recognition?.stop(); } catch { /* ignore */ }
        try { stream?.getTracks().forEach(t => t.stop()); } catch { /* ignore */ }
        try { audioCtx?.close(); } catch { /* ignore */ }
        if (activeCleanup === cleanup) activeCleanup = null;
      };
      activeCleanup = cleanup;

      navigator.mediaDevices.getUserMedia({ audio: true })
        .then(async (media) => {
          if (done) { media.getTracks().forEach(t => t.stop()); return; }
          stream = media;
          audioCtx = new AudioContext();
          const analyser = audioCtx.createAnalyser();
          analyser.fftSize = 1024;
          audioCtx.createMediaStreamSource(media).connect(analyser);
          const samples = new Float32Array(analyser.fftSize);
          let peak = 0;
          // 300ms 本地采样，仅计算 RMS，不存储或上传音频
          for (let i = 0; i < 6; i++) {
            await new Promise(r => setTimeout(r, 50));
            if (done) return;
            analyser.getFloatTimeDomainData(samples);
            peak = Math.max(peak, computeRms(samples));
          }
          if (peak < 0.025) {
            cleanup();
            onResult({ text: '', rms: peak });
            return;
          }
          const finish = (text: string) => {
            cleanup();
            onResult({ text, rms: peak });
          };
          if (!SpeechRec) {
            finish('');
            return;
          }
          recognition = new SpeechRec();
          recognition.lang = 'zh-CN';
          recognition.interimResults = false;
          recognition.maxAlternatives = 1;
          recognition.onresult = (ev: any) => {
            finish(String(ev.results?.[0]?.[0]?.transcript ?? ''));
          };
          recognition.onerror = () => finish('');
          recognition.onend = () => finish('');
          try { recognition.start(); } catch { finish(''); }
        })
        .catch(() => {
          cleanup();
          onResult(null);
        });
    },
  };
}

function createWebAds(): AdsAdapter {
  return {
    showRewarded(_placement: AdPlacement): Promise<boolean> {
      // 浏览器调试用模拟激励视频；小游戏上线走 wx.createRewardedVideoAd
      console.info('[web mock ad] 播放激励视频:', _placement);
      return new Promise(resolve => setTimeout(() => resolve(true), 600));
    },
  };
}

function createWebShare(): ShareAdapter {
  return {
    async share(canvas: CanvasLike): Promise<ShareOutcome> {
      const nav = navigator as any;
      if (!nav.share) return 'unavailable';
      try {
        const blob: Blob | null = await new Promise(res => (canvas as HTMLCanvasElement).toBlob?.(res, 'image/png') ?? res(null));
        if (blob && nav.canShare?.({ files: [new File([blob], 'report.png', { type: 'image/png' })] })) {
          const file = new File([blob], 'report.png', { type: 'image/png' });
          await nav.share({ files: [file], title: '小智的宠物城市传说' });
          return 'success';
        }
        await nav.share({ title: '小智的宠物城市传说', text: '带我家宠物闯过城市传说！' });
        return 'success';
      } catch (err: any) {
        if (err?.name === 'AbortError') return 'cancel';
        return 'unavailable';
      }
    },
    async saveImage(canvas: CanvasLike): Promise<boolean> {
      try {
        const url = (canvas as HTMLCanvasElement).toDataURL('image/png');
        const a = document.createElement('a');
        a.href = url;
        a.download = 'pet-city-report.png';
        a.click();
        return true;
      } catch {
        return false;
      }
    },
  };
}

function createWebPhoto(): PhotoAdapter {
  return {
    choose(): Promise<PickedPhoto | null> {
      return new Promise(resolve => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/png,image/jpeg,image/webp';
        input.onchange = () => {
          const file = input.files?.[0];
          if (!file) { resolve(null); return; }
          const url = URL.createObjectURL(file);
          const img = new Image();
          img.onload = () => {
            URL.revokeObjectURL(url);
            resolve({ source: img, width: img.naturalWidth, height: img.naturalHeight, name: file.name, sizeBytes: file.size, mime: file.type });
          };
          img.onerror = () => {
            URL.revokeObjectURL(url);
            resolve(null);
          };
          img.src = url;
        };
        input.click();
      });
    },
  };
}

export function createWebPlatform(): Platform {
  return {
    kind: 'web',
    createCanvas: createWebCanvas,
    createOffscreenCanvas(width: number, height: number): CanvasLike {
      const c = document.createElement('canvas');
      c.width = width;
      c.height = height;
      return c;
    },
    createImage: () => new Image(),
    readRaw(key: string): string | null {
      try { return localStorage.getItem(`${STORAGE_KEY}:${key}`); } catch { return null; }
    },
    writeRaw(key: string, value: string): void {
      try { localStorage.setItem(`${STORAGE_KEY}:${key}`, value); } catch { /* ignore */ }
    },
    getViewport: () => ({ width: DESIGN_WIDTH, height: DESIGN_HEIGHT }),
    getPixelRatio: () => Math.min(window.devicePixelRatio || 1, 2),
    onResize(cb: () => void): void {
      window.addEventListener('resize', () => {
        const canvas = document.getElementById('game') as HTMLCanvasElement | null;
        if (canvas) fitCanvas(canvas);
        cb();
      });
    },
    onTap(cb: (x: number, y: number) => void): void {
      const canvas = createWebCanvas() as HTMLCanvasElement;
      canvas.addEventListener('pointerdown', (ev) => {
        const rect = canvas.getBoundingClientRect();
        const x = (ev.clientX - rect.left) / rect.width * DESIGN_WIDTH;
        const y = (ev.clientY - rect.top) / rect.height * DESIGN_HEIGHT;
        cb(x, y);
      });
    },
    audio: createWebAudio(),
    ads: createWebAds(),
    share: createWebShare(),
    photo: createWebPhoto(),
    promptInput(title: string, defaultValue = ''): Promise<string | null> {
      return Promise.resolve(window.prompt(title, defaultValue));
    },
  };
}
