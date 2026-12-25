import { isProfileComplete } from '../data/presets.ts';
import {
  deriveChemoDateFromDay,
  getLocalTodayIso,
} from '../engine/dateArchive.ts';
import type { AppState } from '../types.ts';

const STORAGE_KEY = 'npc_diet_app_state_v1';

export function normalizeAppState(parsed: Partial<AppState>): AppState | null {
  if (!parsed || parsed.version !== 1 || !parsed.profile || !parsed.todayLog) {
    return null;
  }
  const today = getLocalTodayIso();
  const inferredOnboarded =
    typeof parsed.hasCompletedOnboarding === 'boolean'
      ? parsed.hasCompletedOnboarding
      : parsed.activeDemoId === null && isProfileComplete(parsed.profile);

  const logDate = parsed.todayLog.date || today;
  const lastChemoDate =
    parsed.profile.lastChemoDate ||
    deriveChemoDateFromDay(parsed.profile.daysSinceChemo || 1, logDate);

  return {
    ...parsed,
    version: 1,
    hasCompletedOnboarding: inferredOnboarded,
    activeDemoId: parsed.activeDemoId ?? null,
    profile: {
      ...parsed.profile,
      chemoCycleNumber: parsed.profile.chemoCycleNumber || 1,
      lastChemoDate,
    },
    todayLog: {
      ...parsed.todayLog,
      date: logDate,
    },
    dailyLogs: parsed.dailyLogs || {},
    dailyMealNames: parsed.dailyMealNames || {},
    lastActiveDate: parsed.lastActiveDate || logDate,
    history: Array.isArray(parsed.history) ? parsed.history : [],
    mealChecks: parsed.mealChecks || {},
    slotOverrides: parsed.slotOverrides || {},
    groceryChecked: parsed.groceryChecked || {},
    checkedQuestions: parsed.checkedQuestions || { q_ons: true, q_meds: true },
    fontScale: parsed.fontScale === 'large' ? 'large' : 'normal',
    planSeed: typeof parsed.planSeed === 'number' ? parsed.planSeed : 0,
    aiConfig: parsed.aiConfig || { enabled: false, endpoint: '', model: '' },
  } as AppState;
}

export function loadAppState(): AppState | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    return normalizeAppState(parsed);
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

/** 导出本地全部归档数据为 JSON 文件，便于换手机或防清缓存丢失 */
export function exportBackupJson(state: AppState): void {
  const payload = JSON.stringify(state, null, 2);
  const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `biyan-shikang-backup-${getLocalTodayIso()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/** 校验并解析导入的 JSON 备份文件 */
export function parseBackupJson(rawText: string): AppState | null {
  try {
    const parsed = JSON.parse(rawText) as Partial<AppState>;
    return normalizeAppState(parsed);
  } catch {
    return null;
  }
}
