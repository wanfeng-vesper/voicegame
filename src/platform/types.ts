export interface CanvasLike {
  width: number;
  height: number;
  getContext(type: '2d'): any;
  toDataURL?: (type?: string) => string;
}

export interface VoiceResult {
  /** 识别出的文本；识别失败为空串 */
  text: string;
  /** 归一化音量均方根，范围 0..1 */
  rms: number;
}

export interface AudioAdapter {
  supported(): boolean;
  listenOnce(onResult: (result: VoiceResult | null) => void): void;
  cancel(): void;
}

export type AdPlacement = 'revive' | 'food';

export interface AdsAdapter {
  showRewarded(placement: AdPlacement): Promise<boolean>;
}

export type ShareOutcome = 'success' | 'cancel' | 'unavailable';

export interface ShareAdapter {
  share(canvas: CanvasLike): Promise<ShareOutcome>;
  saveImage(canvas: CanvasLike): Promise<boolean>;
}

export interface PickedPhoto {
  source: unknown;
  width: number;
  height: number;
  name: string;
  sizeBytes: number;
  mime?: string;
}

export interface PhotoAdapter {
  choose(): Promise<PickedPhoto | null>;
}

export interface Platform {
  readonly kind: 'web' | 'wechat';
  createCanvas(): CanvasLike;
  createOffscreenCanvas(width: number, height: number): CanvasLike;
  createImage(): any;
  readRaw(key: string): string | null;
  writeRaw(key: string, value: string): void;
  getViewport(): { width: number; height: number };
  getPixelRatio(): number;
  onResize(cb: () => void): void;
  onTap(cb: (x: number, y: number) => void): void;
  audio: AudioAdapter;
  ads: AdsAdapter;
  share: ShareAdapter;
  photo: PhotoAdapter;
  promptInput(title: string, defaultValue?: string): Promise<string | null>;
}
