import {
  MEAL_SLOT_META,
  MEAL_SLOT_ORDER,
  SERVING_TEMP_LABELS,
  SYMPTOM_META,
  TEXTURE_META,
} from '../data/constants.ts';
import type {
  AllergyKey,
  ChemoPhaseInfo,
  DailyPlan,
  DailySymptomLog,
  FoodSafetyTag,
  GroceryItem,
  MealCheckStatus,
  MealSlot,
  PatientProfile,
  PlannedMeal,
  RecipeItem,
  RedFlagAlert,
  ServingTemp,
  SymptomKey,
  TargetCalculation,
  TextureLevel,
  WeightTrendRecord,
} from '../types.ts';

const ALLERGY_TAG_MAP: Record<AllergyKey, FoodSafetyTag> = {
  egg: 'contains_egg',
  dairy: 'contains_dairy',
  seafood: 'contains_seafood',
  soy: 'contains_soy',
  peanut: 'contains_peanut',
  gluten: 'contains_gluten',
  poultry: 'contains_poultry',
};

function roundInt(value: number): number {
  return Math.round(value);
}

/** 识别当前距最近一次化疗所处的周期阶段与食安要求 */
export function getChemoPhase(daysSinceChemo: number): ChemoPhaseInfo {
  const day = Math.max(1, Math.floor(daysSinceChemo || 1));
  if (day <= 3) {
    return {
      id: 'acute_nausea',
      label: '急性反应期',
      dayRangeLabel: `第 ${day} 天 · 急性反应期`,
      shortRule: '少食多餐、清淡温凉、避油烟重味，优先留住水分与电解质',
      foodSafetyPriority: 'standard',
      hydrationTip: '如无医生限水医嘱且无呛咳，顺铂等方案后建议少量多次饮温水/淡盐汤保持尿量清亮。',
      keyFocus: ['干稀分开防反胃', '温凉食物气味更小', '恶心时先吃几口苏打饼或蒸苹果'],
    };
  }
  if (day <= 6) {
    return {
      id: 'recovery_bridge',
      label: '过渡恢复期',
      dayRangeLabel: `第 ${day} 天 · 过渡恢复期`,
      shortRule: '逐步补回优质蛋白与热量，追赶前期亏空',
      foodSafetyPriority: 'standard',
      hydrationTip: '餐间小口分次补水，每次 100–150 mL，避免一次牛饮胀胃。',
      keyFocus: ['蛋奶豆肉泥渐次加量', '开始把正餐拆成 5–6 餐', '监测体重防止继续下降'],
    };
  }
  if (day <= 14) {
    return {
      id: 'neutropenia_watch',
      label: '骨髓抑制食安期',
      dayRangeLabel: `第 ${day} 天 · 骨髓抑制食安期`,
      shortRule: '严防食源性感染：彻底全熟、去皮水果、现做现吃、禁生冷腌卤',
      foodSafetyPriority: 'strict',
      hydrationTip: '饮用水务必煮沸晾温或使用未开封瓶装水；开封饮品 2 小时内喝完。',
      keyFocus: [
        '禁用刺身、溏心蛋、凉拌生菜、散装熟食与隔夜菜',
        '水果选苹果/梨/香蕉等厚皮可削皮品种，食安高风险期优先蒸熟',
        '生熟砧板刀具严格分开，餐具建议高温煮烫或消毒',
      ],
    };
  }
  return {
    id: 'consolidation',
    label: '巩固复原期',
    dayRangeLabel: `第 ${day} 天 · 巩固复原期`,
    shortRule: '稳步巩固优质蛋白、热量与 ω-3 脂肪酸，为后续疗程储备体能',
    foodSafetyPriority: 'standard',
    hydrationTip: '保持每日足量温水润口，如合并放疗口干，可随身携带小保温杯随时湿润。',
    keyFocus: ['每周安排 2–3 次清蒸全熟鱼类（如鲈鱼、鳕鱼、三文鱼）', '适量增加熟软蔬果补维生素', '记录本周期体重最低点用于下次对比'],
  };
}

