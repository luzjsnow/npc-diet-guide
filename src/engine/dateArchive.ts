import type {
  AppState,
  DailySymptomLog,
  SymptomKey,
  WeightTrendRecord,
} from '../types.ts';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

const SYMPTOM_SHORT: Record<SymptomKey, string> = {
  mucositis: '口腔疼',
  dysphagia: '吞咽难',
  xerostomia: '口干',
  dysgeusia: '味觉差',
  nausea: '恶心',
  anorexia: '没胃口',
  chewing_fatigue: '咀嚼累',
  diarrhea: '腹泻',
  constipation: '便秘',
};

function createZeroSymptoms(): Record<SymptomKey, 0 | 1 | 2 | 3> {
  return {
    mucositis: 0,
    dysphagia: 0,
    xerostomia: 0,
    dysgeusia: 0,
    nausea: 0,
    anorexia: 0,
    chewing_fatigue: 0,
    diarrhea: 0,
    constipation: 0,
  };
}

/** 按本地时区解析 YYYY-MM-DD，避免 UTC 偏移导致少一天或多一天 */
export function parseIsoDate(iso: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((iso || '').trim());
  if (!m) {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

export function formatIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getLocalTodayIso(): string {
  return formatIsoDate(new Date());
}

/** 计算两个本地日期之间的自然日差（to - from） */
export function diffCalendarDays(fromIso: string, toIso: string): number {
  const a = parseIsoDate(fromIso);
  const b = parseIsoDate(toIso);
  return Math.round((b.getTime() - a.getTime()) / MS_PER_DAY);
}

/** 根据“距最近一次化疗第几天”反推化疗基准日期（第 1 天即今天） */
export function deriveChemoDateFromDay(daysSinceChemo: number, todayIso: string): string {
  const day = Math.max(1, Math.floor(daysSinceChemo || 1));
  const d = parseIsoDate(todayIso);
  d.setDate(d.getDate() - (day - 1));
  return formatIsoDate(d);
}

/** 根据化疗基准日期计算今日是第几天（至少为 1） */
export function computeDaysSinceChemo(lastChemoDate: string, todayIso: string): number {
  return Math.max(1, diffCalendarDays(lastChemoDate, todayIso) + 1);
}

function summarizeTopSymptom(log: DailySymptomLog): { label: string; severity: 0 | 1 | 2 | 3 } {
  let bestKey: SymptomKey | null = null;
  let bestVal: 0 | 1 | 2 | 3 = 0;
  for (const [k, v] of Object.entries(log.symptoms) as [SymptomKey, 0 | 1 | 2 | 3][]) {
    if (v > bestVal) {
      bestVal = v;
      bestKey = k;
    }
  }
  if (!bestKey || bestVal === 0) return { label: '无', severity: 0 };
  return { label: SYMPTOM_SHORT[bestKey], severity: bestVal };
}

function hasBasicRedFlag(log: DailySymptomLog): boolean {
  return (
    (log.temperatureC !== null && log.temperatureC >= 38.0) ||
    log.chokingOnLiquids ||
    log.persistentVomiting24h ||
    log.cannotSwallowWater ||
    log.severeDiarrhea4Plus ||
    log.bloodInStool
  );
}

function upsertHistoryRecord(
  history: WeightTrendRecord[],
  date: string,
  weightKg: number,
  log: DailySymptomLog
): WeightTrendRecord[] {
  const top = summarizeTopSymptom(log);
  const idx = history.findIndex((item) => item.date === date);
  if (idx >= 0) {
    return history.map((item, i) =>
      i === idx
        ? {
            ...item,
            weightKg: weightKg > 0 ? weightKg : item.weightKg,
            intakePercent: log.intakePercent,
            topSymptom: top.label,
            topSeverity: top.severity,
            hadRedFlag: item.hadRedFlag || hasBasicRedFlag(log),
          }
        : item
    );
  }
  if (weightKg <= 0) return history;
  return [
    ...history,
    {
      date,
      weightKg,
      intakePercent: log.intakePercent,
      proteinLoggedG: 0,
      kcalLogged: 0,
      topSymptom: top.label,
      topSeverity: top.severity,
      hadRedFlag: hasBasicRedFlag(log),
    },
  ].sort((a, b) => a.date.localeCompare(b.date));
}

export interface RolloverResult {
  nextState: AppState;
  didRollover: boolean;
  prevDate: string;
  newDayNumber: number;
}

/**
 * 跨天自动归档与化疗天数递增引擎：
 * - 示例模式（activeDemoId 非空）不做任何推进，保持演示快照原样；
 * - 未建档空白态仅同步今日日期；
 * - 真实建档用户跨天打开时：归档昨日症状与记录 -> 依据 lastChemoDate 自动更新 daysSinceChemo -> 新建今日空白记录。
 */
export function rolloverAppStateIfNeeded(state: AppState, todayIso: string): RolloverResult {
  if (state.activeDemoId) {
    return {
      nextState: state,
      didRollover: false,
      prevDate: state.lastActiveDate || state.todayLog.date,
      newDayNumber: state.profile.daysSinceChemo,
    };
  }

  const prevDate = state.todayLog.date || state.lastActiveDate || todayIso;

  // 尚未完成真实建档：只保持日期为今天
  if (!state.hasCompletedOnboarding) {
    if (state.lastActiveDate === todayIso && state.todayLog.date === todayIso) {
      return {
        nextState: state,
        didRollover: false,
        prevDate,
        newDayNumber: state.profile.daysSinceChemo,
      };
    }
    return {
      nextState: {
        ...state,
        lastActiveDate: todayIso,
        todayLog: { ...state.todayLog, date: todayIso },
        profile: {
          ...state.profile,
          lastChemoDate: state.profile.lastChemoDate || todayIso,
        },
      },
      didRollover: false,
      prevDate,
      newDayNumber: state.profile.daysSinceChemo,
    };
  }

  // 兼容旧版缓存：若缺少 lastChemoDate，则用上次记录日期 + daysSinceChemo 反推
  const anchorDate =
    state.profile.lastChemoDate || deriveChemoDateFromDay(state.profile.daysSinceChemo, prevDate);
  const nextDays = computeDaysSinceChemo(anchorDate, todayIso);

  // 同一天重复进入：若天数与基准日期已对齐，则直接返回
  if (prevDate === todayIso && state.lastActiveDate === todayIso) {
    if (
      state.profile.lastChemoDate === anchorDate &&
      state.profile.daysSinceChemo === nextDays
    ) {
      return {
        nextState: state,
        didRollover: false,
        prevDate,
        newDayNumber: nextDays,
      };
    }
    return {
      nextState: {
        ...state,
        profile: {
          ...state.profile,
          lastChemoDate: anchorDate,
          daysSinceChemo: nextDays,
        },
      },
      didRollover: false,
      prevDate,
      newDayNumber: nextDays,
    };
  }

  // 若系统时间被回调到更早日期，不做破坏性归档，仅修正锚点
  if (diffCalendarDays(prevDate, todayIso) < 0) {
    return {
      nextState: state,
      didRollover: false,
      prevDate,
      newDayNumber: state.profile.daysSinceChemo,
    };
  }

  // 1. 归档上一日的完整日志与简表
  const archivedLogs: Record<string, DailySymptomLog> = {
    ...(state.dailyLogs || {}),
    [prevDate]: {
      ...state.todayLog,
      date: prevDate,
      symptoms: { ...state.todayLog.symptoms },
    },
  };
  const archivedHistory = upsertHistoryRecord(
    state.history,
    prevDate,
    state.todayLog.todayWeightKg ?? state.profile.currentWeightKg,
    state.todayLog
  );

  // 2. 生成今天全新的空白日志（若今天已有归档则恢复，避免覆盖）
  const existingToday = archivedLogs[todayIso];
  const freshTodayLog: DailySymptomLog = existingToday
    ? { ...existingToday, symptoms: { ...existingToday.symptoms } }
    : {
        date: todayIso,
        symptoms: createZeroSymptoms(),
        temperatureC: null,
        chokingOnLiquids: false,
        persistentVomiting24h: false,
        cannotSwallowWater: false,
        severeDiarrhea4Plus: false,
        bloodInStool: false,
        intakePercent: 80,
        todayWeightKg: null,
        waterMl: 0,
        note: '',
      };

  const nextHistory = upsertHistoryRecord(
    archivedHistory,
    todayIso,
    freshTodayLog.todayWeightKg ?? state.profile.currentWeightKg,
    freshTodayLog
  );

  return {
    nextState: {
      ...state,
      lastActiveDate: todayIso,
      profile: {
        ...state.profile,
        lastChemoDate: anchorDate,
        chemoCycleNumber: state.profile.chemoCycleNumber || 1,
        daysSinceChemo: nextDays,
        updatedAt: todayIso,
      },
      todayLog: freshTodayLog,
      dailyLogs: archivedLogs,
      dailyMealNames: state.dailyMealNames || {},
      history: nextHistory,
      slotOverrides: {},
      planSeed: 0,
    },
    didRollover: true,
    prevDate,
    newDayNumber: nextDays,
  };
}

/** 开启新一周期化疗：保留全部历史归档，周期号 +1，基准日期重置为今日（第 1 天） */
export function startNewChemoCycle(state: AppState, todayIso: string): AppState {
  const archivedLogs: Record<string, DailySymptomLog> = {
    ...(state.dailyLogs || {}),
    [state.todayLog.date]: {
      ...state.todayLog,
      symptoms: { ...state.todayLog.symptoms },
    },
  };
  const nextCycle = (state.profile.chemoCycleNumber || 1) + 1;
  return {
    ...state,
    lastActiveDate: todayIso,
    profile: {
      ...state.profile,
      chemoCycleNumber: nextCycle,
      lastChemoDate: todayIso,
      daysSinceChemo: 1,
      updatedAt: todayIso,
    },
    dailyLogs: archivedLogs,
    slotOverrides: {},
    planSeed: 0,
  };
}
