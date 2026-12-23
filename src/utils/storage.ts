import type { AppState } from '../types.ts';

const STORAGE_KEY = 'npc_diet_app_state_v1';

export function loadAppState(): AppState | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (parsed && parsed.version === 1 && parsed.profile && parsed.todayLog) {
      return parsed as AppState;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveAppState(state: AppState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // 浏览器隐私模式或空间不足时静默降级，不阻塞使用
  }
}

export function clearAppState(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // 忽略
  }
}