/** 依据 CSCO/CACA 与 ESPEN 指南计算每日热量与蛋白参考区间 */
export function calculateTargets(profile: PatientProfile): TargetCalculation {
  const w = Math.max(25, Math.min(180, profile.currentWeightKg || 60));
  const hM = Math.max(1.2, Math.min(2.2, (profile.heightCm || 168) / 100));
  const bmi = Number((w / (hM * hM)).toFixed(1));
  let bmiLabel = '正常';
  if (bmi < 18.5) bmiLabel = '偏低（营养风险升高）';
  else if (bmi >= 24 && bmi < 28) bmiLabel = '偏高';
  else if (bmi >= 28) bmiLabel = '偏胖';

  const hasCkd = profile.comorbidities.includes('ckd');
  const hasDiabetes = profile.comorbidities.includes('diabetes');
  const hasGout = profile.comorbidities.includes('gout');
  const hasLiver = profile.comorbidities.includes('liver_disease');
  const hasHtn = profile.comorbidities.includes('hypertension');

  let kcalMinPerKg = 25;
  let kcalMaxPerKg = 30;
  if (profile.activityLevel === 'bedrest') {
    kcalMinPerKg = 20;
    kcalMaxPerKg = 25;
  } else if (profile.activityLevel === 'active') {
    kcalMinPerKg = 28;
    kcalMaxPerKg = 30;
  }

  let proteinMinPerKg = 1.0;
  let proteinMaxPerKg = 1.5;
  const rationale: string[] = [
    `参考 CSCO/CACA 与 ESPEN 指南：${
      profile.activityLevel === 'bedrest' ? '卧床患者能量参考 20–25' : '活动患者能量参考 25–30'
    } kcal/(kg·d)。`,
  ];

  if (profile.concurrentRadiotherapy || profile.regimenType === 'concurrent_ccrt') {
    proteinMinPerKg = 1.2;
    proteinMaxPerKg = 1.5;
    rationale.push('当前处于同步放化疗/头颈部高分解阶段，常规蛋白目标按 1.2–1.5 g/(kg·d) 估算。');
  } else {
    rationale.push('一般肿瘤化疗期蛋白质参考范围为 1.0–1.5 g/(kg·d)。');
  }

  const comorbidityWarnings: string[] = [];
  let conservativeFlag = false;

  if (hasCkd && !profile.clinicianConfirmedTargets) {
    conservativeFlag = true;
    proteinMinPerKg = 0.8;
    proteinMaxPerKg = 1.0;
    comorbidityWarnings.push(
      '已勾选慢性肾病/肾功能异常：系统已自动暂停高蛋白推荐，暂按保守区间 0.8–1.0 g/(kg·d) 展示，请务必由主管医师或临床营养师结合肾功能指标核定每日上限。'
    );
  } else if (hasCkd && profile.clinicianConfirmedTargets) {
    comorbidityWarnings.push('已标记经医师/营养师核定蛋白目标，请严格按院内营养处方执行。');
  }

  if (hasDiabetes) {
    conservativeFlag = true;
    comorbidityWarnings.push(
      '已勾选糖尿病/血糖偏高：默认过滤高游离糖果昔与甜食，主食宜搭配蛋白质分餐慢吃以平稳血糖。'
    );
  }
  if (hasGout) {
    comorbidityWarnings.push(
      '已勾选高尿酸/痛风史：已过滤高嘌呤浓肉汤与部分海产，请以蛋、奶、去皮禽瘦肉及适量豆腐为主。'
    );
  }
  if (hasLiver) {
    conservativeFlag = true;
    comorbidityWarnings.push(
      '已勾选肝功能异常：请保持清淡低脂饮食，严禁擅自服用偏方、草药或高浓度蛋白粉，必要时复查血氨与蛋白指标。'
    );
  }
  if (hasHtn) {
    comorbidityWarnings.push(
      '已勾选高血压/控盐：食谱默认淡盐少酱油，避开咸菜、皮蛋与卤制熟食。'
    );
  }

  const kcalMin = roundInt(w * kcalMinPerKg);
  const kcalMax = roundInt(w * kcalMaxPerKg);
  const proteinMinG = roundInt(w * proteinMinPerKg);
  const proteinMaxG = roundInt(w * proteinMaxPerKg);

  return {
    kcalMin,
    kcalMax,
    kcalMid: roundInt((kcalMin + kcalMax) / 2),
    proteinMinG,
    proteinMaxG,
    proteinMidG: roundInt((proteinMinG + proteinMaxG) / 2),
    bmi,
    bmiLabel,
    kcalPerKgRange: `${kcalMinPerKg}–${kcalMaxPerKg}`,
    proteinPerKgRange: `${proteinMinPerKg}–${proteinMaxPerKg}`,
    conservativeFlag,
    rationale,
    comorbidityWarnings,
  };
}

