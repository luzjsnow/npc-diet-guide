import { isProfileComplete } from '../data/presets.ts';
import type { AppState } from '../types.ts';

const STORAGE_KEY = 'npc_diet_app_state_v1';

export function loadAppState(): AppState | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (parsed && parsed.version === 1 && parsed.profile && parsed.todayLog) {
      // 兼容旧版本本地缓存：缺失 hasCompletedOnboarding 时按是否非示例且必填项完整推断
      const inferredOnboarded =
        typeof parsed.hasCompletedOnboarding === 'boolean'
          ? parsed.hasCompletedOnboarding
          : parsed.activeDemoId === null && isProfileComplete(parsed.profile);
      return {
        ...parsed,
        hasCompletedOnboarding: inferredOnboarded,
        history: Array.isArray(parsed.history) ? parsed.history : [],
        mealChecks: parsed.mealChecks || {},
        slotOverrides: parsed.slotOverrides || {},
        groceryChecked: parsed.groceryChecked || {},
        checkedQuestions: parsed.checkedQuestions || { q_ons: true, q_meds: true },
      } as AppState;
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
