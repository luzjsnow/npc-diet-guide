import {
  deriveChemoDateFromDay,
  formatIsoDate,
  getLocalTodayIso,
} from '../engine/dateArchive.ts';
import type {
  AppState,
  DailySymptomLog,
  FontScaleMode,
  PatientProfile,
  SymptomKey,
  WeightTrendRecord,
} from '../types.ts';

export function formatDateOffset(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return formatIsoDate(d);
}

export function getTodayDateString(): string {
  return getLocalTodayIso();
}

export function createEmptySymptoms(): Record<SymptomKey, 0 | 1 | 2 | 3> {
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

/** 校验建档必填项是否齐全合法 */
export function isProfileComplete(profile: PatientProfile): boolean {
  return (
    profile.heightCm >= 120 &&
    profile.heightCm <= 220 &&
    profile.currentWeightKg >= 25 &&
    profile.currentWeightKg <= 180 &&
    profile.daysSinceChemo >= 1 &&
    profile.daysSinceChemo <= 90
  );
}

export function createBlankProfile(): PatientProfile {
  const today = getTodayDateString();
  return {
    name: '',
    age: 0,
    sex: 'male',
    heightCm: 0,
    currentWeightKg: 0,
    baselineWeightKg: 0,
    activityLevel: 'light',
    regimenType: 'concurrent_ccrt',
    chemoCycleNumber: 1,
    lastChemoDate: today,
    daysSinceChemo: 1,
    concurrentRadiotherapy: false,
    radiotherapyWeek: 0,
    textureLevel: 'soft',
    comorbidities: [],
    allergies: [],
    dislikesText: '',
    usingOnsOrTube: 'none',
    clinicianConfirmedTargets: false,
    updatedAt: today,
  };
}

export function createBlankLog(dateOverride?: string): DailySymptomLog {
  return {
    date: dateOverride || getTodayDateString(),
    symptoms: createEmptySymptoms(),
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
}

export function createBlankAppState(fontScale: FontScaleMode = 'normal'): AppState {
  const today = getTodayDateString();
  return {
    version: 1,
    hasCompletedOnboarding: false,
    activeDemoId: null,
    profile: createBlankProfile(),
    todayLog: createBlankLog(today),
    dailyLogs: {},
    dailyMealNames: {},
    lastActiveDate: today,
    history: [],
    mealChecks: {},
    slotOverrides: {},
    groceryChecked: {},
    checkedQuestions: {
      q_ons: true,
      q_meds: true,
    },
    fontScale,
    planSeed: 0,
    aiConfig: {
      enabled: false,
      endpoint: '',
      model: '',
    },
  };
}

export interface DemoScenario {
  id: string;
  label: string;
  shortDesc: string;
  profile: PatientProfile;
  todayLog: DailySymptomLog;
  history: WeightTrendRecord[];
}

const TODAY_ISO = getTodayDateString();

export const DEMO_SCENARIOS: DemoScenario[] = [
  {
    id: 'demo_neutropenia',
    label: '示例 A：第 10 天 · 骨髓抑制食安期',
    shortDesc: '同步放化疗第 3 周，轻度口干与味觉异常，重点严控食源性感染',
    profile: {
      name: '林先生（示例）',
      age: 54,
      sex: 'male',
      heightCm: 170,
      currentWeightKg: 60.5,
      baselineWeightKg: 62.0,
      activityLevel: 'light',
      regimenType: 'concurrent_ccrt',
      chemoCycleNumber: 1,
      lastChemoDate: deriveChemoDateFromDay(10, TODAY_ISO),
      daysSinceChemo: 10,
      concurrentRadiotherapy: true,
      radiotherapyWeek: 3,
      textureLevel: 'soft',
      comorbidities: [],
      allergies: [],
      dislikesText: '香菜、韭菜',
      usingOnsOrTube: 'none',
      clinicianConfirmedTargets: false,
      updatedAt: TODAY_ISO,
    },
    todayLog: {
      date: TODAY_ISO,
      symptoms: {
        ...createEmptySymptoms(),
        mucositis: 1,
        xerostomia: 2,
        dysgeusia: 2,
        anorexia: 1,
      },
      temperatureC: 36.7,
      chokingOnLiquids: false,
      persistentVomiting24h: false,
      cannotSwallowWater: false,
      severeDiarrhea4Plus: false,
      bloodInStool: false,
      intakePercent: 72,
      todayWeightKg: 60.5,
      waterMl: 1350,
      note: '早上口干发苦，喝温凉蛋羹比热汤舒服。',
    },
    history: [
      { date: formatDateOffset(-6), weightKg: 61.8, intakePercent: 85, proteinLoggedG: 72, kcalLogged: 1520, topSymptom: '口干', topSeverity: 1, hadRedFlag: false },
      { date: formatDateOffset(-5), weightKg: 61.6, intakePercent: 80, proteinLoggedG: 68, kcalLogged: 1460, topSymptom: '口干', topSeverity: 1, hadRedFlag: false },
      { date: formatDateOffset(-4), weightKg: 61.3, intakePercent: 74, proteinLoggedG: 62, kcalLogged: 1340, topSymptom: '味觉差', topSeverity: 2, hadRedFlag: false },
      { date: formatDateOffset(-3), weightKg: 61.1, intakePercent: 68, proteinLoggedG: 58, kcalLogged: 1250, topSymptom: '味觉差', topSeverity: 2, hadRedFlag: false },
      { date: formatDateOffset(-2), weightKg: 60.9, intakePercent: 64, proteinLoggedG: 55, kcalLogged: 1180, topSymptom: '口腔疼', topSeverity: 1, hadRedFlag: false },
      { date: formatDateOffset(-1), weightKg: 60.7, intakePercent: 70, proteinLoggedG: 61, kcalLogged: 1290, topSymptom: '口干', topSeverity: 2, hadRedFlag: false },
      { date: TODAY_ISO, weightKg: 60.5, intakePercent: 72, proteinLoggedG: 0, kcalLogged: 0, topSymptom: '口干', topSeverity: 2, hadRedFlag: false },
    ],
  },
  {
    id: 'demo_cisplatin_nausea',
    label: '示例 B：顺铂第 2 天 · 急性恶心期',
    shortDesc: '刚结束顺铂联合化疗第 2 天，中度恶心呕吐，少食多餐清淡低温',
    profile: {
      name: '陈女士（示例）',
      age: 46,
      sex: 'female',
      heightCm: 160,
      currentWeightKg: 52.0,
      baselineWeightKg: 53.0,
      activityLevel: 'bedrest',
      regimenType: 'cisplatin_combo',
      chemoCycleNumber: 1,
      lastChemoDate: deriveChemoDateFromDay(2, TODAY_ISO),
      daysSinceChemo: 2,
      concurrentRadiotherapy: false,
      radiotherapyWeek: 0,
      textureLevel: 'normal',
      comorbidities: [],
      allergies: [],
      dislikesText: '重油鱼腥',
      usingOnsOrTube: 'none',
      clinicianConfirmedTargets: false,
      updatedAt: TODAY_ISO,
    },
    todayLog: {
      date: TODAY_ISO,
      symptoms: {
        ...createEmptySymptoms(),
        nausea: 2,
        anorexia: 2,
        dysgeusia: 1,
      },
      temperatureC: 36.8,
      chokingOnLiquids: false,
      persistentVomiting24h: false,
      cannotSwallowWater: false,
      severeDiarrhea4Plus: false,
      bloodInStool: false,
      intakePercent: 55,
      todayWeightKg: 52.0,
      waterMl: 1100,
      note: '闻到炒菜油烟想干呕，干苏打饼和姜水压一压好些。',
    },
    history: [
      { date: formatDateOffset(-6), weightKg: 53.0, intakePercent: 95, proteinLoggedG: 68, kcalLogged: 1450, topSymptom: '无', topSeverity: 0, hadRedFlag: false },
      { date: formatDateOffset(-5), weightKg: 52.9, intakePercent: 90, proteinLoggedG: 64, kcalLogged: 1400, topSymptom: '无', topSeverity: 0, hadRedFlag: false },
      { date: formatDateOffset(-4), weightKg: 52.8, intakePercent: 92, proteinLoggedG: 66, kcalLogged: 1420, topSymptom: '无', topSeverity: 0, hadRedFlag: false },
      { date: formatDateOffset(-3), weightKg: 52.7, intakePercent: 88, proteinLoggedG: 60, kcalLogged: 1320, topSymptom: '没胃口', topSeverity: 1, hadRedFlag: false },
      { date: formatDateOffset(-2), weightKg: 52.5, intakePercent: 60, proteinLoggedG: 40, kcalLogged: 920, topSymptom: '恶心', topSeverity: 2, hadRedFlag: false },
      { date: formatDateOffset(-1), weightKg: 52.2, intakePercent: 52, proteinLoggedG: 36, kcalLogged: 820, topSymptom: '恶心', topSeverity: 2, hadRedFlag: false },
      { date: TODAY_ISO, weightKg: 52.0, intakePercent: 55, proteinLoggedG: 0, kcalLogged: 0, topSymptom: '恶心', topSeverity: 2, hadRedFlag: false },
    ],
  },
  {
    id: 'demo_mucositis_severe',
    label: '示例 C：同步放化疗 · 3 级口腔黏膜炎',
    shortDesc: '仅能吞咽温凉细糊状匀浆，近一周体重下降偏快，需评估 ONS',
    profile: {
      name: '黄先生（示例）',
      age: 58,
      sex: 'male',
      heightCm: 168,
      currentWeightKg: 56.0,
      baselineWeightKg: 58.2,
      activityLevel: 'light',
      regimenType: 'concurrent_ccrt',
      chemoCycleNumber: 2,
      lastChemoDate: deriveChemoDateFromDay(12, TODAY_ISO),
      daysSinceChemo: 12,
      concurrentRadiotherapy: true,
      radiotherapyWeek: 5,
      textureLevel: 'pureed',
      comorbidities: [],
      allergies: ['seafood'],
      dislikesText: '',
      usingOnsOrTube: 'ons',
      clinicianConfirmedTargets: false,
      updatedAt: TODAY_ISO,
    },
    todayLog: {
      date: TODAY_ISO,
      symptoms: {
        ...createEmptySymptoms(),
        mucositis: 3,
        dysphagia: 2,
        xerostomia: 3,
        anorexia: 2,
        chewing_fatigue: 2,
      },
      temperatureC: 36.9,
      chokingOnLiquids: false,
      persistentVomiting24h: false,
      cannotSwallowWater: false,
      severeDiarrhea4Plus: false,
      bloodInStool: false,
      intakePercent: 48,
      todayWeightKg: 56.0,
      waterMl: 1000,
      note: '吃温热米饭明显疼，只能小勺咽温凉匀浆。',
    },
    history: [
      { date: formatDateOffset(-6), weightKg: 57.6, intakePercent: 58, proteinLoggedG: 48, kcalLogged: 1020, topSymptom: '口腔疼', topSeverity: 2, hadRedFlag: false },
      { date: formatDateOffset(-5), weightKg: 57.3, intakePercent: 55, proteinLoggedG: 46, kcalLogged: 980, topSymptom: '口腔疼', topSeverity: 2, hadRedFlag: false },
      { date: formatDateOffset(-4), weightKg: 57.0, intakePercent: 52, proteinLoggedG: 42, kcalLogged: 900, topSymptom: '口腔疼', topSeverity: 3, hadRedFlag: false },
      { date: formatDateOffset(-3), weightKg: 56.8, intakePercent: 50, proteinLoggedG: 40, kcalLogged: 860, topSymptom: '口腔疼', topSeverity: 3, hadRedFlag: false },
      { date: formatDateOffset(-2), weightKg: 56.5, intakePercent: 46, proteinLoggedG: 38, kcalLogged: 810, topSymptom: '口腔疼', topSeverity: 3, hadRedFlag: false },
      { date: formatDateOffset(-1), weightKg: 56.2, intakePercent: 45, proteinLoggedG: 36, kcalLogged: 790, topSymptom: '口腔疼', topSeverity: 3, hadRedFlag: false },
      { date: TODAY_ISO, weightKg: 56.0, intakePercent: 48, proteinLoggedG: 0, kcalLogged: 0, topSymptom: '口腔疼', topSeverity: 3, hadRedFlag: true },
    ],
  },
  {
    id: 'demo_dm_ckd',
    label: '示例 D：合并糖尿病 + 慢性肾病',
    shortDesc: '触发保守目标开关，禁止激进高蛋白与高糖果昔默认推荐',
    profile: {
      name: '周女士（示例）',
      age: 63,
      sex: 'female',
      heightCm: 158,
      currentWeightKg: 58.0,
      baselineWeightKg: 58.5,
      activityLevel: 'light',
      regimenType: 'induction_tp_gp',
      chemoCycleNumber: 1,
      lastChemoDate: deriveChemoDateFromDay(16, TODAY_ISO),
      daysSinceChemo: 16,
      concurrentRadiotherapy: false,
      radiotherapyWeek: 0,
      textureLevel: 'soft',
      comorbidities: ['diabetes', 'ckd', 'hypertension'],
      allergies: [],
      dislikesText: '',
      usingOnsOrTube: 'none',
      clinicianConfirmedTargets: false,
      updatedAt: TODAY_ISO,
    },
    todayLog: {
      date: TODAY_ISO,
      symptoms: {
        ...createEmptySymptoms(),
        xerostomia: 1,
        constipation: 1,
      },
      temperatureC: 36.6,
      chokingOnLiquids: false,
      persistentVomiting24h: false,
      cannotSwallowWater: false,
      severeDiarrhea4Plus: false,
      bloodInStool: false,
      intakePercent: 85,
      todayWeightKg: 58.0,
      waterMl: 1400,
      note: '平时控糖控盐，等待营养科复查肾功能。',
    },
    history: [
      { date: formatDateOffset(-6), weightKg: 58.4, intakePercent: 88, proteinLoggedG: 50, kcalLogged: 1380, topSymptom: '口干', topSeverity: 1, hadRedFlag: false },
      { date: formatDateOffset(-5), weightKg: 58.3, intakePercent: 84, proteinLoggedG: 48, kcalLogged: 1320, topSymptom: '口干', topSeverity: 1, hadRedFlag: false },
      { date: formatDateOffset(-4), weightKg: 58.2, intakePercent: 82, proteinLoggedG: 46, kcalLogged: 1290, topSymptom: '便秘', topSeverity: 1, hadRedFlag: false },
      { date: formatDateOffset(-3), weightKg: 58.2, intakePercent: 85, proteinLoggedG: 49, kcalLogged: 1360, topSymptom: '便秘', topSeverity: 1, hadRedFlag: false },
      { date: formatDateOffset(-2), weightKg: 58.1, intakePercent: 86, proteinLoggedG: 50, kcalLogged: 1390, topSymptom: '口干', topSeverity: 1, hadRedFlag: false },
      { date: formatDateOffset(-1), weightKg: 58.0, intakePercent: 84, proteinLoggedG: 47, kcalLogged: 1340, topSymptom: '口干', topSeverity: 1, hadRedFlag: false },
      { date: TODAY_ISO, weightKg: 58.0, intakePercent: 85, proteinLoggedG: 0, kcalLogged: 0, topSymptom: '口干', topSeverity: 1, hadRedFlag: false },
    ],
  },
];

/** 默认首访状态：空白建档优先 */
export function createDefaultAppState(): AppState {
  return createBlankAppState('normal');
}
