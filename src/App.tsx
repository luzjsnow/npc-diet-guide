import { useEffect, useMemo, useState } from 'react';
import { Copy, X } from 'lucide-react';
import { Navigation } from './components/Navigation.tsx';
import { PlanView } from './components/PlanView.tsx';
import { PrepView } from './components/PrepView.tsx';
import { ProfileView } from './components/ProfileView.tsx';
import { SymptomView } from './components/SymptomView.tsx';
import { TrendView } from './components/TrendView.tsx';
import { DEMO_SCENARIOS, createDefaultAppState } from './data/presets.ts';
import { RECIPES } from './data/recipes.ts';
import {
  calculateLoggedTotals,
  generateDailyPlan,
  getTopSymptomInfo,
} from './engine/nutritionEngine.ts';
import type {
  AppState,
  DailySymptomLog,
  MealCheckStatus,
  MealSlot,
  NavTab,
  PatientProfile,
  RedFlagAlert,
} from './types.ts';
import { loadAppState, saveAppState } from './utils/storage.ts';

export function App() {
  const [state, setState] = useState<AppState>(() => {
    const saved = loadAppState();
    return saved || createDefaultAppState();
  });
  const [activeTab, setActiveTab] = useState<NavTab>('plan');
  const [checklistAlert, setChecklistAlert] = useState<RedFlagAlert | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    saveAppState(state);
  }, [state]);

  useEffect(() => {
    document.documentElement.setAttribute('data-font-scale', state.fontScale);
  }, [state.fontScale]);

  useEffect(() => {
    if (!toastMsg) return;
    const timer = window.setTimeout(() => setToastMsg(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toastMsg]);

  const notify = (msg: string) => setToastMsg(msg);

  const plan = useMemo(
    () =>
      generateDailyPlan(
        state.profile,
        state.todayLog,
        state.history,
        RECIPES,
        state.slotOverrides,
        state.planSeed
      ),
    [state.profile, state.todayLog, state.history, state.slotOverrides, state.planSeed]
  );

  const todayChecks = state.mealChecks[state.todayLog.date];
  const urgentCount = plan.redFlags.filter((f) => f.level === 'urgent').length;

  const updateProfile = (nextProfile: PatientProfile) => {
    setState((prev) => ({
      ...prev,
      activeDemoId: null,
      profile: nextProfile,
      todayLog: {
        ...prev.todayLog,
        todayWeightKg: nextProfile.currentWeightKg,
      },
      slotOverrides: {},
    }));
  };

  const updateLog = (nextLog: DailySymptomLog) => {
    setState((prev) => {
      const top = getTopSymptomInfo(nextLog);
      const nextHistory = prev.history.map((item, idx) =>
        idx === prev.history.length - 1
          ? {
              ...item,
              weightKg: nextLog.todayWeightKg ?? item.weightKg,
              intakePercent: nextLog.intakePercent,
              topSymptom: top.label,
              topSeverity: top.severity,
            }
          : item
      );
      return {
        ...prev,
        todayLog: nextLog,
        profile:
          nextLog.todayWeightKg !== null
            ? { ...prev.profile, currentWeightKg: nextLog.todayWeightKg }
            : prev.profile,
        history: nextHistory,
      };
    });
  };

  const handleLoadDemo = (demoId: string) => {
    const demo = DEMO_SCENARIOS.find((d) => d.id === demoId);
    if (!demo) return;
    setState((prev) => ({
      ...prev,
      activeDemoId: demo.id,
      profile: { ...demo.profile },
      todayLog: {
        ...demo.todayLog,
        symptoms: { ...demo.todayLog.symptoms },
      },
      history: demo.history.map((h) => ({ ...h })),
      slotOverrides: {},
      mealChecks: {
        [demo.todayLog.date]: {},
      },
      planSeed: 0,
    }));
    notify(`已切换至：${demo.label}`);
  };

  const handleSetMealCheck = (slot: MealSlot, status: MealCheckStatus) => {
    setState((prev) => {
      const dateKey = prev.todayLog.date;
      const nextDayChecks = {
        ...(prev.mealChecks[dateKey] || {}),
        [slot]: status,
      };
      const nextTotals = calculateLoggedTotals(plan, nextDayChecks);
      const nextHistory = prev.history.map((item, idx) =>
        idx === prev.history.length - 1
          ? {
              ...item,
              kcalLogged: nextTotals.kcal,
              proteinLoggedG: nextTotals.proteinG,
            }
          : item
      );
      return {
        ...prev,
        mealChecks: {
          ...prev.mealChecks,
          [dateKey]: nextDayChecks,
        },
        history: nextHistory,
      };
    });
  };

  const handleSwapMeal = (slot: MealSlot, recipeId: string) => {
    setState((prev) => ({
      ...prev,
      slotOverrides: {
        ...prev.slotOverrides,
        [slot]: recipeId,
      },
    }));
    notify('已替换为等价安全菜品');
  };

  const handleRefreshPlan = () => {
    setState((prev) => ({
      ...prev,
      slotOverrides: {},
      planSeed: prev.planSeed + 1,
    }));
    notify('已按当前症状重新编排推荐餐单');
  };

  const handleToggleGrocery = (key: string) => {
    setState((prev) => ({
      ...prev,
      groceryChecked: {
        ...prev.groceryChecked,
        [key]: !prev.groceryChecked[key],
      },
    }));
  };

  const handleClearGroceryChecks = () => {
    setState((prev) => ({ ...prev, groceryChecked: {} }));
    notify('已清空买菜勾选状态');
  };

  const handleToggleQuestion = (id: string) => {
    setState((prev) => ({
      ...prev,
      checkedQuestions: {
        ...prev.checkedQuestions,
        [id]: !(prev.checkedQuestions[id] ?? true),
      },
    }));
  };

  const handleCopyAlertNote = async (alert: RedFlagAlert) => {
    const text = `【鼻咽食康 · 就医沟通记录】\n警示项：${alert.title}\n患者：${state.profile.name}（距化疗第 ${state.profile.daysSinceChemo} 天）\n告知医生要点：${alert.tellDoctor}`;
    try {
      await navigator.clipboard.writeText(text);
      notify('就医沟通要点已复制');
    } catch {
      notify('复制失败，请手动抄录弹窗内容');
    }
  };

  return (
    <div className="app-shell">
      <Navigation
        activeTab={activeTab}
        onChangeTab={(tab) => {
          setActiveTab(tab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        phase={plan.phase}
        fontScale={state.fontScale}
        onToggleFontScale={() =>
          setState((prev) => ({
            ...prev,
            fontScale: prev.fontScale === 'normal' ? 'large' : 'normal',
          }))
        }
        urgentCount={urgentCount}
      />

      <main className="main-area">
        {activeTab === 'plan' && (
          <PlanView
            plan={plan}
            checks={todayChecks}
            onSetMealCheck={handleSetMealCheck}
            onSwapMeal={handleSwapMeal}
            onRefreshPlan={handleRefreshPlan}
            onGoSymptoms={() => setActiveTab('symptoms')}
            onGoTrend={() => setActiveTab('trend')}
            onOpenChecklist={(alert) => setChecklistAlert(alert)}
          />
        )}

        {activeTab === 'symptoms' && (
          <SymptomView
            log={state.todayLog}
            alerts={plan.redFlags}
            onUpdateLog={updateLog}
            onGoPlan={() => setActiveTab('plan')}
            onOpenChecklist={(alert) => setChecklistAlert(alert)}
          />
        )}

        {activeTab === 'prep' && (
          <PrepView
            plan={plan}
            groceryChecked={state.groceryChecked}
            onToggleGrocery={handleToggleGrocery}
            onClearGroceryChecks={handleClearGroceryChecks}
            onNotify={notify}
          />
        )}

        {activeTab === 'trend' && (
          <TrendView
            profile={state.profile}
            todayLog={state.todayLog}
            history={state.history}
            plan={plan}
            todayChecks={todayChecks}
            checkedQuestions={state.checkedQuestions}
            onToggleQuestion={handleToggleQuestion}
            onNotify={notify}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileView
            profile={state.profile}
            activeDemoId={state.activeDemoId}
            onUpdateProfile={updateProfile}
            onLoadDemo={handleLoadDemo}
            onSaveAndGoPlan={() => {
              setActiveTab('plan');
              notify('档案已保存，饮食规划已更新');
            }}
          />
        )}
      </main>

      {/* 就诊沟通要点弹窗 */}
      {checklistAlert && (
        <div
          className="modal-backdrop no-print"
          role="dialog"
          aria-modal="true"
          aria-label="就诊沟通要点"
          onClick={() => setChecklistAlert(null)}
        >
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
              <div>
                <span className={`tag ${checklistAlert.level === 'urgent' ? 'tag-urgent' : 'tag-warn'}`}>
                  {checklistAlert.level === 'urgent' ? '建议立即联系医师 / 急诊' : '营养风险沟通'}
                </span>
                <h3 style={{ margin: '8px 0 0', fontSize: '1.08rem' }}>{checklistAlert.title}</h3>
              </div>
              <button
                type="button"
                className="btn btn-sm"
                style={{ padding: '0 8px' }}
                onClick={() => setChecklistAlert(null)}
                aria-label="关闭弹窗"
              >
                <X size={16} />
              </button>
            </div>

            <div className="card-subtle">
              <strong style={{ display: 'block', marginBottom: 4, fontSize: '0.84rem' }}>
                联系医生时建议说明的关键信息：
              </strong>
              <p style={{ margin: 0, fontSize: '0.88rem' }}>{checklistAlert.tellDoctor}</p>
            </div>

            <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--ink-muted)' }}>
              <strong>行动建议：</strong>
              {checklistAlert.action}
            </p>

            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-sm" onClick={() => handleCopyAlertNote(checklistAlert)}>
                <Copy size={14} />
                复制给医生看
              </button>
              <button type="button" className="btn btn-sm btn-primary" onClick={() => setChecklistAlert(null)}>
                知道了
              </button>
            </div>
          </div>
        </div>
      )}

      {toastMsg && (
        <div className="toast no-print" role="status" aria-live="polite">
          {toastMsg}
        </div>
      )}
    </div>
  );
}

export default App;
