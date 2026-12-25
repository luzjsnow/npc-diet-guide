import assert from 'node:assert/strict';
import { RECIPES } from '../src/data/recipes.ts';
import { createBlankAppState, createEmptySymptoms } from '../src/data/presets.ts';
import {
  deriveChemoDateFromDay,
  rolloverAppStateIfNeeded,
  startNewChemoCycle,
} from '../src/engine/dateArchive.ts';
import { generateDailyPlan } from '../src/engine/nutritionEngine.ts';
import type { DailySymptomLog, PatientProfile, WeightTrendRecord } from '../src/types.ts';

function baseProfile(overrides: Partial<PatientProfile> = {}): PatientProfile {
  return {
    name: '测试患者',
    age: 50,
    sex: 'male',
    heightCm: 170,
    currentWeightKg: 60,
    baselineWeightKg: 60,
    activityLevel: 'light',
    regimenType: 'cisplatin_combo',
    daysSinceChemo: 5,
    concurrentRadiotherapy: false,
    radiotherapyWeek: 0,
    textureLevel: 'normal',
    comorbidities: [],
    allergies: [],
    dislikesText: '',
    usingOnsOrTube: 'none',
    clinicianConfirmedTargets: false,
    updatedAt: '2026-12-22',
    ...overrides,
  };
}

function baseLog(overrides: Partial<DailySymptomLog> = {}): DailySymptomLog {
  return {
    date: '2026-12-22',
    symptoms: createEmptySymptoms(),
    temperatureC: 36.6,
    chokingOnLiquids: false,
    persistentVomiting24h: false,
    cannotSwallowWater: false,
    severeDiarrhea4Plus: false,
    bloodInStool: false,
    intakePercent: 80,
    todayWeightKg: 60,
    waterMl: 1500,
    note: '',
    ...overrides,
  };
}

const flatHistory: WeightTrendRecord[] = [
  { date: '2026-12-16', weightKg: 60, intakePercent: 85, proteinLoggedG: 70, kcalLogged: 1500, topSymptom: '无', topSeverity: 0, hadRedFlag: false },
  { date: '2026-12-22', weightKg: 60, intakePercent: 80, proteinLoggedG: 65, kcalLogged: 1450, topSymptom: '无', topSeverity: 0, hadRedFlag: false },
];

console.log(`食谱库总量：${RECIPES.length} 道`);
assert.ok(RECIPES.length >= 36, '食谱库应至少包含 36 道真实中餐食谱');

// 剧本 A：顺铂第 2 天，2 级恶心呕吐，无红旗
{
  const p = baseProfile({ daysSinceChemo: 2, regimenType: 'cisplatin_combo' });
  const l = baseLog({ symptoms: { ...createEmptySymptoms(), nausea: 2, anorexia: 1 } });
  const plan = generateDailyPlan(p, l, flatHistory, RECIPES);
  assert.equal(plan.phase.id, 'acute_nausea');
  assert.equal(plan.redFlags.length, 0);
  assert.equal(plan.meals.length, 6);
  for (const m of plan.meals) {
    assert.ok(!m.recipe.avoidSymptoms.includes('nausea'), `恶心期不应推荐 ${m.recipe.name}`);
  }
  console.log('PASS 剧本 A：顺铂第 2 天恶心期（6 餐，均避开恶心禁忌）');
}

// 剧本 B：第 10 天骨髓抑制食安期，禁用生冷/未加热/低温发酵
{
  const p = baseProfile({ daysSinceChemo: 10 });
  const l = baseLog();
  const plan = generateDailyPlan(p, l, flatHistory, RECIPES);
  assert.equal(plan.phase.id, 'neutropenia_watch');
  assert.equal(plan.phase.foodSafetyPriority, 'strict');
  for (const m of plan.meals) {
    assert.ok(
      !m.recipe.safetyTags.includes('avoid_neutropenia'),
      `骨髓抑制期不应推荐高危食物：${m.recipe.name}`
    );
  }
  console.log('PASS 剧本 B：第 10 天骨髓抑制食安期（严禁高风险生冷食谱）');
}

// 剧本 C：同步放化疗 3 级口腔黏膜炎，强制降级匀浆流质，避开酸/硬
{
  const p = baseProfile({
    daysSinceChemo: 12,
    concurrentRadiotherapy: true,
    radiotherapyWeek: 4,
    textureLevel: 'normal',
  });
  const l = baseLog({ symptoms: { ...createEmptySymptoms(), mucositis: 3, xerostomia: 2 } });
  const plan = generateDailyPlan(p, l, flatHistory, RECIPES);
  assert.equal(plan.effectiveTexture, 'pureed');
  for (const m of plan.meals) {
    assert.ok(m.recipe.adaptableTextures.includes('pureed'), `无法打匀浆：${m.recipe.name}`);
    assert.ok(!m.recipe.avoidSymptoms.includes('mucositis'), `口腔疼不应推荐：${m.recipe.name}`);
    assert.equal(m.recommendedTemp, 'cool_warm');
  }
  console.log('PASS 剧本 C：3 级口腔黏膜炎（自动降级匀浆流质、温凉、避酸硬）');
}

// 剧本 D：饮水呛咳 -> 必触发误吸红旗 urgent
{
  const p = baseProfile();
  const l = baseLog({ chokingOnLiquids: true });
  const plan = generateDailyPlan(p, l, flatHistory, RECIPES);
  assert.ok(
    plan.redFlags.some((f) => f.id === 'rf_choking' && f.level === 'urgent'),
    '饮水呛咳必须触发紧急误吸红旗'
  );
  console.log('PASS 剧本 D：饮水呛咳紧急红旗拦截');
}

