import {
  Activity,
  BarChart3,
  ClipboardList,
  Soup,
  Type,
  UserRound,
  UtensilsCrossed,
} from 'lucide-react';
import type { ChemoPhaseInfo, FontScaleMode, NavTab } from '../types.ts';

interface Props {
  activeTab: NavTab;
  onChangeTab: (tab: NavTab) => void;
  phase: ChemoPhaseInfo;
  fontScale: FontScaleMode;
  onToggleFontScale: () => void;
  urgentCount: number;
  profileReady: boolean;
  isDemo: boolean;
}

const NAV_ITEMS: { id: NavTab; label: string; short: string; Icon: typeof Soup }[] = [
  { id: 'profile', label: '建档与档案', short: '档案', Icon: UserRound },
  { id: 'symptoms', label: '今日症状速记', short: '症状', Icon: Activity },
  { id: 'plan', label: '今日饮食规划', short: '饮食', Icon: UtensilsCrossed },
  { id: 'prep', label: '备餐与买菜清单', short: '备餐', Icon: ClipboardList },
  { id: 'trend', label: '复盘与复诊摘要', short: '复盘', Icon: BarChart3 },
];

export function Navigation({
  activeTab,
  onChangeTab,
  phase,
  fontScale,
  onToggleFontScale,
  urgentCount,
  profileReady,
  isDemo,
}: Props) {
  return (
    <>
      {/* 移动端顶部紧凑条 */}
      <header className="mobile-topbar no-print">
        <div className="brand-mark">
          <div className="brand-glyph" aria-hidden="true">
            <Soup size={19} strokeWidth={2.1} />
          </div>
          <div>
            <h1 className="brand-title">鼻咽食康</h1>
            <span className="brand-subtitle">鼻咽癌化疗后饮食指导</span>
          </div>
        </div>
        <button
          type="button"
          className={`font-toggle ${fontScale === 'large' ? 'active' : ''}`}
          onClick={onToggleFontScale}
          aria-label="切换字号大小"
        >
          <Type size={15} />
          {fontScale === 'large' ? '标准字' : '大字'}
        </button>
      </header>

      {/* 桌面端左侧导航栏 */}
      <aside className="side-rail no-print" aria-label="主导航">
        <div className="rail-top">
          <div className="brand-mark">
            <div className="brand-glyph" aria-hidden="true">
              <Soup size={20} strokeWidth={2.1} />
            </div>
            <div>
              <h1 className="brand-title">鼻咽食康</h1>
              <span className="brand-subtitle">化疗后饮食规划指导</span>
            </div>
          </div>

          <div
            className={`rail-phase-pill ${
              profileReady && phase.foodSafetyPriority === 'strict' ? 'strict' : ''
            }`}
          >
            {profileReady ? (
              <>
                <strong>
                  {phase.label}
                  {isDemo ? '（示例）' : ''}
                </strong>
                <span>{phase.dayRangeLabel.split(' · ')[0]}</span>
              </>
            ) : (
              <>
                <strong>待完成建档</strong>
                <span>填好身高体重后计算</span>
              </>
            )}
          </div>

          <nav className="rail-nav">
            {NAV_ITEMS.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                className={`rail-nav-btn ${activeTab === id ? 'active' : ''}`}
                onClick={() => onChangeTab(id)}
              >
                <Icon size={18} strokeWidth={activeTab === id ? 2.2 : 1.8} />
                <span>{label}</span>
                {id === 'symptoms' && urgentCount > 0 && (
                  <span className="tag tag-urgent num" style={{ marginLeft: 'auto', padding: '1px 7px' }}>
                    {urgentCount}
                  </span>
                )}
              </button>
            ))}
          </nav>
        </div>

        <div className="rail-footer">
          <button
            type="button"
            className={`font-toggle ${fontScale === 'large' ? 'active' : ''}`}
            onClick={onToggleFontScale}
            style={{ width: '100%', justifyContent: 'center' }}
          >
            <Type size={15} />
            {fontScale === 'large' ? '切回标准字号' : '切换大字模式'}
          </button>
          <p className="rail-disclaimer">
            参考 CSCO/CACA 与 ESPEN 指南区间。所有数据仅保存在本机浏览器，不替代医师诊疗。
          </p>
        </div>
      </aside>

      {/* 移动端底部五键导航 */}
      <nav className="bottom-nav no-print" aria-label="底部主导航">
        {NAV_ITEMS.map(({ id, short, Icon }) => (
          <button
            key={id}
            type="button"
            className={`bottom-nav-btn ${activeTab === id ? 'active' : ''}`}
            onClick={() => onChangeTab(id)}
          >
            <Icon size={20} strokeWidth={activeTab === id ? 2.3 : 1.8} />
            <span>
              {short}
              {id === 'symptoms' && urgentCount > 0 ? `(${urgentCount})` : ''}
            </span>
          </button>
        ))}
      </nav>
    </>
  );
}
