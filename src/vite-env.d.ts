/// <reference types="vite/client" />
import type { GupApi } from '../electron/preload';

declare global {
  interface Window {
    gup: GupApi;
  }
}
