import { useMemo } from 'react';
import { Copy, Printer } from 'lucide-react';
import { DOCTOR_VISIT_QUESTIONS } from '../data/constants.ts';
import {
  calculateLoggedTotals,
  generateVisitSummaryText,
} from '../engine/nutritionEngine.ts';
import type {
  DailyPlan,
  DailySymptomLog,
  MealCheckStatus,
  MealSlot,
  PatientProfile,
  WeightTrendRecord,
} from '../types.ts';

interface Props {
  profile: PatientProfile;
  todayLog: DailySymptomLog;
  history: WeightTrendRecord[];
  plan: DailyPlan;
  todayChecks: Partial<Record<MealSlot, MealCheckStatus>> | undefined;
  checkedQuestions: Record<string, boolean>;
  onToggleQuestion: (id: string) => void;
  onNotify: (msg: string) => void;
}

export function TrendView({
  profile,
  todayLog,
  history,
  plan,
  todayChecks,
  checkedQuestions,
  onToggleQuestion,
  onNotify,
}: Props) {
  const loggedToday = calculateLoggedTotals(plan, todayChecks);

  const series = useMemo(() => {
    const base = [...history].sort((a, b) => a.date.localeCompare(b.date)).slice(-7);
    if (base.length === 0) return [];
    const lastIdx = base.length - 1;
    return base.map((item, idx) =>
      idx === lastIdx
        ? {
            ...item,
            weightKg: todayLog.todayWeightKg ?? profile.currentWeightKg,
            intakePercent: todayLog.intakePercent,
            proteinLoggedG: loggedToday.proteinG || item.proteinLoggedG,
            kcalLogged: loggedToday.kcal || item.kcalLogged,
            hadRedFlag: plan.redFlags.length > 0 || item.hadRedFlag,
          }
        : item
    );
  }, [history, todayLog, profile.currentWeightKg, loggedToday, plan.redFlags.length]);

  const fallbackW = todayLog.todayWeightKg ?? profile.currentWeightKg;
  const startW = series.length >= 2 ? series[0].weightKg : profile.baselineWeightKg || fallbackW;
  const endW = fallbackW;
  const diffW = startW > 0 ? endW - startW : 0;
  const pctW = startW > 0 ? (diffW / startW) * 100 : 0;
  const avgIntake = series.length
    ? Math.round(series.reduce((s, r) => s + r.intakePercent, 0) / series.length)
    : todayLog.intakePercent;
  const redFlagDays = series.filter((r) => r.hadRedFlag).length;

  const selectedQuestionTexts = DOCTOR_VISIT_QUESTIONS.filter(
    (q) => checkedQuestions[q.id] ?? true
  ).map((q) => q.text);

  const summaryText = useMemo(
    () => generateVisitSummaryText(profile, todayLog, series, plan, selectedQuestionTexts),
    [profile, todayLog, series, plan, selectedQuestionTexts]
  );

  // 体重 SVG 折线几何计算（防空数组 NaN）
  const weightValues = series.map((s) => s.weightKg);
  const wRef = startW > 0 ? startW : Math.max(1, endW);
  const wMin = (weightValues.length ? Math.min(...weightValues, wRef * 0.975) : wRef * 0.97) - 0.6;
  const wMax = (weightValues.length ? Math.max(...weightValues, wRef) : wRef) + 0.6;
  const chartW = 360;
  const chartH = 165;
  const padL = 38;
  const padR = 14;
  const padT = 16;
  const padB = 26;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;
  const yWeight = (val: number) => padT + ((wMax - val) / Math.max(0.5, wMax - wMin)) * plotH;
  const xIdx = (i: number) =>
    series.length <= 1 ? padL + plotW / 2 : padL + (i / (series.length - 1)) * plotW;

  const warnLine2Pct = wRef * 0.98;
  const polylinePoints = series.map((d, i) => `${xIdx(i)},${yWeight(d.weightKg)}`).join(' ');

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      onNotify('复诊沟通摘要已复制');
    } catch {
      onNotify('复制失败，请手动选中文本框内容复制');
    }
  };

  return (
    <div className="view-stack">
      <div className="page-header no-print">
        <div>
          <h2 className="page-title">趋势复盘与复诊摘要</h2>
          <p className="page-desc">
            追踪体重与近 7 日摄食完成度，一键生成供肿瘤科医师或临床营养师查看的一页摘要。
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn btn-sm" onClick={handleCopySummary}>
            <Copy size={14} />
            复制摘要文本
          </button>
          <button type="button" className="btn btn-sm btn-primary" onClick={() => window.print()}>
            <Printer size={14} />
            打印复诊页
          </button>
        </div>
      </div>

      {/* 4 项核心复盘 KPI */}
      <section className="kpi-row">
        <div className="kpi-box">
          <span>当前体重 / 较基线变化</span>
          <strong style={{ color: pctW < -2 ? 'var(--urgent)' : 'var(--ink)' }}>
            {endW.toFixed(1)} kg
            <small style={{ fontSize: '0.78rem', fontWeight: 600, marginLeft: 5 }}>
              {diffW >= 0 ? '+' : ''}
              {pctW.toFixed(1)}%
            </small>
          </strong>
        </div>
        <div className="kpi-box">
          <span>近 {series.length || 1} 日平均进食率</span>
          <strong style={{ color: avgIntake < 60 ? 'var(--urgent)' : 'var(--primary)' }}>
            {avgIntake}%
          </strong>
        </div>
        <div className="kpi-box">
          <span>今日已打卡蛋白</span>
          <strong>
            {loggedToday.proteinG} / {plan.targets.proteinMidG} g
          </strong>
        </div>
        <div className="kpi-box">
          <span>记录中预警天数</span>
          <strong style={{ color: redFlagDays > 0 ? 'var(--warn)' : 'var(--primary)' }}>
            {redFlagDays} 天
          </strong>
        </div>
      </section>

      {/* 双栏 SVG 图表 */}
      <section className="charts-grid">
        <div className="card">
          <h3 className="card-title">近期体重曲线（虚线为 -2% 警示线）</h3>
          {series.length === 0 ? (
            <p className="card-subtle" style={{ margin: 0, fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
              暂无历史体重记录。完成今日建档与打卡后，这里会逐步形成您的真实曲线。
            </p>
          ) : (
            <svg viewBox={`0 0 ${chartW} ${chartH}`} style={{ width: '100%', height: 'auto', display: 'block' }} role="img" aria-label="近期体重折线图">
              <line x1={padL} y1={yWeight(wRef)} x2={chartW - padR} y2={yWeight(wRef)} stroke="#CBC4B5" strokeDasharray="4 4" strokeWidth="1" />
              <line x1={padL} y1={yWeight(warnLine2Pct)} x2={chartW - padR} y2={yWeight(warnLine2Pct)} stroke="#B43C33" strokeDasharray="4 3" strokeWidth="1.2" opacity="0.7" />
              <text x={padL + 2} y={yWeight(warnLine2Pct) - 4} fontSize="9.5" fill="#B43C33">
                -2% ({warnLine2Pct.toFixed(1)}kg)
              </text>
              <text x={padL - 4} y={padT + 4} textAnchor="end" fontSize="9.5" fill="#6F7C76">
                {wMax.toFixed(1)}
              </text>
              <text x={padL - 4} y={chartH - padB} textAnchor="end" fontSize="9.5" fill="#6F7C76">
                {wMin.toFixed(1)}
              </text>
              {series.length >= 2 && (
                <polyline fill="none" stroke="#2F6B60" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" points={polylinePoints} />
              )}
              {series.map((d, i) => (
                <g key={d.date}>
                  <circle cx={xIdx(i)} cy={yWeight(d.weightKg)} r="4" fill="#FFFFFF" stroke="#2F6B60" strokeWidth="2.2" />
                  {series.length === 1 && (
                    <text x={xIdx(i)} y={yWeight(d.weightKg) - 10} textAnchor="middle" fontSize="10" fill="#2F6B60" fontWeight="700">
                      {d.weightKg.toFixed(1)} kg
                    </text>
                  )}
                  <text x={xIdx(i)} y={chartH - 8} textAnchor="middle" fontSize="9.5" fill="#6F7C76">
                    {d.date.slice(5)}
                  </text>
                </g>
              ))}
            </svg>
          )}
        </div>

        <div className="card">
          <h3 className="card-title">近期进食完成度（虚线为 60% 干预门槛）</h3>
          {series.length === 0 ? (
            <p className="card-subtle" style={{ margin: 0, fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
              暂无摄食打卡记录。每天在「今日症状」调整进食比例后会自动追加。
            </p>
          ) : (
            <svg viewBox={`0 0 ${chartW} ${chartH}`} style={{ width: '100%', height: 'auto', display: 'block' }} role="img" aria-label="近期进食完成度柱状图">
              {[0, 60, 100].map((v) => {
                const y = padT + ((100 - v) / 100) * plotH;
                return (
                  <g key={v}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={chartW - padR}
                      y2={y}
                      stroke={v === 60 ? '#B8743B' : '#E2DDD2'}
                      strokeDasharray={v === 60 ? '4 3' : undefined}
                      strokeWidth={v === 60 ? '1.3' : '1'}
                    />
                    <text x={padL - 5} y={y + 3} textAnchor="end" fontSize="9.5" fill={v === 60 ? '#B8743B' : '#6F7C76'}>
                      {v}%
                    </text>
                  </g>
                );
              })}
              {series.map((d, i) => {
                const slotW = plotW / Math.max(1, series.length);
                const barW = Math.min(34, slotW * 0.56);
                const cx = padL + slotW * i + slotW / 2;
                const barH = (Math.min(100, d.intakePercent) / 100) * plotH;
                const y = padT + plotH - barH;
                const low = d.intakePercent < 60;
                return (
                  <g key={d.date}>
                    <rect
                      x={cx - barW / 2}
                      y={y}
                      width={barW}
                      height={barH}
                      rx="4"
                      fill={low ? '#C7584E' : '#2F6B60'}
                    />
                    <text x={cx} y={y - 4} textAnchor="middle" fontSize="9" fill={low ? '#B43C33' : '#2F6B60'} fontWeight="700">
                      {d.intakePercent}
                    </text>
                    <text x={cx} y={chartH - 8} textAnchor="middle" fontSize="9.5" fill="#6F7C76">
                      {d.date.slice(5)}
                    </text>
                  </g>
                );
              })}
            </svg>
          )}
        </div>
      </section>

      {/* 近 7 日记录简表 */}
      <section className="card">
        <h3 className="card-title">近期症状与进食明细</h3>
        {series.length === 0 ? (
          <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--ink-muted)' }}>
            完成建档并开始记录后，这里会按日期列出体重、进食率、蛋白质与预警状态。
          </p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>日期</th>
                  <th>体重</th>
                  <th>进食率</th>
                  <th>估算蛋白</th>
                  <th>主要症状</th>
                  <th>预警状态</th>
                </tr>
              </thead>
              <tbody>
                {series.map((r) => (
                  <tr key={r.date}>
                    <td className="num">{r.date}</td>
                    <td className="num">{r.weightKg.toFixed(1)} kg</td>
                    <td className="num" style={{ color: r.intakePercent < 60 ? 'var(--urgent)' : 'var(--ink)', fontWeight: 600 }}>
                      {r.intakePercent}%
                    </td>
                    <td className="num">{r.proteinLoggedG} g</td>
                    <td>
                      {r.topSymptom}
                      {r.topSeverity > 0 ? `（${r.topSeverity}级）` : ''}
                    </td>
                    <td>
                      {r.hadRedFlag ? (
                        <span className="tag tag-urgent">有预警</span>
                      ) : (
                        <span className="tag tag-primary">平稳</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 复诊沟通摘要打印页 */}
      <section className="card">
        <h3 className="card-title">给主管医生 / 临床营养师的一页复诊摘要</h3>
        <div className="no-print" style={{ marginBottom: 12 }}>
          <p className="section-label">勾选本次想重点询问的问题（将自动写入下方摘要）</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {DOCTOR_VISIT_QUESTIONS.map((q) => (
              <label key={q.id} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, cursor: 'pointer', fontSize: '0.86rem' }}>
                <input
                  type="checkbox"
                  style={{ width: 18, height: 18, marginTop: 2, accentColor: '#2F6B60' }}
                  checked={checkedQuestions[q.id] ?? true}
                  onChange={() => onToggleQuestion(q.id)}
                />
                <span>{q.text}</span>
              </label>
            ))}
          </div>
        </div>
        <div className="summary-sheet">{summaryText}</div>
      </section>
    </div>
  );
}