/** 独立红旗预警拦截器：优先于所有食谱生成 */
export function detectRedFlags(
  profile: PatientProfile,
  log: DailySymptomLog,
  history: WeightTrendRecord[]
): RedFlagAlert[] {
  const alerts: RedFlagAlert[] = [];

  if (log.temperatureC !== null && log.temperatureC >= 38.0) {
    alerts.push({
      id: 'rf_fever',
      level: 'urgent',
      title: `发热警示：当前体温 ${log.temperatureC.toFixed(1)}℃`,
      reason: '化疗后（尤其第 7–14 天）体温达到或超过 38.0℃ 需高度警惕粒细胞缺乏性发热/感染风险，不可仅靠居家多喝水观察。',
      action: '立即联系主管肿瘤科医生或前往急诊/发热门诊排查血常规与感染灶，切勿自行反复吃退烧药掩盖病情。',
      tellDoctor: `最近一次化疗第 ${profile.daysSinceChemo} 天，体温 ${log.temperatureC.toFixed(1)}℃，有无寒战/咽痛/咳嗽。`,
    });
  }

  if (log.chokingOnLiquids) {
    alerts.push({
      id: 'rf_choking',
      level: 'urgent',
      title: '误吸风险：出现饮水或进食呛咳',
      reason: '鼻咽癌放化疗后咽喉保护反射可能减弱，呛咳提示液体或食物误入气道，易引发吸入性肺炎。',
      action: '暂缓强行大口喝稀水或稀汤，进食时保持端坐并联系医生/康复科评估吞咽功能，确认是否需要增稠剂或鼻胃管营养。',
      tellDoctor: '近期饮水/进食时出现呛咳，目前能否安全咽下软糊状食物，有无发热或咳嗽咳痰。',
    });
  }

  if (log.cannotSwallowWater) {
    alerts.push({
      id: 'rf_cannot_swallow',
      level: 'urgent',
      title: '无法经口咽水 / 重度吞咽梗阻',
      reason: '连温水都难以咽下会导致迅速脱水及治疗中断，通常伴随重度口腔/咽部黏膜损伤。',
      action: '请当日尽快联系主管团队评估静脉补液、局部止痛护黏膜治疗及临时肠内营养支持方案。',
      tellDoctor: `同步放疗第 ${profile.radiotherapyWeek || '—'} 周，当前无法咽水持续时长与疼痛评分。`,
    });
  }

  if (log.persistentVomiting24h) {
    alerts.push({
      id: 'rf_vomiting',
      level: 'urgent',
      title: '持续呕吐超过 24 小时',
      reason: '反复呕吐无法保留液体易引起脱水、低钾低钠等电解质紊乱及肾功能负荷加重。',
      action: '暂禁油腻强刺激饮食，尽快联系主管医生调整止吐方案并评估是否需静脉补液。',
      tellDoctor: '近 24 小时呕吐次数、能否留住少量饮水及今日排尿次数/颜色是否明显变深。',
    });
  }

  if (log.severeDiarrhea4Plus || log.bloodInStool) {
    alerts.push({
      id: 'rf_diarrhea_blood',
      level: 'urgent',
      title: log.bloodInStool ? '出现便血或黑便' : '重度腹泻（水样便 ≥ 4 次/日）',
      reason: log.bloodInStool
        ? '消化道出血风险需要医学排查。'
        : '频繁水样腹泻易引发严重脱水与感染风险，需警惕化疗相关肠炎。',
      action: '立即就医评估，保留大便性状观察结果；未查明原因前切勿盲目自行加用偏方止泻。',
      tellDoctor: `今日大便次数、性状${log.bloodInStool ? '及发现便血/黑便时间' : ''}、是否伴随发热或剧烈腹痛。`,
    });
  }

  // 计算近 7 天体重变化百分比
  const currentW = log.todayWeightKg ?? profile.currentWeightKg;
  const sortedHistory = [...history].sort((a, b) => a.date.localeCompare(b.date));
  const sevenDaysAgoRef =
    sortedHistory.length >= 2 ? sortedHistory[0].weightKg : profile.baselineWeightKg;

  if (sevenDaysAgoRef > 0 && currentW > 0) {
    const dropPct = ((sevenDaysAgoRef - currentW) / sevenDaysAgoRef) * 100;
    if (dropPct >= 5) {
      alerts.push({
        id: 'rf_weight_drop_severe',
        level: 'urgent',
        title: `体重下降显著：近期已下降 ${dropPct.toFixed(1)}%`,
        reason: `从 ${sevenDaysAgoRef.toFixed(1)} kg 降至 ${currentW.toFixed(1)} kg，远超肿瘤患者安全波动线，存在明显营养不良与治疗耐受下降风险。`,
        action: '尽快预约肿瘤科与临床营养科联合评估，讨论口服营养补充（ONS）或管饲肠内营养方案。',
        tellDoctor: `近 1 周左右体重从 ${sevenDaysAgoRef.toFixed(1)} kg 降至 ${currentW.toFixed(1)} kg，当前每日平均进食比例约 ${log.intakePercent}%。`,
      });
    } else if (dropPct > 2) {
      alerts.push({
        id: 'rf_weight_drop',
        level: 'warning',
        title: `体重预警：近 1 周下降 ${dropPct.toFixed(1)}%（超过 2%）`,
        reason: `体重从 ${sevenDaysAgoRef.toFixed(1)} kg 降至 ${currentW.toFixed(1)} kg，单靠清淡稀粥已无法稳住体重。`,
        action: '在耐受前提下增加高能量密度加餐（如熟芋头/山药/南瓜奶糊），并向医生咨询是否加用医用 ONS 制剂。',
        tellDoctor: `近期体重下降 ${(sevenDaysAgoRef - currentW).toFixed(1)} kg（${dropPct.toFixed(1)}%），请协助评估营养支持。`,
      });
    }
  }

  // 连续低摄食监测
  const recent7 = sortedHistory.slice(-7);
  const lowDays = recent7.filter((r) => r.intakePercent < 60).length;
  if (lowDays >= 6 && log.intakePercent < 60) {
    alerts.push({
      id: 'rf_low_intake_7d',
      level: 'warning',
      title: '连续多日进食不足目标量 60%',
      reason: `近 7 天已有 ${lowDays} 天摄食低于 60%，符合 CSCO/CACA 指南建议尽早干预的营养风险信号。`,
      action: '建议主动带好本应用的「复诊沟通摘要」，请主管医师/营养师评估口服营养补充（ONS）或鼻胃管/鼻肠管支持。',
      tellDoctor: `近 7 天有 ${lowDays} 天进食量低于需求 60%，主要受限原因：${getTopSymptomLabel(log)}。`,
    });
  } else if (log.intakePercent < 35) {
    alerts.push({
      id: 'rf_very_low_today',
      level: 'warning',
      title: '今日进食量不足平时的三分之一',
      reason: '极低进食若持续超过 2–3 天会快速损耗肌肉储备与免疫力。',
      action: '今日优先保证温水不脱水、每次小勺尝试 3–5 口高密度蛋羹/奶糊，若明天仍如此请联系主管团队。',
      tellDoctor: `今日进食估计仅约 ${log.intakePercent}%，主要症状为${getTopSymptomLabel(log)}。`,
    });
  }

  return alerts;
}

