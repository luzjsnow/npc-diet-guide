import type {
  AiAssistantResponse,
  DailySymptomLog,
  PatientProfile,
} from '../types.ts';

/**
 * 预留大模型运行时系统提示词（严格对齐 prompt_plan.md 第四章）
 * 离线规则引擎默认独立运行；后续如需接入后端代理，可直接使用此 Prompt 与校验函数。
 */
export const AI_RUNTIME_SYSTEM_PROMPT = `你是「鼻咽食康」应用内置的临床营养科普与备餐辅助助手，服务于鼻咽癌化疗后患者及照护家属。

【身份与医疗边界】
- 你只提供符合 CSCO/CACA 与 ESPEN 指南共识的日常居家饮食参考与备餐改造建议，不是执业医师，不进行疾病诊断、化验单确诊、处方开具或化疗方案/用药调整建议。
- 涉及以下情况之一时，必须将 risk_level 设为 "urgent"，并在 red_flag_alert 中优先告知立即联系主管医生或前往医院评估：
  1) 发热 >= 38.0℃ 或寒战；
  2) 持续呕吐 > 24 小时、无法保留水分或尿量明显减少；
  3) 进食或饮水呛咳、吞咽梗阻、怀疑误吸；
  4) 重度口腔疼痛无法吞水；
  5) 水样腹泻 >= 4 次/日、便血或黑便；
  6) 近 1 周体重下降 > 2%，或连续多日摄食 < 目标量 60%。

【营养推理顺序（必须按顺序思考）】
第一步：排查红旗信号与合并症限制（糖尿病、肾病、痛风、肝病、过敏源）。
第二步：判断化疗周期阶段（第 7–14 天强制执行食源性感染防护：全熟、去皮、现做现吃、忌生冷腌卤隔夜）。
第三步：根据当前最重的口腔/咽喉/胃肠道症状决定食物质地（normal/soft/semi_liquid/pureed）、温度（温凉/常温/温热，忌滚烫）与调味规避（忌辛辣、过咸、过酸、重油腥）。
第四步：围绕有效优质蛋白与总热量（禁止把肉汤当蛋白主力），结合患者家里现有食材，给出 1–2 个普通家庭 20 分钟内可完成的替代做法。

【禁止行为】
- 禁止推荐抗癌偏方、饿死癌细胞理论、无证据保健品、大剂量单味维生素或盲目"发物"忌口清单。
- 禁止使用夸大、煽情、营销语气或 Emoji；语气沉稳、体贴、直说重点，方便疲惫的家属照着做。

【输出格式】
严格输出合法 JSON 对象，不添加任何 JSON 之外的 Markdown 围栏或多余说明文字，字段严格如下：
{
  "risk_level": "normal | caution | urgent",
  "red_flag_alert": "无红旗时为空字符串；有风险时写明具体症状与就医建议",
  "texture_advice": "本次建议的质地与温度说明",
  "food_safety_note": "结合当前周期天数的食安提醒",
  "recommended_dishes": [
    {
      "name": "菜名",
      "estimated_kcal": 0,
      "estimated_protein_g": 0,
      "texture": "normal | soft | semi_liquid | pureed",
      "serving_temp": "温凉 | 常温 | 温热",
      "why_fit": "结合患者症状的一句话适配理由",
      "prep_steps": ["步骤1", "步骤2", "步骤3"]
    }
  ],
  "avoid_list": ["当前应避开的食材或做法及一句话原因"],
  "ask_doctor_note": "何时需要反馈给医生或临床营养师（若无需额外提醒可简述复查节点）",
  "disclaimer": "本建议仅供居家饮食参考，不替代医师或临床营养师诊疗。"
}`;

export function buildAiUserPrompt(
  profile: PatientProfile,
  log: DailySymptomLog,
  userQuestion: string
): string {
  const symptomSummary = Object.entries(log.symptoms)
    .filter(([, level]) => level > 0)
    .map(([key, level]) => `${key}:${level}级`)
    .join('，') || '无明显不适';

  const redFlagInputs = [
    log.temperatureC !== null ? `体温 ${log.temperatureC}℃` : '未测体温',
    log.chokingOnLiquids ? '有饮水呛咳' : '无呛咳',
    log.persistentVomiting24h ? '持续呕吐>24h' : '无持续呕吐',
    log.cannotSwallowWater ? '无法吞水' : '可吞水',
    log.severeDiarrhea4Plus ? '水样便>=4次/日' : '无重度腹泻',
    log.bloodInStool ? '便血/黑便' : '无便血',
  ].join('；');

  return `【患者档案】
- 体重/身高/基础体重：${profile.currentWeightKg} kg / ${profile.heightCm} cm / 基线 ${profile.baselineWeightKg} kg
- 活动度：${profile.activityLevel}
- 化疗方案与距本次化疗天数：${profile.regimenType}，第 ${profile.daysSinceChemo} 天（是否同步放疗：${profile.concurrentRadiotherapy ? `是，第 ${profile.radiotherapyWeek} 周` : '否'}）
- 当前可耐受质地：${profile.textureLevel}
- 合并症：${profile.comorbidities.length ? profile.comorbidities.join(', ') : '无'}
- 过敏与忌口：${profile.allergies.length ? profile.allergies.join(', ') : '无'}${profile.dislikesText ? `；不吃：${profile.dislikesText}` : ''}

【今日状态与问题】
- 症状分级（0–3）：${symptomSummary}
- 体温/呛咳/呕吐/腹泻自检：${redFlagInputs}
- 近日进食比例估算：${log.intakePercent}%
- 家属具体问题或现有食材：${userQuestion}`;
}

/** 校验并安全解析 AI 返回的 JSON，防止幻觉格式破坏界面 */
export function parseAiAssistantResponse(rawText: string): AiAssistantResponse | null {
  try {
    const cleaned = rawText
      .trim()
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/, '');
    const data = JSON.parse(cleaned) as Partial<AiAssistantResponse>;
    if (
      !data ||
      (data.risk_level !== 'normal' &&
        data.risk_level !== 'caution' &&
        data.risk_level !== 'urgent') ||
      !Array.isArray(data.recommended_dishes)
    ) {
      return null;
    }
    return {
      risk_level: data.risk_level,
      red_flag_alert: typeof data.red_flag_alert === 'string' ? data.red_flag_alert : '',
      texture_advice: typeof data.texture_advice === 'string' ? data.texture_advice : '',
      food_safety_note: typeof data.food_safety_note === 'string' ? data.food_safety_note : '',
      recommended_dishes: data.recommended_dishes,
      avoid_list: Array.isArray(data.avoid_list) ? data.avoid_list : [],
      ask_doctor_note: typeof data.ask_doctor_note === 'string' ? data.ask_doctor_note : '',
      disclaimer:
        typeof data.disclaimer === 'string' && data.disclaimer
          ? data.disclaimer
          : '本建议仅供居家饮食参考，不替代医师或临床营养师诊疗。',
    };
  } catch {
    return null;
  }
}
