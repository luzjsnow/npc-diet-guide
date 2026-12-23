import type {
  ActivityLevel,
  AllergyKey,
  Comorbidity,
  MealSlot,
  RegimenType,
  ServingTemp,
  SymptomKey,
  TextureLevel,
} from '../types.ts';

export const TEXTURE_META: Record<
  TextureLevel,
  { label: string; short: string; desc: string; example: string; rank: number }
> = {
  normal: {
    label: '普食（常规柔软）',
    short: '普食',
    desc: '能正常咀嚼吞咽，但仍建议避开坚硬油炸、滚烫与过辣食物。',
    example: '软米饭、清蒸鱼、嫩炒青菜',
    rank: 3,
  },
  soft: {
    label: '软食（少渣细软）',
    short: '软食',
    desc: '用舌尖和牙龈轻压即可压碎，无需用力咀嚼，适合轻中度口痛。',
    example: '肉末蒸蛋、烂面条、嫩豆腐、蒸南瓜',
    rank: 2,
  },
  semi_liquid: {
    label: '半流质（稠粥糊羹）',
    short: '半流质',
    desc: '呈顺滑稠粥或蛋羹状，小勺即可吞下，不夹杂粗纤维与硬渣。',
    example: '山药鸡蓉粥、虾仁豆腐羹、燕麦蛋奶糊',
    rank: 1,
  },
  pureed: {
    label: '匀浆流质（细泥糊状）',
    short: '匀浆流质',
    desc: '经破壁机或搅拌机打成无颗粒细腻糊状，适合重度黏膜炎或吞咽疼痛期。',
    example: '鱼肉土豆匀浆、豆腐山药奶糊、核桃牛奶米糊',
    rank: 0,
  },
};

export const MEAL_SLOT_META: Record<
  MealSlot,
  { label: string; timeHint: string; weightShare: number; proteinShare: number }
> = {
  breakfast: { label: '早餐', timeHint: '07:30 – 08:30', weightShare: 0.2, proteinShare: 0.2 },
  morning_snack: { label: '上午加餐', timeHint: '10:00 – 10:30', weightShare: 0.1, proteinShare: 0.1 },
  lunch: { label: '午餐', timeHint: '12:00 – 13:00', weightShare: 0.28, proteinShare: 0.28 },
  afternoon_snack: { label: '下午加餐', timeHint: '15:30 – 16:00', weightShare: 0.1, proteinShare: 0.1 },
  dinner: { label: '晚餐', timeHint: '18:00 – 19:00', weightShare: 0.22, proteinShare: 0.22 },
  bedtime_snack: { label: '睡前加餐', timeHint: '20:30 – 21:00', weightShare: 0.1, proteinShare: 0.1 },
};

export const MEAL_SLOT_ORDER: MealSlot[] = [
  'breakfast',
  'morning_snack',
  'lunch',
  'afternoon_snack',
  'dinner',
  'bedtime_snack',
];

export const SERVING_TEMP_LABELS: Record<ServingTemp, string> = {
  cool_warm: '温凉（约 25–35℃）',
  room: '常温',
  warm: '温热不烫（约 40–45℃）',
};

export const SERVING_TEMP_SHORT: Record<ServingTemp, string> = {
  cool_warm: '温凉',
  room: '常温',
  warm: '温热',
};

export const ACTIVITY_LABELS: Record<ActivityLevel, { label: string; desc: string }> = {
  bedrest: { label: '卧床为主', desc: '大部分时间卧床或室内静坐' },
  light: { label: '轻度活动', desc: '室内外短时慢走、生活基本自理' },
  active: { label: '体力较好', desc: '每天可平稳活动 30 分钟以上' },
};

export const REGIMEN_LABELS: Record<RegimenType, string> = {
  cisplatin_combo: '顺铂/奈达铂联合方案',
  induction_tp_gp: '诱导化疗（TP / GP 等）',
  concurrent_ccrt: '同步放化疗',
  adjuvant_chemo: '辅助化疗',
  other: '其他化疗方案',
};

export const COMORBIDITY_LABELS: Record<Comorbidity, { label: string; note: string }> = {
  diabetes: { label: '糖尿病 / 血糖偏高', note: '限制游离糖果昔与精制甜食，主食优先全谷薯糊' },
  ckd: { label: '慢性肾病 / 肾功能不全', note: '禁止默认套用高蛋白，需医师核定每日蛋白上限' },
  gout: { label: '高尿酸 / 痛风发作史', note: '避开浓肉汤、动物内脏与高嘌呤海产' },
  liver_disease: { label: '肝功能明显异常', note: '清淡低脂优质蛋白，避免擅自服用草药偏方' },
  hypertension: { label: '高血压 / 需控盐', note: '淡盐少酱油，避开腌菜卤味' },
};

export const ALLERGY_LABELS: Record<AllergyKey, string> = {
  egg: '鸡蛋',
  dairy: '牛奶 / 乳制品',
  seafood: '鱼虾海鲜',
  soy: '大豆 / 豆制品',
  peanut: '花生 / 坚果',
  gluten: '小麦面筋（麸质）',
  poultry: '鸡鸭禽肉',
};