// 剧本 E：体温 38.4℃ -> 必触发粒缺发热急诊红旗
{
  const p = baseProfile({ daysSinceChemo: 9 });
  const l = baseLog({ temperatureC: 38.4 });
  const plan = generateDailyPlan(p, l, flatHistory, RECIPES);
  assert.ok(
    plan.redFlags.some((f) => f.id === 'rf_fever' && f.level === 'urgent'),
    '体温 38.4℃ 必须触发紧急发热红旗'
  );
  console.log('PASS 剧本 E：体温 38.4℃ 粒缺性发热红旗拦截');
}

// 剧本 F：合并糖尿病 + 慢性肾病 -> 保守蛋白 + 禁高糖果昔
{
  const p = baseProfile({
    comorbidities: ['diabetes', 'ckd'],
    concurrentRadiotherapy: true,
    clinicianConfirmedTargets: false,
  });
  const l = baseLog();
  const plan = generateDailyPlan(p, l, flatHistory, RECIPES);
  assert.equal(plan.targets.conservativeFlag, true);
  assert.ok(plan.targets.proteinMaxG <= 60, `肾病未确认不应套用高蛋白，实际 ${plan.targets.proteinMaxG}g`);
  for (const m of plan.meals) {
    assert.ok(!m.recipe.safetyTags.includes('high_sugar'), `糖尿病不应推荐高糖：${m.recipe.name}`);
  }
  console.log(`PASS 剧本 F：糖尿病 + 慢性肾病（保守蛋白 ${plan.targets.proteinMinG}–${plan.targets.proteinMaxG} g，无高糖）`);
}

// 补充测试：多过敏源兜底（蛋+奶+海鲜+大豆）
{
  const p = baseProfile({
    allergies: ['egg', 'dairy', 'seafood', 'soy'],
    textureLevel: 'pureed',
    daysSinceChemo: 10,
  });
  const l = baseLog({ symptoms: { ...createEmptySymptoms(), mucositis: 2 } });
  const plan = generateDailyPlan(p, l, flatHistory, RECIPES);
  assert.ok(plan.meals.length >= 4, '多过敏极端场景应仍有低敏兜底食谱');
  for (const m of plan.meals) {
    assert.ok(!m.recipe.safetyTags.includes('contains_egg'));
    assert.ok(!m.recipe.safetyTags.includes('contains_dairy'));
    assert.ok(!m.recipe.safetyTags.includes('contains_seafood'));
    assert.ok(!m.recipe.safetyTags.includes('contains_soy'));
  }
  console.log(`PASS 补充测试：蛋/奶/海鲜/豆四重过敏 + 匀浆 + 骨髓抑制期（匹配 ${plan.meals.length} 餐）`);
}

// 补充测试：自动跨天归档（第 6 天 -> 第 7 天自动进入骨髓抑制期）
{
  const s0 = createBlankAppState('normal');
  const day6State = {
    ...s0,
    hasCompletedOnboarding: true,
    activeDemoId: null,
    lastActiveDate: '2026-12-20',
    profile: {
      ...s0.profile,
      heightCm: 170,
      currentWeightKg: 60,
      baselineWeightKg: 61,
      chemoCycleNumber: 1,
      daysSinceChemo: 6,
      lastChemoDate: deriveChemoDateFromDay(6, '2026-12-20'),
    },
    todayLog: {
      ...baseLog({ date: '2026-12-20', note: '昨天咽喉微干', intakePercent: 75 }),
      symptoms: { ...createEmptySymptoms(), xerostomia: 2 as const },
    },
  };
  const rolled = rolloverAppStateIfNeeded(day6State, '2026-12-21');
  assert.equal(rolled.didRollover, true);
  assert.equal(rolled.nextState.profile.daysSinceChemo, 7);
  assert.equal(rolled.nextState.todayLog.date, '2026-12-21');
  assert.equal(rolled.nextState.todayLog.note, '');
  assert.equal(rolled.nextState.dailyLogs['2026-12-20']?.note, '昨天咽喉微干');
  assert.equal(rolled.nextState.dailyLogs['2026-12-20']?.symptoms.xerostomia, 2);
  console.log('PASS 剧本 G：跨天自动推进第 6 天 → 第 7 天，昨日记录完整归档');

  // 剧本 H：同一天重复打开不触发归档覆盖
  const sameDay = rolloverAppStateIfNeeded(rolled.nextState, '2026-12-21');
  assert.equal(sameDay.didRollover, false);
  assert.equal(sameDay.nextState.profile.daysSinceChemo, 7);
  console.log('PASS 剧本 H：同一天重复进入不重复归档');

  // 剧本 I：开启新一周期化疗，周期号 +1、天数归 1、历史完整保留
  const newCycle = startNewChemoCycle(rolled.nextState, '2026-12-22');
  assert.equal(newCycle.profile.chemoCycleNumber, 2);
  assert.equal(newCycle.profile.daysSinceChemo, 1);
  assert.equal(newCycle.profile.lastChemoDate, '2026-12-22');
  assert.equal(newCycle.dailyLogs['2026-12-20']?.note, '昨天咽喉微干');
  console.log('PASS 剧本 I：开启第 2 周期化疗，重置第 1 天且历史归档完整保留');
}

console.log('\n全部 10 组临床与归档验收剧本均通过！');