export function getTopSymptomLabel(log: DailySymptomLog): string {
  let topKey: SymptomKey | null = null;
  let topVal = 0;
  for (const [k, v] of Object.entries(log.symptoms) as [SymptomKey, number][]) {
    if (v > topVal) {
      topVal = v;
      topKey = k;
    }
  }
  if (!topKey || topVal === 0) return '无明显不适';
  return `${SYMPTOM_META[topKey].short}（${topVal} 级）`;
}

export function getTopSymptomInfo(log: DailySymptomLog): { label: string; severity: 0 | 1 | 2 | 3 } {
  let topKey: SymptomKey | null = null;
  let topVal: 0 | 1 | 2 | 3 = 0;
  for (const [k, v] of Object.entries(log.symptoms) as [SymptomKey, 0 | 1 | 2 | 3][]) {
    if (v > topVal) {
      topVal = v;
      topKey = k;
    }
  }
  if (!topKey || topVal === 0) return { label: '无', severity: 0 };
  return { label: SYMPTOM_META[topKey].short, severity: topVal };
}

/** 综合档案基线与当日症状，自动判定最安全的有效质地等级 */
export function resolveEffectiveTexture(
  profile: PatientProfile,
  log: DailySymptomLog
): { effective: TextureLevel; downgraded: boolean; reason: string } {
  const baseRank = TEXTURE_META[profile.textureLevel].rank;
  let targetRank = baseRank;
  let reason = `按档案设定采用「${TEXTURE_META[profile.textureLevel].short}」质地。`;

  if (log.symptoms.mucositis >= 3 || log.symptoms.dysphagia >= 3) {
    if (targetRank > TEXTURE_META.pureed.rank) {
      targetRank = TEXTURE_META.pureed.rank;
      reason = '检测到重度（3 级）口腔黏膜炎或吞咽困难，已自动降级为「匀浆流质」，避免刺激溃烂面。';
    }
  } else if (log.symptoms.mucositis === 2 || log.symptoms.dysphagia === 2) {
    if (targetRank > TEXTURE_META.semi_liquid.rank) {
      targetRank = TEXTURE_META.semi_liquid.rank;
      reason = '检测到中度（2 级）口腔疼/吞咽疼痛，已自动调整为「半流质」羹粥形态减少摩擦。';
    }
  } else if (
    log.symptoms.mucositis === 1 ||
    log.symptoms.dysphagia === 1 ||
    log.symptoms.chewing_fatigue >= 2
  ) {
    if (targetRank > TEXTURE_META.soft.rank) {
      targetRank = TEXTURE_META.soft.rank;
      reason = '存在轻度口痛或明显咀嚼无力，已自动切换为少渣「软食」。';
    }
  }

  const effective = (Object.entries(TEXTURE_META).find(([, m]) => m.rank === targetRank)?.[0] ||
    'soft') as TextureLevel;

  return { effective, downgraded: targetRank < baseRank, reason };
}

