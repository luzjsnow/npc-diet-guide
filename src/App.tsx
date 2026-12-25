import { useEffect, useMemo, useState } from 'react';
import { Copy, X } from 'lucide-react';
import { DemoBanner, NeedProfileCard } from './components/DemoBanner.tsx';
import { Navigation } from './components/Navigation.tsx';
import { PlanView } from './components/PlanView.tsx';
import { PrepView } from './components/PrepView.tsx';
import { ProfileView } from './components/ProfileView.tsx';
import { SymptomView } from './components/SymptomView.tsx';
import { TrendView } from './components/TrendView.tsx';
import {
  DEMO_SCENARIOS,
  createBlankAppState,
  createDefaultAppState,
  getTodayDateString,
  isProfileComplete,
} from './data/presets.ts';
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

function resolveInitialTab(s: AppState): NavTab {
  if (s.activeDemoId) return 'plan';
  if (s.hasCompletedOnboarding && isProfileComplete(s.profile)) return 'plan';
  return 'profile';
}

export function App() {
  const [state, setState] = useState<AppState>(() => {
    const saved = loadAppState();
    return saved || createDefaultAppState();
  });
  const [activeTab, setActiveTab] = useState<NavTab>(() => {
    const saved = loadAppState();
    return resolveInitialTab(saved || createDefaultAppState());
  });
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

  const profileReady = isProfileComplete(state.profile);
  const canShowPersonalized = Boolean(state.activeDemoId) || (state.hasCompletedOnboarding && profileReady);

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
  const urgentCount = canShowPersonalized
    ? plan.redFlags.filter((f) => f.level === 'urgent').length
    : 0;

  const updateProfile = (nextProfile: PatientProfile) => {
    setState((prev) => ({
      ...prev,
      // 试玩示例时保留示例横幅，直到点击「完成建档」或「一键清除」才正式转为个人档案
      profile: nextProfile,
      todayLog: {
        ...prev.todayLog,
        todayWeightKg: nextProfile.currentWeightKg > 0 ? nextProfile.currentWeightKg : null,
      },
      slotOverrides: {},
    }));
  };

  const handleCompleteOnboarding = (nextProfile: PatientProfile) => {
    const today = getTodayDateString();
    setState((prev) => {
      const top = getTopSymptomInfo(prev.todayLog);
      const wasDemo = Boolean(prev.activeDemoId);
      const existingHistory = wasDemo ? [] : prev.history;
      const hasToday = existingHistory.some((r) => r.date === today);
      const nextHistory = hasToday
        ? existingHistory.map((item) =>
            item.date === today ? { ...item, weightKg: nextProfile.currentWeightKg } : item
          )
        : [
            ...existingHistory,
            {
              date: today,
              weightKg: nextProfile.currentWeightKg,
              intakePercent: prev.todayLog.intakePercent,
              proteinLoggedG: 0,
              kcalLogged: 0,
              topSymptom: top.label,
              topSeverity: top.severity,
              hadRedFlag: false,
            },
          ];

      return {
        ...prev,
        hasCompletedOnboarding: true,
        activeDemoId: null,
        profile: nextProfile,
        todayLog: {
          ...prev.todayLog,
          date: today,
          todayWeightKg: nextProfile.currentWeightKg,
        },
        history: nextHistory,
        mealChecks: wasDemo ? {} : prev.mealChecks,
        slotOverrides: {},
      };
    });
    setActiveTab('plan');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    notify('建档完成，已为您生成今日饮食规划');
  };

  const updateLog = (nextLog: DailySymptomLog) => {
    setState((prev) => {
      const top = getTopSymptomInfo(nextLog);
      const existsIdx = prev.history.findIndex((item) => item.date === nextLog.date);
      const nextWeight = nextLog.todayWeightKg ?? prev.profile.currentWeightKg;
      const nextHistory =
        existsIdx >= 0
          ? prev.history.map((item, idx) =>
              idx === existsIdx
                ? {
                    ...item,
                    weightKg: nextWeight,
                    intakePercent: nextLog.intakePercent,
                    topSymptom: top.label,
                    topSeverity: top.severity,
                  }
                : item
            )
          : nextWeight > 0
            ? [
                ...prev.history,
                {
                  date: nextLog.date,
                  weightKg: nextWeight,
                  intakePercent: nextLog.intakePercent,
                  proteinLoggedG: 0,
                  kcalLogged: 0,
                  topSymptom: top.label,
                  topSeverity: top.severity,
                  hadRedFlag: false,
                },
              ]
            : prev.history;

      return {
        ...prev,
        todayLog: nextLog,
        profile:
          nextLog.todayWeightKg !== null && nextLog.todayWeightKg > 0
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
      hasCompletedOnboarding: false,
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
      groceryChecked: {},
      planSeed: 0,
    }));
    setActiveTab('plan');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    notify(`已载入${demo.label}（顶部可随时一键清除）`);
  };

  const handleClearDemo = () => {
    setState((prev) => createBlankAppState(prev.fontScale));
    setChecklistAlert(null);
    setActiveTab('profile');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    notify('已清除示例案例，请填写您的真实信息建档');
  };

  const handleResetAllData = () => {
    setState((prev) => createBlankAppState(prev.fontScale));
    setChecklistAlert(null);
    setActiveTab('profile');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    notify('已清空本地数据，可重新开始建档');
  };

  const handleSetMealCheck = (slot: MealSlot, status: MealCheckStatus) => {
    setState((prev) => {
      const dateKey = prev.todayLog.date;
      const nextDayChecks = {
        ...(prev.mealChecks[dateKey] || {}),
        [slot]: status,
      };
      const nextTotals = calculateLoggedTotals(plan, nextDayChecks);
      const existsIdx = prev.history.findIndex((item) => item.date === dateKey);
      const nextHistory =
        existsIdx >= 0
          ? prev.history.map((item, idx) =>
              idx === existsIdx
                ? {
                    ...item,
                    kcalLogged: nextTotals.kcal,
                    proteinLoggedG: nextTotals.proteinG,
                  }
                : item
            )
          : prev.history;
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
    const text = `【鼻咽食康 · 就医沟通记录】\n警示项：${alert.title}\n患者：${state.profile.name || '未填'}（距化疗第 ${state.profile.daysSinceChemo} 天）\n告知医生要点：${alert.tellDoctor}`;
    try {
      await navigator.clipboard.writeText(text);
      notify('就医沟通要点已复制');
    } catch {
      notify('复制失败，请手动抄录弹窗内容');
    }
  };

  const goTab = (tab: NavTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="app-shell">
      <Navigation
        activeTab={activeTab}
        onChangeTab={goTab}
        phase={plan.phase}
        fontScale={state.fontScale}
        onToggleFontScale={() =>
          setState((prev) => ({
            ...prev,
            fontScale: prev.fontScale === 'normal' ? 'large' : 'normal',
          }))
        }
        urgentCount={urgentCount}
        profileReady={canShowPersonalized}
        isDemo={Boolean(state.activeDemoId)}
      />

      <main className="main-area">
        {/* 示例体验模式下全局置顶横幅，随时一键清除 */}
        {state.activeDemoId && (
          <div style={{ marginBottom: 14 }}>
            <DemoBanner activeDemoId={state.activeDemoId} onClearDemo={handleClearDemo} />
          </div>
        )}

        {activeTab === 'profile' && (
          <ProfileView
            profile={state.profile}
            activeDemoId={state.activeDemoId}
            hasCompletedOnboarding={state.hasCompletedOnboarding}
            onUpdateProfile={updateProfile}
            onLoadDemo={handleLoadDemo}
            onClearDemo={handleClearDemo}
            onResetAllData={handleResetAllData}
            onCompleteOnboarding={handleCompleteOnboarding}
          />
        )}

        {activeTab === 'plan' &&
          (canShowPersonalized ? (
            <PlanView
              plan={plan}
              checks={todayChecks}
              onSetMealCheck={handleSetMealCheck}
              onSwapMeal={handleSwapMeal}
              onRefreshPlan={handleRefreshPlan}
              onGoSymptoms={() => goTab('symptoms')}
              onGoTrend={() => goTab('trend')}
              onOpenChecklist={(alert) => setChecklistAlert(alert)}
            />
          ) : (
            <NeedProfileCard
              pageLabel="今日饮食规划"
              onGoProfile={() => goTab('profile')}
              onTryDemo={() => handleLoadDemo(DEMO_SCENARIOS[0].id)}
            />
          ))}

        {activeTab === 'symptoms' &&
          (canShowPersonalized ? (
            <SymptomView
              log={state.todayLog}
              alerts={plan.redFlags}
              onUpdateLog={updateLog}
              onGoPlan={() => goTab('plan')}
              onOpenChecklist={(alert) => setChecklistAlert(alert)}
            />
          ) : (
            <NeedProfileCard
              pageLabel="今日症状速记"
              onGoProfile={() => goTab('profile')}
              onTryDemo={() => handleLoadDemo(DEMO_SCENARIOS[0].id)}
            />
          ))}

        {activeTab === 'prep' &&
          (canShowPersonalized ? (
            <PrepView
              plan={plan}
              groceryChecked={state.groceryChecked}
              onToggleGrocery={handleToggleGrocery}
              onClearGroceryChecks={handleClearGroceryChecks}
              onNotify={notify}
            />
          ) : (
            <NeedProfileCard
              pageLabel="备餐与买菜清单"
              onGoProfile={() => goTab('profile')}
              onTryDemo={() => handleLoadDemo(DEMO_SCENARIOS[0].id)}
            />
          ))}

        {activeTab === 'trend' &&
          (canShowPersonalized ? (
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
          ) : (
            <NeedProfileCard
              pageLabel="复盘与复诊摘要"
              onGoProfile={() => goTab('profile')}
              onTryDemo={() => handleLoadDemo(DEMO_SCENARIOS[0].id)}
            />
          ))}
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
