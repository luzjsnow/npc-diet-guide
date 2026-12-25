import { ArrowRight, Sparkles, Trash2, UserRoundPlus } from 'lucide-react';
import { DEMO_SCENARIOS } from '../data/presets.ts';

interface DemoBannerProps {
  activeDemoId: string;
  onClearDemo: () => void;
}

/** 当前处于示例体验模式时的统一顶部提示条，随时一键清除并回到空白建档 */
export function DemoBanner({ activeDemoId, onClearDemo }: DemoBannerProps) {
  const demo = DEMO_SCENARIOS.find((d) => d.id === activeDemoId);
  return (
    <div className="demo-banner no-print" role="status">
      <div className="demo-banner-text">
        <Sparkles size={16} style={{ flexShrink: 0 }} />
        <span>
          <strong>示例体验模式：</strong>
          {demo ? demo.label : '典型示例案例'}（以下均为演示数据，非个人真实记录）
        </span>
      </div>
      <button type="button" className="btn btn-sm btn-accent" onClick={onClearDemo}>
        <Trash2 size={14} />
        一键清除案例，开始建档
      </button>
    </div>
  );
}

interface NeedProfileCardProps {
  pageLabel: string;
  onGoProfile: () => void;
  onTryDemo: () => void;
}

/** 未建档时访问其他页签的友好空态引导，避免用假数据误导患者 */
export function NeedProfileCard({ pageLabel, onGoProfile, onTryDemo }: NeedProfileCardProps) {
  return (
    <section className="card empty-state-card">
      <div className="empty-state-icon" aria-hidden="true">
        <UserRoundPlus size={26} />
      </div>
      <h2 className="page-title" style={{ fontSize: '1.28rem' }}>
        请先完成基础建档
      </h2>
      <p className="page-desc" style={{ maxWidth: 460 }}>
        填写身高、当前体重与距最近一次化疗天数后，系统才会为您生成个体化的「{pageLabel}」。所有资料仅保存在本机浏览器，不上传云端。
      </p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginTop: 6 }}>
        <button type="button" className="btn btn-primary" onClick={onGoProfile}>
          立即去建档（约 1 分钟）
          <ArrowRight size={16} />
        </button>
        <button type="button" className="btn" onClick={onTryDemo}>
          <Sparkles size={15} />
          先载入示例看看效果
        </button>
      </div>
    </section>
  );
}
