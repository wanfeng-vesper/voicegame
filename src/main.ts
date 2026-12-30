import type { Platform } from './platform/types';
import { createWebPlatform } from './platform/web';
import { createWechatPlatform } from './platform/wechat';
import { createApp } from './render/app';

declare const __WECHAT__: boolean | undefined;

export function bootstrap(platform: Platform): void {
  createApp(platform).start();
}

const platform: Platform = typeof __WECHAT__ !== 'undefined' && __WECHAT__
  ? createWechatPlatform()
  : createWebPlatform();
bootstrap(platform);
