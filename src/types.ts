export type TextureLevel = 'normal' | 'soft' | 'semi_liquid' | 'pureed';

export type MealSlot =
  | 'breakfast'
  | 'morning_snack'
  | 'lunch'
  | 'afternoon_snack'
  | 'dinner'
  | 'bedtime_snack';

export type ServingTemp = 'cool_warm' | 'room' | 'warm';

export type ActivityLevel = 'bedrest' | 'light' | 'active';

export type RegimenType =
  | 'cisplatin_combo'
  | 'induction_tp_gp'
  | 'concurrent_ccrt'
  | 'adjuvant_chemo'
  | 'other';

export type Comorbidity =
  | 'diabetes'
  | 'ckd'
  | 'gout'
  | 'liver_disease'
  | 'hypertension';

export type AllergyKey =
  | 'egg'
  | 'dairy'
  | 'seafood'
  | 'soy'
  | 'peanut'
  | 'gluten'
  | 'poultry';

export type SymptomKey =
  | 'nausea'
  | 'mucositis'
  | 'xerostomia'
  | 'dysgeusia'
  | 'dysphagia'
  | 'anorexia'
  | 'diarrhea'
  | 'constipation'
  | 'chewing_fatigue';

export type SymptomSeverity = 0 | 1 | 2 | 3;

export type ChemoPhaseId =
  | 'acute_nausea'
  | 'recovery_bridge'
  | 'neutropenia_watch'
  | 'consolidation';

export type FoodSafetyTag =
  | 'safe_neutropenia'
  | 'avoid_neutropenia'
  | 'contains_egg'
  | 'contains_dairy'
  | 'contains_seafood'
  | 'contains_soy'
  | 'contains_peanut'
  | 'contains_gluten'
  | 'contains_poultry'
  | 'high_sugar'
  | 'high_purine'
  | 'high_sodium'
  | 'high_fat'
  | 'acidic'
  | 'coarse';

export type IngredientCategory =
  | '蛋奶豆类'
  | '肉鱼禽类'
  | '主食谷薯'
  | '蔬果类'
  | '调味与工具';

export interface RecipeIngredient {
  name: string;
  amount: string;
  category: IngredientCategory;
}

export interface RecipeItem {
  id: string;
  name: string;
  /** 适配的餐次 */
  slots: MealSlot[];
  /** 原形态所需的最低咀嚼吞咽等级 */
  nativeTexture: TextureLevel;
  /** 经家庭加工后可适配到的全部质地等级 */
  adaptableTextures: TextureLevel[];
  /** 估算每份热量（kcal，家用参考值） */
  kcal: number;
  /** 估算每份蛋白质（g，家用参考值） */
  proteinG: number;
  carbG: number;
  fatG: number;
  servingTemp: ServingTemp;
  suitableSymptoms: SymptomKey[];
  avoidSymptoms: SymptomKey[];
  safetyTags: FoodSafetyTag[];
  omega3Rich?: boolean;
  /** 涉及汤羹时澄清“仅喝汤不补蛋白” */
  brothNote?: string;
  whyShort: string;
  prepMinutes: number;
  prepSteps: string[];
  /** 家属按当前质地改造要点 */
  textureAdaptation: Partial<Record<TextureLevel, string>>;
  ingredients: RecipeIngredient[];
}

export interface PatientProfile {
  name: string;
  age: number;
  sex: 'male' | 'female';
  heightCm: number;
  currentWeightKg: number;
  baselineWeightKg: number;
  activityLevel: ActivityLevel;
  regimenType: RegimenType;
  /** 当前化疗周期序号（如第 1、2 周期） */
  chemoCycleNumber?: number;
  /** 最近一次化疗日期（YYYY-MM-DD），作为自动递增天数的锚点 */
  lastChemoDate?: string;
  daysSinceChemo: number;
  concurrentRadiotherapy: boolean;
  radiotherapyWeek: number;
  textureLevel: TextureLevel;
  comorbidities: Comorbidity[];
  allergies: AllergyKey[];
  dislikesText: string;
  usingOnsOrTube: 'none' | 'ons' | 'tube';
  /** 用户是否已与医师/营养师确认高蛋白或放宽糖分 */
  clinicianConfirmedTargets: boolean;
  updatedAt: string;
}

export interface DailySymptomLog {
  date: string; // YYYY-MM-DD
  symptoms: Record<SymptomKey, SymptomSeverity>;
  temperatureC: number | null;
  chokingOnLiquids: boolean;
  persistentVomiting24h: boolean;
  cannotSwallowWater: boolean;
  severeDiarrhea4Plus: boolean;
  bloodInStool: boolean;
  intakePercent: number; // 0-100
  todayWeightKg: number | null;
  waterMl: number;
  note: string;
}

