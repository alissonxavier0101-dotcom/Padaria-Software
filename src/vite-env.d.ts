/// <reference types="vite/client" />

declare const __APP_VERSION__: string;
declare const __APP_BUILD_TIME__: string;

interface Window {
  __APP_VERSION__?: string;
  __APP_BUILD_TIME__?: string;
}
