import { ArrowRight, ShieldAlert } from 'lucide-react';
import { SYMPTOM_META, SYMPTOM_ORDER } from '../data/constants.ts';
import type {
  DailySymptomLog,
  RedFlagAlert,
  SymptomKey,
  SymptomSeverity,
} from '../types.ts';
import { RedFlagBanner } from './RedFlagBanner.tsx';

interface Props {
  log: DailySymptomLog;
  alerts: RedFlagAlert[];
  onUpdateLog: (next: DailySymptomLog) => void;
  onGoPlan: () => void;
  onOpenChecklist: (alert: RedFlagAlert) => void;
}

const SEV_LABELS = ['无', '轻度', '中度', '重度'];

export function SymptomView({
  log,
  alerts,
  onUpdateLog,
  onGoPlan,
  onOpenChecklist,
}: Props) {
  const patch = (partial: Partial<DailySymptomLog>) => {
    onUpdateLog({ ...log, ...partial });
  };

  const setSymptom = (key: SymptomKey, severity: SymptomSeverity) => {
    patch({
      symptoms: {
        ...log.symptoms,
        [key]: severity,
      },
    });
  };

  const redFlagToggles: {
    key: 'chokingOnLiquids' | 'cannotSwallowWater' | 'persistentVomiting24h' | 'severeDiarrhea4Plus' | 'bloodInStool';
    label: string;
  }[] = [
    { key: 'chokingOnLiquids', label: '饮水或进食时出现呛咳' },
    { key: 'cannotSwallowWater', label: '口腔剧痛，已无法吞咽温水' },
    { key: 'persistentVomiting24h', label: '持续呕吐超过 24 小时' },
    { key: 'severeDiarrhea4Plus', label: '水样腹泻每日 ≥ 4 次' },
    { key: 'bloodInStool', label: '发现便血或黑便' },
  ];

  return (
    <div className="view-stack">
      <div className="page-header">
        <div>
          <h2 className="page-title">今日症状速记</h2>
          <p className="page-desc">
            记录当日副反应后，今日食谱的质地、温度与避雷规则会立即自动重新计算。
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={onGoPlan}>
          查看更新后的饮食方案
          <ArrowRight size={16} />
        </button>
      </div>

      {/* 红旗即时结果区 */}
      <RedFlagBanner alerts={alerts} onOpenChecklist={onOpenChecklist} />

      {/* 顶部固定紧急红旗自检 */}
      <section className="card" style={{ borderColor: 'var(--urgent-border)' }}>
        <h3 className="card-title" style={{ color: 'var(--urgent)' }}>
          <ShieldAlert size={18} />
          紧急红旗自检（如有任一项，请先看顶部就医提示）
        </h3>
        <div className="form-grid form-grid-3" style={{ marginBottom: 14 }}>
          <div className="field">
            <label htmlFor="s-temp">今日体温（℃）</label>
            <input
              id="s-temp"
              type="number"
              step="0.1"
              min={34}
              max={42}
              className="input num"
              placeholder="未测量留空"
              value={log.temperatureC ?? ''}
              onChange={(e) =>
                patch({ temperatureC: e.target.value === '' ? null : Number(e.target.value) })
              }
            />
            <small>≥ 38.0℃ 立刻触发粒缺发热警示</small>
          </div>
          <div className="field">
            <label htmlFor="s-weight">今日晨起体重（kg）</label>
            <input
              id="s-weight"
              type="number"
              step="0.1"
              min={25}
              max={180}
              className="input num"
              value={log.todayWeightKg ?? ''}
              onChange={(e) =>
                patch({ todayWeightKg: e.target.value === '' ? null : Number(e.target.value) })
              }
            />
            <small>每周固定时间、穿相近衣物称量更准</small>
          </div>
          <div className="field">
            <label htmlFor="s-water">今日已饮水（mL，选填）</label>
            <input
              id="s-water"
              type="number"
              step="50"
              min={0}
              max={5000}
              className="input num"
              value={log.waterMl}
              onChange={(e) => patch({ waterMl: Number(e.target.value) || 0 })}
            />
          </div>
        </div>

        <div className="choice-grid choice-grid-2">
          {redFlagToggles.map((item) => {
            const on = log[item.key];
            return (
              <button
                key={item.key}
                type="button"
                className={`toggle-tile ${on ? 'urgent-on' : ''}`}
                onClick={() => patch({ [item.key]: !on })}
                aria-pressed={on}
              >
                <span>{item.label}</span>
                <span style={{ fontSize: '0.78rem', opacity: on ? 1 : 0.65 }}>
                  {on ? '已勾选' : '无'}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 今日摄食量估计 */}
      <section className="card">
        <div className="metric-head" style={{ marginBottom: 8 }}>
          <label htmlFor="s-intake" style={{ fontWeight: 700, fontSize: '1rem' }}>
            估算今日进食量占平时的比例
          </label>
          <span className="num" style={{ fontSize: '1.25rem', fontWeight: 700, color: log.intakePercent < 60 ? 'var(--urgent)' : 'var(--primary)' }}>
            {log.intakePercent}%
          </span>
        </div>
        <input
          id="s-intake"
          type="range"
          min={0}
          max={100}
          step={5}
          value={log.intakePercent}
          onChange={(e) => patch({ intakePercent: Number(e.target.value) })}
          style={{ width: '100%', accentColor: log.intakePercent < 60 ? '#B43C33' : '#2F6B60', height: 28 }}
        />
        <div className="progress-foot">
          <span>0% 几乎未进食</span>
          <span style={{ color: 'var(--warn)', fontWeight: 600 }}>60% 需评估 ONS 线</span>
          <span>100% 接近正常</span>
        </div>
      </section>

      {/* 9 类副反应分级 */}
      <section className="card">
        <h3 className="card-title">9 类高频副反应分级（0–3 级）</h3>
        <p className="page-desc" style={{ marginBottom: 14 }}>
          轻度：有感但不影响吃饭；中度：明显减少进食或需改软糊；重度：严重影响吞咽或几乎吃不下。
        </p>
        <div className="symptom-grid">
          {SYMPTOM_ORDER.map((key) => {
            const meta = SYMPTOM_META[key];
            const val = log.symptoms[key];
            return (
              <div key={key} className={`symptom-card sev-${val}`}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                    <strong style={{ fontSize: '0.94rem' }}>{meta.label}</strong>
                    <span className={`tag ${val === 0 ? 'tag-neutral' : val === 1 ? 'tag-primary' : val === 2 ? 'tag-warn' : 'tag-urgent'}`}>
                      {SEV_LABELS[val]}
                    </span>
                  </div>
                  <p style={{ margin: '4px 0 0', fontSize: '0.78rem', color: 'var(--ink-soft)' }}>
                    {meta.tip}
                  </p>
                </div>
                <div className="sev-segmented" role="group" aria-label={meta.label}>
                  {([0, 1, 2, 3] as SymptomSeverity[]).map((level) => (
                    <button
                      key={level}
                      type="button"
                      className={`sev-btn ${val === level ? `active-${level}` : ''}`}
                      onClick={() => setSymptom(key, level)}
                    >
                      {level === 0 ? '0 无' : `${level} ${SEV_LABELS[level]}`}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        <div className="field" style={{ marginTop: 14 }}>
          <label htmlFor="s-note">今日备餐或感受备注（会带入复诊摘要）</label>
          <textarea
            id="s-note"
            className="textarea"
            value={log.note}
            onChange={(e) => patch({ note: e.target.value })}
            placeholder="例如：下午 3 点吃了一碗温凉南瓜泥，没有反酸，晚上咽口水仍有一点刺痛。"
          />
        </div>

        <div style={{ marginTop: 16, display: 'flex', justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-primary" onClick={onGoPlan}>
            完成记录，回到今日饮食规划
            <ArrowRight size={16} />
          </button>
        </div>
      </section>
    </div>
  );
}