export interface WeightTrendRecord {
  date: string; // YYYY-MM-DD
  weightKg: number;
  intakePercent: number;
  proteinLoggedG: number;
  kcalLogged: number;
  topSymptom: string;
  topSeverity: SymptomSeverity;
  hadRedFlag: boolean;
}

export interface RedFlagAlert {
  id: string;
  level: 'urgent' | 'warning';
  title: string;
  reason: string;
  action: string;
  tellDoctor: string;
}

export interface ChemoPhaseInfo {
  id: ChemoPhaseId;
  label: string;
  dayRangeLabel: string;
  shortRule: string;
  foodSafetyPriority: 'standard' | 'strict';
  hydrationTip: string;
  keyFocus: string[];
}

export interface TargetCalculation {
  kcalMin: number;
  kcalMax: number;
  kcalMid: number;
  proteinMinG: number;
  proteinMaxG: number;
  proteinMidG: number;
  bmi: number | null;
  bmiLabel: string;
  kcalPerKgRange: string;
  proteinPerKgRange: string;
  conservativeFlag: boolean;
  rationale: string[];
  comorbidityWarnings: string[];
}

export interface PlannedMeal {
  slot: MealSlot;
  slotLabel: string;
  timeHint: string;
  recipe: RecipeItem;
  adaptationNote: string;
  recommendedTemp: ServingTemp;
  whyRecommended: string;
  swapCandidates: RecipeItem[];
  isFallbackTexture: boolean;
}

export interface DailyPlan {
  date: string;
  phase: ChemoPhaseInfo;
  targets: TargetCalculation;
  redFlags: RedFlagAlert[];
  effectiveTexture: TextureLevel;
  textureNotice: string;
  tempAdvice: string;
  seasoningAdvice: string;
  foodSafetyNotice: string;
  meals: PlannedMeal[];
  totalPlannedKcal: number;
  totalPlannedProteinG: number;
  avoidHighlights: { title: string; reason: string }[];
  mythAndCareTips: string[];
  needsOnsReview: boolean;
  onsReviewReason: string;
}

export type MealCheckStatus = 'none' | 'half' | 'full';

export interface GroceryItem {
  key: string;
  name: string;
  category: IngredientCategory;
  usages: { dishName: string; amount: string }[];
}

export type NavTab = 'plan' | 'symptoms' | 'prep' | 'trend' | 'profile';

export type FontScaleMode = 'normal' | 'large';

export interface AppState {
  version: 1;
  /** 是否已完成真实个人建档（首次访问默认为 false，优先引导建档） */
  hasCompletedOnboarding: boolean;
  activeDemoId: string | null;
  profile: PatientProfile;
  todayLog: DailySymptomLog;
  /** 按日期归档的完整每日症状/饮水/红旗/备注记录 */
  dailyLogs: Record<string, DailySymptomLog>;
  /** 按日期归档的各餐菜名快照，方便日后回看当天吃了什么 */
  dailyMealNames: Record<string, Partial<Record<MealSlot, string>>>;
  /** 上次活跃日期（YYYY-MM-DD），用于跨天自动推进化疗天数与归档 */
  lastActiveDate: string;
  history: WeightTrendRecord[];
  mealChecks: Record<string, Partial<Record<MealSlot, MealCheckStatus>>>;
  slotOverrides: Partial<Record<MealSlot, string>>;
  groceryChecked: Record<string, boolean>;
  checkedQuestions: Record<string, boolean>;
  fontScale: FontScaleMode;
  planSeed: number;
  /** 预留 AI 营养助手可选配置（默认关闭，不硬编码任何密钥） */
  aiConfig: {
    enabled: boolean;
    endpoint: string;
    model: string;
  };
}

export interface AiAssistantDish {
  name: string;
  estimated_kcal: number;
  estimated_protein_g: number;
  texture: TextureLevel;
  serving_temp: '温凉' | '常温' | '温热';
  why_fit: string;
  prep_steps: string[];
}

export interface AiAssistantResponse {
  risk_level: 'normal' | 'caution' | 'urgent';
  red_flag_alert: string;
  texture_advice: string;
  food_safety_note: string;
  recommended_dishes: AiAssistantDish[];
  avoid_list: string[];
  ask_doctor_note: string;
  disclaimer: string;
}