export const SYMPTOM_META: Record<
  SymptomKey,
  { label: string; short: string; tip: string; priorityWeight: number }
> = {
  mucositis: {
    label: '口腔黏膜炎 / 溃烂疼痛',
    short: '口腔疼',
    tip: '头颈部高频反应，需降级食物质地并改用温凉饮食，忌酸辣过咸',
    priorityWeight: 1.5,
  },
  dysphagia: {
    label: '吞咽疼痛 / 困难',
    short: '吞咽难',
    tip: '注意小口慢咽，若出现饮水呛咳请立刻勾选上方紧急自检',
    priorityWeight: 1.5,
  },
  xerostomia: {
    label: '口干 / 唾液发黏减少',
    short: '口干',
    tip: '优先羹糊与湿润软食，餐间小口润口（避开干柴饼干与干饭）',
    priorityWeight: 1.2,
  },
  dysgeusia: {
    label: '味觉异常 / 口苦或金属味',
    short: '味觉差',
    tip: '少用金属勺子（可换陶瓷/木勺），适当用葱姜蒸去腥、天然微甜提味',
    priorityWeight: 1.15,
  },
  nausea: {
    label: '恶心 / 干呕或呕吐',
    short: '恶心',
    tip: '少食多餐、避开煎炸油腻与重油烟气味，可温凉进食、干稀分开',
    priorityWeight: 1.35,
  },
  anorexia: {
    label: '食欲减退 / 吃几口就饱',
    short: '没胃口',
    tip: '把正餐拆为 5–6 顿，在胃口相对最好的时段优先吃高蛋白核心食物',
    priorityWeight: 1.15,
  },
  chewing_fatigue: {
    label: '咀嚼无力 / 张口受限',
    short: '咀嚼累',
    tip: '减少需要反复咀嚼的筋腱大块肉，改用肉末、鱼泥、蒸蛋、嫩豆腐',
    priorityWeight: 1.25,
  },
  diarrhea: {
    label: '腹泻 / 稀便次数增多',
    short: '腹泻',
    tip: '低渣低油少产气，暂缓生冷和高乳糖奶饮，及时补充电解质温水',
    priorityWeight: 1.2,
  },
  constipation: {
    label: '便秘 / 排便费力',
    short: '便秘',
    tip: '在耐受前提下增加熟软果蔬泥（如蒸南瓜、熟香蕉、火龙果泥）与温水',
    priorityWeight: 1.0,
  },
};

export const SYMPTOM_ORDER: SymptomKey[] = [
  'mucositis',
  'dysphagia',
  'xerostomia',
  'dysgeusia',
  'nausea',
  'anorexia',
  'chewing_fatigue',
  'diarrhea',
  'constipation',
];

export const INGREDIENT_BENCHMARKS = [
  { name: '鸡胸肉（去皮熟）', serving: '50 g', proteinG: 14, kcal: 82, tip: '剁成鸡蓉或蒸熟打泥，勿只熬鸡汤' },
  { name: '嫩豆腐 / 内酯豆腐', serving: '150 g（半盒）', proteinG: 9, kcal: 78, tip: '几乎无需咀嚼，口腔溃疡期极佳蛋白来源' },
  { name: '鸡蛋', serving: '1 个（约 55 g）', proteinG: 7, kcal: 76, tip: '全熟蒸蛋羹比白煮蛋更顺滑易咽，粒缺期禁溏心' },
  { name: '鲈鱼 / 鳕鱼肉（去刺）', serving: '60 g', proteinG: 11, kcal: 68, tip: '肌纤维短易压泥，富含优质蛋白与 ω-3 脂肪酸' },
  { name: '鲜虾仁（去虾线）', serving: '60 g', proteinG: 11, kcal: 54, tip: '斩茸做丸或羹，比整只白灼更省力' },
  { name: '纯牛奶（巴氏/常温灭菌）', serving: '250 mL', proteinG: 8, kcal: 145, tip: '选无糖纯奶；腹泻或乳糖不耐受时换无乳糖奶或豆浆' },
  { name: '浓豆浆（彻底煮沸）', serving: '250 mL', proteinG: 7, kcal: 95, tip: '替代牛奶做匀浆液底，必须充分煮透去豆腥' },
  { name: '骨头汤 / 鱼汤（只喝清汤）', serving: '250 mL', proteinG: 1, kcal: 45, tip: '误区提醒：清汤中蛋白质不足肉本身的 1/10，务必连肉吃或打泥' },
];

export const DOCTOR_VISIT_QUESTIONS = [
  { id: 'q_ons', text: '近期进食不足目标量，是否需要处方型口服营养补充（ONS）制剂？' },
  { id: 'q_meds', text: '当前的口腔黏膜炎/恶心/味觉症状，是否需要调整漱口液、止吐或护黏膜方案？' },
  { id: 'q_targets', text: '结合最近肝肾功能、尿酸与血糖化验单，每日蛋白与热量上限是否需要下调或微调？' },
];
