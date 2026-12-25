import { useRef, useState } from 'react';
import { CheckCircle2, Info, RotateCw, Sparkles, Trash2 } from 'lucide-react';
import {
  ACTIVITY_LABELS,
  ALLERGY_LABELS,
  COMORBIDITY_LABELS,
  REGIMEN_LABELS,
  TEXTURE_META,
} from '../data/constants.ts';
import { DEMO_SCENARIOS, getTodayDateString, isProfileComplete } from '../data/presets.ts';
import {
  computeDaysSinceChemo,
  deriveChemoDateFromDay,
} from '../engine/dateArchive.ts';
import { calculateTargets } from '../engine/nutritionEngine.ts';
import type {
  ActivityLevel,
  AllergyKey,
  Comorbidity,
  PatientProfile,
  RegimenType,
  TextureLevel,
} from '../types.ts';
import { TextureIcon } from './TextureIcon.tsx';

interface Props {
  profile: PatientProfile;
  activeDemoId: string | null;
  hasCompletedOnboarding: boolean;
  onUpdateProfile: (next: PatientProfile) => void;
  onLoadDemo: (demoId: string) => void;
  onClearDemo: () => void;
  onResetAllData: () => void;
  onStartNewCycle: () => void;
  onCompleteOnboarding: (profile: PatientProfile) => void;
}

const ALLERGY_ORDER: AllergyKey[] = [
  'egg',
  'dairy',
  'seafood',
  'soy',
  'peanut',
  'gluten',
  'poultry',
];

const COMORBIDITY_ORDER: Comorbidity[] = [
  'diabetes',
  'ckd',
  'gout',
  'liver_disease',
  'hypertension',
];

const TEXTURE_ORDER: TextureLevel[] = ['normal', 'soft', 'semi_liquid', 'pureed'];

