import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const capWindow = window as unknown as {
  Capacitor?: { isNativePlatform?: () => boolean };
};
const isNativeApp = Boolean(capWindow.Capacitor?.isNativePlatform?.());

// 仅在浏览器/PWA 环境注册 Service Worker，避免 Capacitor APK 内嵌资源升级被旧缓存拦截
if (!isNativeApp && import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // 忽略不支持或隐私模式下的 SW 注册异常，不影响页面正常使用
    });
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