function splitDislikes(text: string): string[] {
  return text
    .split(/[,，、;；\s/]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function isRecipeSafe(
  recipe: RecipeItem,
  profile: PatientProfile,
  log: DailySymptomLog,
  phase: ChemoPhaseInfo,
  effectiveTexture: TextureLevel,
  ignoreDislikes = false
): { safe: boolean; reason?: string } {
  // 1. 过敏源硬过滤
  for (const allergy of profile.allergies) {
    const tag = ALLERGY_TAG_MAP[allergy];
    if (recipe.safetyTags.includes(tag)) {
      return { safe: false, reason: '包含已勾选过敏食材' };
    }
  }

  // 2. 骨髓抑制食安硬过滤（第 7–14 天）
  if (phase.foodSafetyPriority === 'strict' && recipe.safetyTags.includes('avoid_neutropenia')) {
    return { safe: false, reason: '骨髓抑制食安期严禁生冷/未加热果昔/低温发酵品' };
  }

  // 3. 合并症过滤
  if (profile.comorbidities.includes('diabetes') && recipe.safetyTags.includes('high_sugar')) {
    return { safe: false, reason: '合并糖尿病，规避高游离糖选项' };
  }
  if (profile.comorbidities.includes('gout') && recipe.safetyTags.includes('high_purine')) {
    return { safe: false, reason: '合并痛风/高尿酸，规避高嘌呤选项' };
  }

  // 4. 质地硬适配
  if (!recipe.adaptableTextures.includes(effectiveTexture)) {
    return { safe: false, reason: `难以改造为当前要求的「${TEXTURE_META[effectiveTexture].short}」` };
  }

  // 5. 症状硬避雷
  for (const avoidSym of recipe.avoidSymptoms) {
    const sev = log.symptoms[avoidSym] ?? 0;
    if (avoidSym === 'mucositis' && sev >= 1) {
      return { safe: false, reason: '口腔黏膜疼痛期间规避酸性或粗糙刺激' };
    }
    if (sev >= 2) {
      return { safe: false, reason: `与当前 ${SYMPTOM_META[avoidSym].short}（${sev} 级）冲突` };
    }
  }

  // 6. 忌口关键词软过滤
  if (!ignoreDislikes) {
    const dislikes = splitDislikes(profile.dislikesText);
    for (const d of dislikes) {
      if (
        recipe.name.includes(d) ||
        recipe.ingredients.some((ing) => ing.name.includes(d))
      ) {
        return { safe: false, reason: `包含忌口食材：${d}` };
      }
    }
  }

  return { safe: true };
}

function scoreRecipe(
  recipe: RecipeItem,
  slot: MealSlot,
  targetKcalSlot: number,
  targetProteinSlot: number,
  profile: PatientProfile,
  log: DailySymptomLog,
  phase: ChemoPhaseInfo,
  usedIds: Set<string>,
  seed: number
): number {
  let score = 100;

  if (usedIds.has(recipe.id)) {
    score -= 60;
  }

  // 症状适配加分
  for (const sym of recipe.suitableSymptoms) {
    const sev = log.symptoms[sym] ?? 0;
    if (sev > 0) {
      score += sev * 12 * SYMPTOM_META[sym].priorityWeight;
    }
  }

  // 口腔疼痛或恶心期偏好温凉/常温
  if (
    (log.symptoms.mucositis >= 2 || log.symptoms.nausea >= 2) &&
    (recipe.servingTemp === 'cool_warm' || recipe.servingTemp === 'room')
  ) {
    score += 14;
  }

  // 巩固复原期加分富含 ω-3 脂肪酸鱼类
  if (phase.id === 'consolidation' && recipe.omega3Rich) {
    score += 16;
  }

  // 合并慢性肾病（未医师确认高蛋白）时，偏爱适中/低蛋白餐避免蛋白过载
  if (profile.comorbidities.includes('ckd') && !profile.clinicianConfirmedTargets) {
    if (recipe.id === 'mn_kidney_friendly_starch_pork') score += 35;
    score -= Math.abs(recipe.proteinG - Math.min(targetProteinSlot, 12)) * 2.2;
  } else {
    // 尽量贴合单餐蛋白与热量目标
    score -= Math.abs(recipe.proteinG - targetProteinSlot) * 1.4;
    score -= Math.abs(recipe.kcal - targetKcalSlot) * 0.04;
  }

  // 加餐避免把主食重菜排进去（如果本身适合多餐）
  const isSnack =
    slot === 'morning_snack' || slot === 'afternoon_snack' || slot === 'bedtime_snack';
  if (isSnack && recipe.slots.length === 1 && recipe.slots[0] === slot) {
    score += 8;
  }

  // 轻量确定性扰动（点击"换一套推荐"时改变排序）
  if (seed > 0) {
    let hash = seed * 31;
    for (let i = 0; i < recipe.id.length; i++) {
      hash = (hash * 17 + recipe.id.charCodeAt(i)) % 97;
    }
    score += (hash % 18) - 9;
  }

  return score;
}

function buildWhyRecommended(
  recipe: RecipeItem,
  log: DailySymptomLog,
  phase: ChemoPhaseInfo
): string {
  const matchedSymptoms = recipe.suitableSymptoms
    .filter((s) => log.symptoms[s] >= 1)
    .map((s) => SYMPTOM_META[s].short)
    .slice(0, 2);

  if (matchedSymptoms.length > 0) {
    return `针对「${matchedSymptoms.join('、')}」适配：${recipe.whyShort}`;
  }
  if (phase.id === 'neutropenia_watch') {
    return `全熟安心食谱：${recipe.whyShort}`;
  }
  return recipe.whyShort;
}

/** 生成完整每日饮食规划 */
export function generateDailyPlan(
  profile: PatientProfile,
  log: DailySymptomLog,
  history: WeightTrendRecord[],
  recipePool: RecipeItem[],
  slotOverrides: Partial<Record<MealSlot, string>> = {},
  seed = 0
): DailyPlan {
  const phase = getChemoPhase(profile.daysSinceChemo);
  const targets = calculateTargets(profile);
  const redFlags = detectRedFlags(profile, log, history);
  const texResult = resolveEffectiveTexture(profile, log);
  const effectiveTexture = texResult.effective;

  const usedIds = new Set<string>();
  const meals: PlannedMeal[] = [];
  let missingSlotCount = 0;

  for (const slot of MEAL_SLOT_ORDER) {
    const meta = MEAL_SLOT_META[slot];
    const targetKcalSlot = targets.kcalMid * meta.weightShare;
    const targetProteinSlot = targets.proteinMidG * meta.proteinShare;

    const slotCandidates = recipePool.filter((r) => r.slots.includes(slot));
    let safeList = slotCandidates.filter(
      (r) => isRecipeSafe(r, profile, log, phase, effectiveTexture, false).safe
    );
    if (safeList.length === 0) {
      safeList = slotCandidates.filter(
        (r) => isRecipeSafe(r, profile, log, phase, effectiveTexture, true).safe
      );
    }
    // 极限兜底：若某一加餐/餐次在多重限制下仍空，从全库寻找绝对安全且可改造的菜品
    if (safeList.length === 0) {
      safeList = recipePool.filter(
        (r) => isRecipeSafe(r, profile, log, phase, effectiveTexture, true).safe
      );
      if (safeList.length === 0) {
        missingSlotCount++;
        continue;
      }
    }

    const sorted = [...safeList].sort(
      (a, b) =>
        scoreRecipe(b, slot, targetKcalSlot, targetProteinSlot, profile, log, phase, usedIds, seed) -
        scoreRecipe(a, slot, targetKcalSlot, targetProteinSlot, profile, log, phase, usedIds, seed)
    );

    const overrideId = slotOverrides[slot];
    const chosen =
      (overrideId ? safeList.find((r) => r.id === overrideId) : undefined) || sorted[0];

    usedIds.add(chosen.id);

    // 换一道同蛋白接近的安全候选（最多 5 道）
    const swapCandidates = safeList
      .filter((r) => r.id !== chosen.id)
      .sort(
        (a, b) =>
          Math.abs(a.proteinG - chosen.proteinG) - Math.abs(b.proteinG - chosen.proteinG)
      )
      .slice(0, 5);

    const isFallbackTexture =
      TEXTURE_META[chosen.nativeTexture].rank > TEXTURE_META[effectiveTexture].rank;

    const adaptationNote =
      chosen.textureAdaptation[effectiveTexture] ||
      (isFallbackTexture
        ? `请将食材切极细并延长时间煮至软烂，必要时加温水或米汤打成${TEXTURE_META[effectiveTexture].short}。`
        : `按常规家庭做法制作，保持${SERVING_TEMP_LABELS[chosen.servingTemp]}即可。`);

    const recommendedTemp: ServingTemp =
      log.symptoms.mucositis >= 2 || log.symptoms.nausea >= 2
        ? 'cool_warm'
        : chosen.servingTemp;

    meals.push({
      slot,
      slotLabel: meta.label,
      timeHint: meta.timeHint,
      recipe: chosen,
      adaptationNote,
      recommendedTemp,
      whyRecommended: buildWhyRecommended(chosen, log, phase),
      swapCandidates,
      isFallbackTexture,
    });
  }

  const totalPlannedKcal = meals.reduce((sum, m) => sum + m.recipe.kcal, 0);
  const totalPlannedProteinG = meals.reduce((sum, m) => sum + m.recipe.proteinG, 0);

  // 动态构建顶部 4 条核心指引
  const tempAdvice =
    log.symptoms.mucositis >= 2 || log.symptoms.nausea >= 2
      ? '温凉或常温（约 25–35℃），严禁滚烫'
      : '温热不烫或温凉（≤ 45℃）';

  const seasoningParts: string[] = ['忌辛辣', '忌油炸'];
  if (log.symptoms.mucositis >= 1) seasoningParts.push('忌酸忌咸');
  if (log.symptoms.dysgeusia >= 1) seasoningParts.push('姜葱蒸提香 / 换陶瓷勺');
  if (profile.comorbidities.includes('hypertension')) seasoningParts.push('淡盐少酱油');
  if (profile.comorbidities.includes('diabetes')) seasoningParts.push('不加游离糖');
  const seasoningAdvice = seasoningParts.join(' · ');

  const foodSafetyNotice =
    phase.foodSafetyPriority === 'strict'
      ? '全熟现吃 · 去皮熟果 · 忌生冷隔夜腌卤'
      : '熟透卫生 · 餐具洁净 · 少吃隔夜凉菜';

  // 今日避雷清单
  const avoidHighlights: { title: string; reason: string }[] = [];
  if (phase.foodSafetyPriority === 'strict') {
    avoidHighlights.push({
      title: '生鱼片、溏心蛋、冷拌黄瓜、散装卤味与酸奶果捞',
      reason: '第 7–14 天骨髓抑制常见期，未彻底加热的食物易诱发食源性感染。',
    });
  }
  if (log.symptoms.mucositis >= 1) {
    avoidHighlights.push({
      title: '柑橘/番茄浓酸、辣椒胡椒、坚硬脆饼、滚烫热汤',
      reason: '直接灼痛与机械刮擦溃烂黏膜，加重吞咽疼痛。',
    });
  }
  if (log.symptoms.nausea >= 1) {
    avoidHighlights.push({
      title: '爆炒油烟、油炸肥腻肉类、气味浓重食物',
      reason: '强烈气味与高脂肪延缓胃排空，容易诱发恶心干呕。',
    });
  }
  if (log.symptoms.diarrhea >= 1) {
    avoidHighlights.push({
      title: '生冷饮品、高糖果汁、高乳糖牛奶与粗纤维硬菜',
      reason: '刺激肠道蠕动或加重渗透性腹泻，宜选蒸苹果泥与米糊过渡。',
    });
  }
  avoidHighlights.push({
    title: '只喝白粥/骨头汤/鱼汤不吃肉蛋',
    reason: '清汤中蛋白质含量不足肉本身的 1/10，易加速肌肉流失与体重下降。',
  });

  // 误区与口腔护理贴士
  const mythAndCareTips: string[] = [
    '炖肉汤与鱼汤时，真正的蛋白质都在肉里；嚼不动时请连肉带温汤一起破壁打泥。',
    log.symptoms.mucositis >= 1
      ? '口腔疼痛期可用温淡盐水或医生开具的漱口液轻含漱，餐后保持口腔清洁。'
      : '每次餐后用温开水轻漱口，减少食物残渣停留与黏膜继发感染。',
    log.symptoms.dysgeusia >= 1
      ? '嘴里发苦或有金属味时，把不锈钢勺换成陶瓷勺或木勺，往往能改善不适感。'
      : '少量多餐（每天 5–6 顿）通常比硬撑 3 顿大餐更容易达标热量和蛋白质。',
  ];

  const recentLowCount = history.slice(-7).filter((r) => r.intakePercent < 60).length;
  const needsOnsReview =
    missingSlotCount > 0 ||
    log.intakePercent < 60 ||
    recentLowCount >= 5 ||
    redFlags.some((f) => f.id === 'rf_weight_drop' || f.id === 'rf_weight_drop_severe');

  let onsReviewReason = '';
  if (missingSlotCount > 0) {
    onsReviewReason = '多重过敏与合并症叠加下可安全匹配的家庭天然食谱偏少，建议尽快联系临床营养师配制专属方案或医用 ONS。';
  } else if (recentLowCount >= 5 || log.intakePercent < 60) {
    onsReviewReason = '当前经口自然饮食较难稳定补足目标量 60% 以上，建议带复诊摘要咨询医生是否加用口服营养补充（ONS）制剂。';
  } else if (needsOnsReview) {
    onsReviewReason = '近期存在体重下滑预警，建议及时向主管医生/营养师评估是否需配合口服营养补充（ONS）。';
  }

  return {
    date: log.date,
    phase,
    targets,
    redFlags,
    effectiveTexture,
    textureNotice: texResult.reason,
    tempAdvice,
    seasoningAdvice,
    foodSafetyNotice,
    meals,
    totalPlannedKcal,
    totalPlannedProteinG,
    avoidHighlights,
    mythAndCareTips,
    needsOnsReview,
    onsReviewReason,
  };
}

/** 统计某日已打卡实际摄入的热量与蛋白质估算 */
export function calculateLoggedTotals(
  plan: DailyPlan,
  checks: Partial<Record<MealSlot, MealCheckStatus>> | undefined
): { kcal: number; proteinG: number; checkedCount: number } {
  if (!checks) return { kcal: 0, proteinG: 0, checkedCount: 0 };
  let kcal = 0;
  let proteinG = 0;
  let checkedCount = 0;
  for (const meal of plan.meals) {
    const status = checks[meal.slot] || 'none';
    if (status === 'full') {
      kcal += meal.recipe.kcal;
      proteinG += meal.recipe.proteinG;
      checkedCount++;
    } else if (status === 'half') {
      kcal += meal.recipe.kcal * 0.5;
      proteinG += meal.recipe.proteinG * 0.5;
      checkedCount++;
    }
  }
  return {
    kcal: Math.round(kcal),
    proteinG: Math.round(proteinG),
    checkedCount,
  };
}

/** 汇总买菜清单（按食材分类，支持 1 天或 3 天倍增提示） */
export function aggregateGroceryList(plan: DailyPlan, days: 1 | 3 = 1): GroceryItem[] {
  const map = new Map<string, GroceryItem>();
  for (const meal of plan.meals) {
    for (const ing of meal.recipe.ingredients) {
      const key = `${ing.category}::${ing.name}`;
      const existing = map.get(key);
      const amountText = days === 1 ? ing.amount : `${ing.amount} × ${days}份`;
      if (existing) {
        existing.usages.push({ dishName: meal.recipe.name, amount: amountText });
      } else {
        map.set(key, {
          key,
          name: ing.name,
          category: ing.category,
          usages: [{ dishName: meal.recipe.name, amount: amountText }],
        });
      }
    }
  }

  const categoryOrder = ['肉鱼禽类', '蛋奶豆类', '主食谷薯', '蔬果类', '调味与工具'];
  return [...map.values()].sort(
    (a, b) => categoryOrder.indexOf(a.category) - categoryOrder.indexOf(b.category)
  );
}

/** 生成可复制发给微信家属群的买菜纯文本 */
export function formatGroceryPlainText(
  items: GroceryItem[],
  days: 1 | 3,
  phaseLabel: string,
  checked: Record<string, boolean>
): string {
  const lines: string[] = [
    `【鼻咽食康 · ${days} 日备餐买菜清单】`,
    `当前阶段：${phaseLabel}`,
    '',
  ];
  const groups = ['肉鱼禽类', '蛋奶豆类', '主食谷薯', '蔬果类', '调味与工具'];
  for (const group of groups) {
    const groupItems = items.filter((i) => i.category === group);
    if (!groupItems.length) continue;
    lines.push(`■ ${group}`);
    for (const item of groupItems) {
      const mark = checked[item.key] ? '[已购] ' : '[ ] ';
      const detail = item.usages.map((u) => `${u.amount}`).join(' + ');
      lines.push(`  ${mark}${item.name}（${detail}）`);
    }
    lines.push('');
  }
  lines.push('提醒：化疗第 7–14 天所有食材务必新鲜选购、彻底做熟、现做现吃。');
  return lines.join('\n');
}

/** 生成可打印或复制给主管医生/临床营养师的复诊沟通摘要 */
export function generateVisitSummaryText(
  profile: PatientProfile,
  log: DailySymptomLog,
  history: WeightTrendRecord[],
  plan: DailyPlan,
  selectedQuestions: string[]
): string {
  const sorted = [...history].sort((a, b) => a.date.localeCompare(b.date));
  const startW = sorted.length >= 2 ? sorted[0].weightKg : profile.baselineWeightKg;
  const endW = log.todayWeightKg ?? profile.currentWeightKg;
  const diffW = endW - startW;
  const pctW = startW > 0 ? (diffW / startW) * 100 : 0;
  const avgIntake =
    sorted.length > 0
      ? Math.round(sorted.reduce((sum, r) => sum + r.intakePercent, 0) / sorted.length)
      : log.intakePercent;

  const activeSymptoms = (Object.entries(log.symptoms) as [SymptomKey, number][])
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => `${SYMPTOM_META[k].label}（${v}级）`);

  const redFlagLines = plan.redFlags.length
    ? plan.redFlags.map((f) => `- [${f.level === 'urgent' ? '紧急' : '预警'}] ${f.title}`).join('\n')
    : '- 暂无触发红旗预警';

  const lines = [
    '【鼻咽癌化疗后居家营养复诊沟通摘要】',
    `生成日期：${log.date}`,
    `患者：${profile.name || '未填'}（${profile.sex === 'male' ? '男' : '女'}，${profile.age} 岁）`,
    `身高 / 当前体重 / 基线体重：${profile.heightCm} cm / ${endW.toFixed(1)} kg / ${profile.baselineWeightKg.toFixed(1)} kg（BMI ${plan.targets.bmi ?? '—'}）`,
    `治疗阶段：距最近一次化疗第 ${profile.daysSinceChemo} 天（${plan.phase.label}）${
      profile.concurrentRadiotherapy ? `，同步放疗第 ${profile.radiotherapyWeek} 周` : ''
    }`,
    `目前可耐受食物质地：${TEXTURE_META[plan.effectiveTexture].label}`,
    `参考营养目标（CSCO/ESPEN 区间）：能量 ${plan.targets.kcalMin}–${plan.targets.kcalMax} kcal/日，蛋白质 ${plan.targets.proteinMinG}–${plan.targets.proteinMaxG} g/日`,
    `近 7 天体重变化：${diffW >= 0 ? '+' : ''}${diffW.toFixed(1)} kg（${pctW >= 0 ? '+' : ''}${pctW.toFixed(1)}%）`,
    `近 7 天平均进食完成度：约 ${avgIntake}%`,
    `当前主要症状：${activeSymptoms.length ? activeSymptoms.join('、') : '无明显不适'}`,
    `合并症：${profile.comorbidities.length ? profile.comorbidities.join('、') : '无'}`,
    `过敏/忌口：${profile.allergies.length ? profile.allergies.join('、') : '无'}${profile.dislikesText ? `；${profile.dislikesText}` : ''}`,
    '',
    '红旗风险记录：',
    redFlagLines,
    '',
    '本次拟向医师/临床营养师请教的问题：',
    ...selectedQuestions.map((q, idx) => `${idx + 1}. ${q}`),
    '',
    '注：本摘要基于居家自录数据整理，仅供诊疗沟通参考，不构成医疗诊断。',
  ];

  return lines.join('\n');
}