export function ProfileView({
  profile,
  activeDemoId,
  hasCompletedOnboarding,
  onUpdateProfile,
  onLoadDemo,
  onClearDemo,
  onResetAllData,
  onStartNewCycle,
  onCompleteOnboarding,
}: Props) {
  const [showValidation, setShowValidation] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmNewCycle, setConfirmNewCycle] = useState(false);
  const demoSectionRef = useRef<HTMLElement | null>(null);
  const formTopRef = useRef<HTMLElement | null>(null);
  const todayIso = getTodayDateString();

  const hasValidBody =
    profile.heightCm >= 120 &&
    profile.heightCm <= 220 &&
    profile.currentWeightKg >= 25 &&
    profile.currentWeightKg <= 180;
  const targets = hasValidBody ? calculateTargets(profile) : null;
  const validDays = profile.daysSinceChemo >= 1 && profile.daysSinceChemo <= 90;
  const heightInvalid = showValidation && !(profile.heightCm >= 120 && profile.heightCm <= 220);
  const weightInvalid = showValidation && !(profile.currentWeightKg >= 25 && profile.currentWeightKg <= 180);
  const daysInvalid = showValidation && !validDays;

  const patch = (partial: Partial<PatientProfile>) => {
    onUpdateProfile({
      ...profile,
      ...partial,
      updatedAt: new Date().toISOString().slice(0, 10),
    });
  };

  const toggleComorbidity = (key: Comorbidity) => {
    const exists = profile.comorbidities.includes(key);
    patch({
      comorbidities: exists
        ? profile.comorbidities.filter((k) => k !== key)
        : [...profile.comorbidities, key],
    });
  };

  const toggleAllergy = (key: AllergyKey) => {
    const exists = profile.allergies.includes(key);
    patch({
      allergies: exists
        ? profile.allergies.filter((k) => k !== key)
        : [...profile.allergies, key],
    });
  };

  const handleSubmitProfile = () => {
    if (!isProfileComplete(profile)) {
      setShowValidation(true);
      formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    setShowValidation(false);
    const normalized: PatientProfile = {
      ...profile,
      baselineWeightKg:
        profile.baselineWeightKg >= 25 && profile.baselineWeightKg <= 180
          ? profile.baselineWeightKg
          : profile.currentWeightKg,
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    onCompleteOnboarding(normalized);
  };

  const parseNumInput = (raw: string): number => {
    if (raw.trim() === '') return 0;
    const n = Number(raw);
    return Number.isFinite(n) ? n : 0;
  };

  return (
    <div className="view-stack">
      <div className="page-header">
        <div>
          <h2 className="page-title">
            {hasCompletedOnboarding ? '我的建档与评估' : '建档与基础评估'}
          </h2>
          <p className="page-desc">
            填写身高、当前体重与化疗天数即可生成个体化饮食方案，所有资料仅保存在本机浏览器。
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={handleSubmitProfile}>
          <CheckCircle2 size={16} />
          {hasCompletedOnboarding ? '保存并查看今日饮食' : '完成建档，生成今日方案'}
        </button>
      </div>

      {/* 首次访问引导卡 */}
      {!hasCompletedOnboarding && !activeDemoId && (
        <section className="welcome-card">
          <div>
            <h3>先花 1 分钟完成基础建档</h3>
            <p>
              填好带红星（*）的三项必填信息后，系统会依据 CSCO/CACA 与 ESPEN 指南为您估算热量与蛋白区间，并按症状和化疗周期自动排餐。
            </p>
          </div>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => demoSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
          >
            <Sparkles size={14} />
            不想先填？看示例案例
          </button>
        </section>
      )}

      {/* 第一步：基本信息与体重 */}
      <section className="card" ref={formTopRef}>
        <h3 className="card-title">1. 基础体征与活动度</h3>
        <div className="form-grid form-grid-3">
          <div className="field">
            <label htmlFor="p-name">称呼（选填）</label>
            <input
              id="p-name"
              className="input"
              value={profile.name}
              onChange={(e) => patch({ name: e.target.value })}
              placeholder="如：林先生"
            />
          </div>
          <div className="field">
            <label htmlFor="p-sex">性别</label>
            <select
              id="p-sex"
              className="select"
              value={profile.sex}
              onChange={(e) => patch({ sex: e.target.value as 'male' | 'female' })}
            >
              <option value="male">男</option>
              <option value="female">女</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="p-age">年龄（岁，选填）</label>
            <input
              id="p-age"
              type="number"
              min={12}
              max={105}
              className="input num"
              placeholder="如：52"
              value={profile.age > 0 ? profile.age : ''}
              onChange={(e) => patch({ age: parseNumInput(e.target.value) })}
            />
          </div>
          <div className="field">
            <label htmlFor="p-height">
              身高（cm）<span className="req-mark">*</span>
            </label>
            <input
              id="p-height"
              type="number"
              min={120}
              max={220}
              className={`input num ${heightInvalid ? 'input-error' : ''}`}
              placeholder="如：168"
              value={profile.heightCm > 0 ? profile.heightCm : ''}
              onChange={(e) => patch({ heightCm: parseNumInput(e.target.value) })}
            />
            {heightInvalid && <span className="field-error">请输入 120–220 cm 的有效身高</span>}
          </div>
          <div className="field">
            <label htmlFor="p-weight">
              当前体重（kg）<span className="req-mark">*</span>
            </label>
            <input
              id="p-weight"
              type="number"
              step="0.1"
              min={25}
              max={180}
              className={`input num ${weightInvalid ? 'input-error' : ''}`}
              placeholder="如：60.0"
              value={profile.currentWeightKg > 0 ? profile.currentWeightKg : ''}
              onChange={(e) => patch({ currentWeightKg: parseNumInput(e.target.value) })}
            />
            {weightInvalid && <span className="field-error">请输入 25–180 kg 的有效体重</span>}
          </div>
          <div className="field">
            <label htmlFor="p-base-w">化疗前基线体重（kg，选填）</label>
            <input
              id="p-base-w"
              type="number"
              step="0.1"
              min={25}
              max={180}
              className="input num"
              placeholder="留空则默认同当前体重"
              value={profile.baselineWeightKg > 0 ? profile.baselineWeightKg : ''}
              onChange={(e) => patch({ baselineWeightKg: parseNumInput(e.target.value) })}
            />
          </div>
        </div>

        <div className="card-subtle" style={{ marginTop: 14 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'baseline' }}>
            <div>
              <span style={{ fontSize: '0.78rem', color: 'var(--ink-soft)' }}>当前 BMI</span>
              <div className="num" style={{ fontSize: '1.15rem', fontWeight: 700 }}>
                {targets ? (
                  <>
                    {targets.bmi ?? '—'}{' '}
                    <small style={{ fontWeight: 500, color: 'var(--ink-muted)' }}>{targets.bmiLabel}</small>
                  </>
                ) : (
                  <small style={{ fontWeight: 500, color: 'var(--ink-soft)' }}>填完身高与体重后自动计算</small>
                )}
              </div>
            </div>
            <div>
              <span style={{ fontSize: '0.78rem', color: 'var(--ink-soft)' }}>估算热量区间</span>
              <div className="num" style={{ fontSize: '1.15rem', fontWeight: 700 }}>
                {targets ? `${targets.kcalMin}–${targets.kcalMax} kcal/日` : '—'}
              </div>
            </div>
            <div>
              <span style={{ fontSize: '0.78rem', color: 'var(--ink-soft)' }}>估算蛋白区间</span>
              <div className="num" style={{ fontSize: '1.15rem', fontWeight: 700 }}>
                {targets ? `${targets.proteinMinG}–${targets.proteinMaxG} g/日` : '—'}
              </div>
            </div>
          </div>
        </div>

        <div style={{ marginTop: 14 }}>
          <p className="section-label">日常活动度</p>
          <div className="choice-grid choice-grid-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
            {(['bedrest', 'light', 'active'] as ActivityLevel[]).map((level) => (
              <button
                key={level}
                type="button"
                className={`choice-card ${profile.activityLevel === level ? 'selected' : ''}`}
                onClick={() => patch({ activityLevel: level })}
              >
                <strong>{ACTIVITY_LABELS[level].label}</strong>
                <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                  {ACTIVITY_LABELS[level].desc}
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 第二步：化疗周期与同步放疗 */}
      <section className="card">
        <h3 className="card-title">2. 治疗阶段与营养方式</h3>
        <div className="form-grid form-grid-2">
          <div className="field">
            <label htmlFor="p-regimen">化疗方案类型</label>
            <select
              id="p-regimen"
              className="select"
              value={profile.regimenType}
              onChange={(e) => patch({ regimenType: e.target.value as RegimenType })}
            >
              {Object.entries(REGIMEN_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="p-cycle">当前化疗周期序号</label>
            <input
              id="p-cycle"
              type="number"
              min={1}
              max={30}
              className="input num"
              value={profile.chemoCycleNumber || 1}
              onChange={(e) =>
                patch({ chemoCycleNumber: Math.max(1, parseNumInput(e.target.value) || 1) })
              }
            />
          </div>
        </div>

        <div className="form-grid form-grid-2" style={{ marginTop: 14 }}>
          <div className="field">
            <label htmlFor="p-chemo-date">
              最近一次化疗开始日期<span className="req-mark">*</span>
            </label>
            <input
              id="p-chemo-date"
              type="date"
              max={todayIso}
              className="input num"
              value={profile.lastChemoDate || deriveChemoDateFromDay(profile.daysSinceChemo, todayIso)}
              onChange={(e) => {
                const dateVal = e.target.value;
                if (!dateVal) return;
                patch({
                  lastChemoDate: dateVal,
                  daysSinceChemo: computeDaysSinceChemo(dateVal, todayIso),
                });
              }}
            />
            <small>选定日期后，今后每天打开会自动 +1 天并归档昨日记录。</small>
          </div>
          <div className="field">
            <label htmlFor="p-days">
              距最近一次化疗第几天（自动换算，可微调）<span className="req-mark">*</span>
            </label>
            <input
              id="p-days"
              type="number"
              min={1}
              max={90}
              className={`input num ${daysInvalid ? 'input-error' : ''}`}
              placeholder="如：10"
              value={profile.daysSinceChemo > 0 ? profile.daysSinceChemo : ''}
              onChange={(e) => {
                const day = parseNumInput(e.target.value);
                patch({
                  daysSinceChemo: day,
                  lastChemoDate: day >= 1 ? deriveChemoDateFromDay(day, todayIso) : profile.lastChemoDate,
                });
              }}
            />
            {daysInvalid ? (
              <span className="field-error">请输入 1–90 之间的天数</span>
            ) : (
              <small>第 1–3 天偏重恶心应对；第 7–14 天自动切入骨髓抑制食安期。</small>
            )}
          </div>
        </div>

        {hasCompletedOnboarding && !activeDemoId && (
          <div className="card-subtle" style={{ marginTop: 14, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <span style={{ fontSize: '0.83rem', color: 'var(--ink-muted)' }}>
              开始下一次化疗时可点右侧按钮，周期号自动 +1 并从第 1 天重新计算，所有历史日期记录完整保留。
            </span>
            {confirmNewCycle ? (
              <span className="confirm-bar">
                <span>确认从今天开始第 {(profile.chemoCycleNumber || 1) + 1} 周期？</span>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  style={{ minHeight: 32, padding: '0 10px' }}
                  onClick={() => {
                    setConfirmNewCycle(false);
                    onStartNewCycle();
                  }}
                >
                  确认
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ minHeight: 32, padding: '0 10px' }}
                  onClick={() => setConfirmNewCycle(false)}
                >
                  取消
                </button>
              </span>
            ) : (
              <button
                type="button"
                className="btn btn-sm btn-soft"
                onClick={() => setConfirmNewCycle(true)}
              >
                <RotateCw size={14} />
                新一周期化疗从今天开始
              </button>
            )}
          </div>
        )}

        <div className="form-grid form-grid-2" style={{ marginTop: 14 }}>
          <div className="field">
            <label>是否正在同步放疗</label>
            <div className="chip-wrap">
              <button
                type="button"
                className={`chip-btn ${profile.concurrentRadiotherapy ? 'selected' : ''}`}
                onClick={() => patch({ concurrentRadiotherapy: true, radiotherapyWeek: profile.radiotherapyWeek || 1 })}
              >
                是，同步放化疗中
              </button>
              <button
                type="button"
                className={`chip-btn ${!profile.concurrentRadiotherapy ? 'selected' : ''}`}
                onClick={() => patch({ concurrentRadiotherapy: false, radiotherapyWeek: 0 })}
              >
                否 / 放疗已结束或未开始
              </button>
            </div>
          </div>
          {profile.concurrentRadiotherapy && (
            <div className="field">
              <label htmlFor="p-rt-week">当前放疗第几周（共 6–7 周常见）</label>
              <input
                id="p-rt-week"
                type="number"
                min={1}
                max={10}
                className="input num"
                value={profile.radiotherapyWeek || 1}
                onChange={(e) => patch({ radiotherapyWeek: Math.max(1, parseNumInput(e.target.value) || 1) })}
              />
            </div>
          )}
        </div>

        <div className="field" style={{ marginTop: 14 }}>
          <label>当前营养补充方式</label>
          <div className="chip-wrap">
            {[
              { id: 'none', label: '纯经口日常饮食' },
              { id: 'ons', label: '配合口服营养补充（ONS）' },
              { id: 'tube', label: '已置鼻胃管 / 鼻肠管' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                className={`chip-btn ${profile.usingOnsOrTube === item.id ? 'selected' : ''}`}
                onClick={() => patch({ usingOnsOrTube: item.id as PatientProfile['usingOnsOrTube'] })}
              >
                {item.label}
              </button>
            ))}
          </div>
          {profile.usingOnsOrTube === 'tube' && (
            <small style={{ color: 'var(--warn)' }}>
              提示：管饲配方、滴速与冲管请严格遵循院内营养科/护士指导，本应用食谱仅作可耐受时的辅助参考。
            </small>
          )}
        </div>
      </section>

      {/* 第三步：当前吞咽与食物质地等级 */}
      <section className="card">
        <h3 className="card-title">3. 平时可顺利咽下的食物质地</h3>
        <p className="page-desc" style={{ marginBottom: 12 }}>
          若某天口腔溃疡加重或吞咽痛升级，系统会在“今日症状”中自动临时再降一档保护黏膜。
        </p>
        <div className="choice-grid choice-grid-4">
          {TEXTURE_ORDER.map((tex) => {
            const meta = TEXTURE_META[tex];
            return (
              <button
                key={tex}
                type="button"
                className={`choice-card ${profile.textureLevel === tex ? 'selected' : ''}`}
                onClick={() => patch({ textureLevel: tex })}
              >
                <TextureIcon texture={tex} />
                <strong style={{ fontSize: '0.9rem' }}>{meta.short}</strong>
                <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', lineHeight: 1.4 }}>
                  {meta.desc}
                </span>
                <span style={{ fontSize: '0.74rem', color: 'var(--primary)' }}>
                  例：{meta.example}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 第四步：合并症与过敏源 */}
      <section className="card">
        <h3 className="card-title">4. 合并症与过敏 / 忌口</h3>
        <div className="field">
          <label>常见合并症（勾选后自动调整保守安全规则）</label>
          <div className="chip-wrap">
            {COMORBIDITY_ORDER.map((key) => (
              <button
                key={key}
                type="button"
                className={`chip-btn ${profile.comorbidities.includes(key) ? 'selected-warn' : ''}`}
                onClick={() => toggleComorbidity(key)}
              >
                {COMORBIDITY_LABELS[key].label}
              </button>
            ))}
          </div>
          {targets && targets.comorbidityWarnings.length > 0 && (
            <div className="card-subtle" style={{ marginTop: 10 }}>
              {targets.comorbidityWarnings.map((w, i) => (
                <p key={i} style={{ margin: i === 0 ? 0 : '6px 0 0', fontSize: '0.82rem', color: 'var(--warn)', display: 'flex', gap: 6 }}>
                  <Info size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>{w}</span>
                </p>
              ))}
              {profile.comorbidities.includes('ckd') && (
                <label style={{ marginTop: 10, display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: '0.83rem' }}>
                  <input
                    type="checkbox"
                    checked={profile.clinicianConfirmedTargets}
                    onChange={(e) => patch({ clinicianConfirmedTargets: e.target.checked })}
                  />
                  主管医师/营养师已针对肾功能为我核定具体蛋白目标
                </label>
              )}
            </div>
          )}
        </div>

        <div className="field" style={{ marginTop: 16 }}>
          <label>明确过敏食材（硬过滤，绝不推荐）</label>
          <div className="chip-wrap">
            {ALLERGY_ORDER.map((key) => (
              <button
                key={key}
                type="button"
                className={`chip-btn ${profile.allergies.includes(key) ? 'selected-urgent' : ''}`}
                onClick={() => toggleAllergy(key)}
              >
                {ALLERGY_LABELS[key]}
              </button>
            ))}
          </div>
        </div>

        <div className="field" style={{ marginTop: 16 }}>
          <label htmlFor="p-dislikes">其他不爱吃或闻了反胃的食材（逗号或空格隔开）</label>
          <input
            id="p-dislikes"
            className="input"
            value={profile.dislikesText}
            onChange={(e) => patch({ dislikesText: e.target.value })}
            placeholder="例如：香菜、韭菜、三文鱼"
          />
        </div>

        <div style={{ marginTop: 20, display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            {activeDemoId ? (
              <button type="button" className="btn btn-sm btn-accent" onClick={onClearDemo}>
                <Trash2 size={14} />
                一键清除示例案例
              </button>
            ) : confirmReset ? (
              <span className="confirm-bar">
                <span>确认清空全部本地档案与记录？</span>
                <button
                  type="button"
                  className="btn btn-sm btn-urgent"
                  style={{ minHeight: 32, padding: '0 10px' }}
                  onClick={() => {
                    setConfirmReset(false);
                    setShowValidation(false);
                    onResetAllData();
                  }}
                >
                  确认清空
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ minHeight: 32, padding: '0 10px' }}
                  onClick={() => setConfirmReset(false)}
                >
                  取消
                </button>
              </span>
            ) : (
              <button type="button" className="btn btn-sm" onClick={() => setConfirmReset(true)}>
                <Trash2 size={14} />
                清空本地数据重新建档
              </button>
            )}
          </div>

          <button type="button" className="btn btn-primary" onClick={handleSubmitProfile}>
            <CheckCircle2 size={16} />
            {hasCompletedOnboarding ? '保存并查看今日饮食' : '完成建档，生成今日方案'}
          </button>
        </div>
      </section>

      {/* 典型示例案例（次级体验区，支持一键载入与一键清除） */}
      <section className="card" ref={demoSectionRef}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 10 }}>
          <h3 className="card-title" style={{ margin: 0 }}>
            <Sparkles size={17} color="#B8743B" />
            典型场景示例（仅供参考体验，不会覆盖云端）
          </h3>
          {activeDemoId && (
            <button type="button" className="btn btn-sm btn-accent" onClick={onClearDemo}>
              <Trash2 size={14} />
              一键清除当前示例
            </button>
          )}
        </div>
        <div className="choice-grid choice-grid-2">
          {DEMO_SCENARIOS.map((demo) => (
            <button
              key={demo.id}
              type="button"
              className={`choice-card ${activeDemoId === demo.id ? 'selected' : ''}`}
              onClick={() => {
                setShowValidation(false);
                onLoadDemo(demo.id);
              }}
            >
              <strong style={{ fontSize: '0.9rem' }}>{demo.label}</strong>
              <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>{demo.shortDesc}</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
