import { CheckCircle2, Info, RotateCcw, Sparkles } from 'lucide-react';
import {
  ACTIVITY_LABELS,
  ALLERGY_LABELS,
  COMORBIDITY_LABELS,
  REGIMEN_LABELS,
  TEXTURE_META,
} from '../data/constants.ts';
import { DEMO_SCENARIOS } from '../data/presets.ts';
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
  onUpdateProfile: (next: PatientProfile) => void;
  onLoadDemo: (demoId: string) => void;
  onSaveAndGoPlan: () => void;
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
  onUpdateProfile,
  onLoadDemo,
  onSaveAndGoPlan,
}: Props) {
  const targets = calculateTargets(profile);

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

  return (
    <div className="view-stack">
      <div className="page-header">
        <div>
          <h2 className="page-title">建档与基础评估</h2>
          <p className="page-desc">
            修改后即时更新热量、蛋白区间及食谱过滤规则，所有资料仅保存在本机浏览器。
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={onSaveAndGoPlan}>
          <CheckCircle2 size={16} />
          查看今日饮食规划
        </button>
      </div>

      {/* 快速切换典型示例患者 */}
      <section className="card">
        <h3 className="card-title">
          <Sparkles size={17} color="#B8743B" />
          典型场景示例（点击一键体验规则变化）
        </h3>
        <div className="choice-grid choice-grid-2">
          {DEMO_SCENARIOS.map((demo) => (
            <button
              key={demo.id}
              type="button"
              className={`choice-card ${activeDemoId === demo.id ? 'selected' : ''}`}
              onClick={() => onLoadDemo(demo.id)}
            >
              <strong style={{ fontSize: '0.9rem' }}>{demo.label}</strong>
              <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>{demo.shortDesc}</span>
            </button>
          ))}
        </div>
      </section>

      {/* 基本信息与体重 */}
      <section className="card">
        <h3 className="card-title">基础体征与活动度</h3>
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
            <label htmlFor="p-age">年龄（岁）</label>
            <input
              id="p-age"
              type="number"
              min={12}
              max={105}
              className="input num"
              value={profile.age}
              onChange={(e) => patch({ age: Number(e.target.value) || 50 })}
            />
          </div>
          <div className="field">
            <label htmlFor="p-height">身高（cm）</label>
            <input
              id="p-height"
              type="number"
              min={120}
              max={220}
              className="input num"
              value={profile.heightCm}
              onChange={(e) => patch({ heightCm: Number(e.target.value) || 168 })}
            />
          </div>
          <div className="field">
            <label htmlFor="p-weight">当前体重（kg）</label>
            <input
              id="p-weight"
              type="number"
              step="0.1"
              min={25}
              max={180}
              className="input num"
              value={profile.currentWeightKg}
              onChange={(e) => patch({ currentWeightKg: Number(e.target.value) || 60 })}
            />
          </div>
          <div className="field">
            <label htmlFor="p-base-w">化疗前基线体重（kg）</label>
            <input
              id="p-base-w"
              type="number"
              step="0.1"
              min={25}
              max={180}
              className="input num"
              value={profile.baselineWeightKg}
              onChange={(e) => patch({ baselineWeightKg: Number(e.target.value) || 60 })}
            />
          </div>
        </div>

        <div className="card-subtle" style={{ marginTop: 14 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'baseline' }}>
            <div>
              <span style={{ fontSize: '0.78rem', color: 'var(--ink-soft)' }}>当前 BMI</span>
              <div className="num" style={{ fontSize: '1.15rem', fontWeight: 700 }}>
                {targets.bmi ?? '—'} <small style={{ fontWeight: 500, color: 'var(--ink-muted)' }}>{targets.bmiLabel}</small>
              </div>
            </div>
            <div>
              <span style={{ fontSize: '0.78rem', color: 'var(--ink-soft)' }}>估算热量区间</span>
              <div className="num" style={{ fontSize: '1.15rem', fontWeight: 700 }}>
                {targets.kcalMin}–{targets.kcalMax} kcal/日
              </div>
            </div>
            <div>
              <span style={{ fontSize: '0.78rem', color: 'var(--ink-soft)' }}>估算蛋白区间</span>
              <div className="num" style={{ fontSize: '1.15rem', fontWeight: 700 }}>
                {targets.proteinMinG}–{targets.proteinMaxG} g/日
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

      {/* 化疗周期与同步放疗 */}
      <section className="card">
        <h3 className="card-title">治疗阶段与营养方式</h3>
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
            <label htmlFor="p-days">距最近一次化疗第几天</label>
            <input
              id="p-days"
              type="number"
              min={1}
              max={60}
              className="input num"
              value={profile.daysSinceChemo}
              onChange={(e) => patch({ daysSinceChemo: Math.max(1, Number(e.target.value) || 1) })}
            />
            <small>第 1–3 天偏重恶心应对；第 7–14 天自动启用骨髓抑制严格食安过滤。</small>
          </div>
        </div>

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
                onChange={(e) => patch({ radiotherapyWeek: Math.max(1, Number(e.target.value) || 1) })}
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

      {/* 当前吞咽与食物质地等级 */}
      <section className="card">
        <h3 className="card-title">平时可顺利咽下的食物质地</h3>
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

      {/* 合并症与过敏源 */}
      <section className="card">
        <h3 className="card-title">合并症与过敏 / 忌口</h3>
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
          {targets.comorbidityWarnings.length > 0 && (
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

        <div style={{ marginTop: 18, display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between' }}>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => onLoadDemo(DEMO_SCENARIOS[0].id)}
          >
            <RotateCcw size={14} />
            恢复默认示例档案
          </button>
          <button type="button" className="btn btn-primary" onClick={onSaveAndGoPlan}>
            <CheckCircle2 size={16} />
            确认档案并查看今日饮食
          </button>
        </div>
      </section>
    </div>
  );
}
