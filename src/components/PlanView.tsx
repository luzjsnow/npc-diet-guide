import { useState } from 'react';
import {
  Activity,
  Check,
  ChevronDown,
  ChevronUp,
  Info,
  RefreshCw,
  Repeat2,
  ShieldCheck,
  Thermometer,
  Utensils,
  X,
} from 'lucide-react';
import {
  SERVING_TEMP_SHORT,
  TEXTURE_META,
} from '../data/constants.ts';
import { calculateLoggedTotals } from '../engine/nutritionEngine.ts';
import type {
  DailyPlan,
  MealCheckStatus,
  MealSlot,
  PlannedMeal,
  RedFlagAlert,
} from '../types.ts';
import { RedFlagBanner } from './RedFlagBanner.tsx';

interface Props {
  plan: DailyPlan;
  checks: Partial<Record<MealSlot, MealCheckStatus>> | undefined;
  onSetMealCheck: (slot: MealSlot, status: MealCheckStatus) => void;
  onSwapMeal: (slot: MealSlot, recipeId: string) => void;
  onRefreshPlan: () => void;
  onGoSymptoms: () => void;
  onGoTrend: () => void;
  onOpenChecklist: (alert: RedFlagAlert) => void;
}

export function PlanView({
  plan,
  checks,
  onSetMealCheck,
  onSwapMeal,
  onRefreshPlan,
  onGoSymptoms,
  onGoTrend,
  onOpenChecklist,
}: Props) {
  const [showRationale, setShowRationale] = useState(false);
  const [expandedPrep, setExpandedPrep] = useState<Record<string, boolean>>({
    breakfast: true,
  });
  const [swapModalMeal, setSwapModalMeal] = useState<PlannedMeal | null>(null);

  const logged = calculateLoggedTotals(plan, checks);
  const kcalPct = Math.min(100, Math.round((logged.kcal / Math.max(1, plan.targets.kcalMid)) * 100));
  const proteinPct = Math.min(
    100,
    Math.round((logged.proteinG / Math.max(1, plan.targets.proteinMidG)) * 100)
  );
  const isStrictSafety = plan.phase.foodSafetyPriority === 'strict';

  const togglePrep = (slot: string) => {
    setExpandedPrep((prev) => ({ ...prev, [slot]: !prev[slot] }));
  };

  return (
    <div className="view-stack">
      {/* 红旗预警置顶，不被任何折叠或食谱遮盖 */}
      <RedFlagBanner alerts={plan.redFlags} onOpenChecklist={onOpenChecklist} />

      {/* 顶部紧凑状态带 */}
      <div className="status-strip">
        <div className="status-left">
          <span className={`tag ${isStrictSafety ? 'tag-warn' : 'tag-primary'}`}>
            <ShieldCheck size={13} />
            {plan.phase.dayRangeLabel}
          </span>
          <span className="num" style={{ fontSize: '0.84rem', color: 'var(--ink-soft)' }}>
            {plan.date}
          </span>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn btn-sm" onClick={onRefreshPlan}>
            <RefreshCw size={14} />
            换一套推荐
          </button>
          <button type="button" className="btn btn-sm btn-soft" onClick={onGoSymptoms}>
            <Activity size={14} />
            更新症状
          </button>
        </div>
      </div>

      {/* 今日营养目标卡 */}
      <section className="card">
        <div className="target-grid">
          <div className="metric-block">
            <div className="metric-head">
              <span className="metric-name">今日热量参考（已打卡 / 目标区间）</span>
              <span className="metric-val">
                {logged.kcal}
                <small>/ {plan.targets.kcalMin}–{plan.targets.kcalMax} kcal</small>
              </span>
            </div>
            <div className="progress-track" role="progressbar" aria-valuenow={kcalPct} aria-valuemin={0} aria-valuemax={100}>
              <div className="progress-fill" style={{ width: `${kcalPct}%` }} />
            </div>
            <div className="progress-foot">
              <span className="num">本套排餐合计约 {plan.totalPlannedKcal} kcal</span>
              <span className="num">{kcalPct}%</span>
            </div>
          </div>

          <div className="metric-block">
            <div className="metric-head">
              <span className="metric-name">今日蛋白质参考（已打卡 / 目标区间）</span>
              <span className="metric-val">
                {logged.proteinG}
                <small>/ {plan.targets.proteinMinG}–{plan.targets.proteinMaxG} g</small>
              </span>
            </div>
            <div className="progress-track" role="progressbar" aria-valuenow={proteinPct} aria-valuemin={0} aria-valuemax={100}>
              <div className="progress-fill accent" style={{ width: `${proteinPct}%` }} />
            </div>
            <div className="progress-foot">
              <span className="num">本套排餐合计约 {plan.totalPlannedProteinG} g</span>
              <span className="num">{proteinPct}%</span>
            </div>
          </div>
        </div>

        <div style={{ marginTop: 12, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <button
            type="button"
            className="btn btn-sm"
            style={{ border: 'none', background: 'transparent', padding: '0 4px', color: 'var(--primary)', minHeight: 32 }}
            onClick={() => setShowRationale((v) => !v)}
          >
            <Info size={14} />
            计算依据与参考范围说明
            {showRationale ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
          <span className="num" style={{ fontSize: '0.78rem', color: 'var(--ink-soft)' }}>
            已记录 {logged.checkedCount} / {plan.meals.length} 餐（家用估算值，仅作参考）
          </span>
        </div>

        {showRationale && (
          <div className="card-subtle" style={{ marginTop: 10 }}>
            <p style={{ margin: '0 0 6px', fontSize: '0.82rem', fontWeight: 700 }}>
              当前区间按 {plan.targets.kcalPerKgRange} kcal/(kg·d) 与 {plan.targets.proteinPerKgRange} g/(kg·d) 估算（BMI {plan.targets.bmi ?? '—'} · {plan.targets.bmiLabel}）
            </p>
            <ul className="plain-list">
              {plan.targets.rationale.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
              {plan.targets.comorbidityWarnings.map((line, i) => (
                <li key={`c-${i}`} style={{ color: 'var(--warn)', fontWeight: 600 }}>
                  {line}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* 四栏核心饮食指引条 */}
      <section className={`pillars-bar ${isStrictSafety ? 'strict' : ''}`} aria-label="今日饮食四项约束">
        <div className="pillar-item">
          <span className="pillar-k">
            <Utensils size={13} />
            食物质地
          </span>
          <span className="pillar-v">{TEXTURE_META[plan.effectiveTexture].short}</span>
        </div>
        <div className="pillar-item">
          <span className="pillar-k">
            <Thermometer size={13} />
            推荐温度
          </span>
          <span className="pillar-v">{plan.tempAdvice}</span>
        </div>
        <div className="pillar-item">
          <span className="pillar-k">
            <Info size={13} />
            调味原则
          </span>
          <span className="pillar-v">{plan.seasoningAdvice}</span>
        </div>
        <div className="pillar-item">
          <span className="pillar-k">
            <ShieldCheck size={13} />
            食安底线
          </span>
          <span className="pillar-v">{plan.foodSafetyNotice}</span>
        </div>
      </section>

      {/* ONS / 营养科评估提醒 */}
      {plan.needsOnsReview && (
        <div className="card-subtle" style={{ borderColor: 'var(--accent-border)', background: 'var(--accent-soft)', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <span style={{ fontSize: '0.85rem', color: '#78451a', flex: '1 1 260px' }}>
            <strong>营养评估提示：</strong>
            {plan.onsReviewReason}
          </span>
          <button type="button" className="btn btn-sm btn-accent" onClick={onGoTrend}>
            生成复诊沟通摘要
          </button>
        </div>
      )}

      {/* 质地自动调整说明 */}
      <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
        质地判定：{plan.textureNotice}
      </p>

      {/* 分餐列表（5–6 餐） */}
      <section className="meals-grid" aria-label="今日分餐食谱">
        {plan.meals.map((meal) => {
          const status: MealCheckStatus = checks?.[meal.slot] || 'none';
          const isOpen = !!expandedPrep[meal.slot];
          return (
            <article
              key={meal.slot}
              className={`meal-card ${status === 'full' ? 'checked-full' : status === 'half' ? 'checked-half' : ''}`}
            >
              <div className="meal-head">
                <div>
                  <div className="meal-slot-meta">
                    <span className="meal-slot-name">{meal.slotLabel}</span>
                    <span className="num">{meal.timeHint}</span>
                    <span className="num">{meal.recipe.prepMinutes} 分钟</span>
                  </div>
                  <h3 className="meal-name">{meal.recipe.name}</h3>
                </div>
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ minHeight: 34, padding: '0 10px', flexShrink: 0 }}
                  onClick={() => setSwapModalMeal(meal)}
                >
                  <Repeat2 size={13} />
                  换一道
                </button>
              </div>

              <div className="meal-stats">
                <span className="tag tag-neutral num">{meal.recipe.kcal} kcal</span>
                <span className="tag tag-primary num">蛋白 {meal.recipe.proteinG} g</span>
                <span className="tag tag-neutral">{TEXTURE_META[plan.effectiveTexture].short}</span>
                <span className="tag tag-neutral">{SERVING_TEMP_SHORT[meal.recommendedTemp]}</span>
                {meal.recipe.omega3Rich && <span className="tag tag-accent">含 ω-3 鱼脂</span>}
              </div>

              <p className="meal-why">{meal.whyRecommended}</p>

              {meal.recipe.brothNote && (
                <div className="meal-broth-note">
                  <strong>误区提醒：</strong>
                  {meal.recipe.brothNote}
                </div>
              )}

              <div className="meal-actions">
                <div className="check-group" role="group" aria-label={`${meal.slotLabel}打卡`}>
                  <button
                    type="button"
                    className={`check-pill ${status === 'full' ? 'active-full' : ''}`}
                    onClick={() => onSetMealCheck(meal.slot, status === 'full' ? 'none' : 'full')}
                  >
                    <Check size={13} />
                    已吃
                  </button>
                  <button
                    type="button"
                    className={`check-pill ${status === 'half' ? 'active-half' : ''}`}
                    onClick={() => onSetMealCheck(meal.slot, status === 'half' ? 'none' : 'half')}
                  >
                    吃一半
                  </button>
                </div>

                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ border: 'none', background: 'transparent', padding: '0 4px', color: 'var(--ink-muted)', minHeight: 34 }}
                  onClick={() => togglePrep(meal.slot)}
                >
                  家属做法与改造
                  {isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </button>
              </div>

              {isOpen && (
                <div className="prep-drawer">
                  <div>
                    <strong style={{ color: 'var(--primary)' }}>当前质地改造要点：</strong>
                    {meal.adaptationNote}
                  </div>
                  <ol className="prep-steps">
                    {meal.recipe.prepSteps.map((step, idx) => (
                      <li key={idx}>{step}</li>
                    ))}
                  </ol>
                  <div style={{ fontSize: '0.78rem', color: 'var(--ink-soft)' }}>
                    主要食材：{meal.recipe.ingredients.map((i) => `${i.name} ${i.amount}`).join('、')}
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </section>

      {/* 今日避雷与误区贴士 */}
      <section className="tips-two-col">
        <div className="card">
          <h3 className="card-title" style={{ color: 'var(--urgent)' }}>
            今日优先避开
          </h3>
          <ul className="plain-list">
            {plan.avoidHighlights.map((item, i) => (
              <li key={i}>
                <strong style={{ color: 'var(--ink)' }}>{item.title}</strong>：{item.reason}
              </li>
            ))}
          </ul>
        </div>
        <div className="card">
          <h3 className="card-title" style={{ color: 'var(--primary)' }}>
            误区澄清与口腔护理
          </h3>
          <ul className="plain-list">
            {plan.mythAndCareTips.map((tip, i) => (
              <li key={i}>{tip}</li>
            ))}
            <li>
              <strong>饮水策略：</strong>
              {plan.phase.hydrationTip}
            </li>
          </ul>
        </div>
      </section>

      {/* 换菜弹窗 */}
      {swapModalMeal && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`替换${swapModalMeal.slotLabel}菜品`}
          onClick={() => setSwapModalMeal(null)}
        >
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.08rem' }}>
                  替换「{swapModalMeal.slotLabel}」菜品
                </h3>
                <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: 'var(--ink-soft)' }}>
                  仅展示已通过过敏、食安、合并症及当前质地过滤的等价安全候选
                </p>
              </div>
              <button
                type="button"
                className="btn btn-sm"
                style={{ padding: '0 8px' }}
                onClick={() => setSwapModalMeal(null)}
                aria-label="关闭"
              >
                <X size={16} />
              </button>
            </div>

            {swapModalMeal.swapCandidates.length === 0 ? (
              <p className="card-subtle" style={{ margin: 0, fontSize: '0.86rem' }}>
                在当前多重限制条件下，该餐次暂无其他可自动替换的家庭食谱。建议联系临床营养师评估定制配方或 ONS 制剂。
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {swapModalMeal.swapCandidates.map((cand) => (
                  <button
                    key={cand.id}
                    type="button"
                    className="choice-card"
                    onClick={() => {
                      onSwapMeal(swapModalMeal.slot, cand.id);
                      setSwapModalMeal(null);
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, width: '100%' }}>
                      <strong style={{ fontSize: '0.96rem' }}>{cand.name}</strong>
                      <span className="num" style={{ fontSize: '0.8rem', color: 'var(--primary)', fontWeight: 700 }}>
                        蛋白 {cand.proteinG}g · {cand.kcal} kcal
                      </span>
                    </div>
                    <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>{cand.whyShort}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
