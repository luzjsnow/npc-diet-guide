import { useMemo, useState } from 'react';
import { Copy, RotateCcw, Search } from 'lucide-react';
import {
  INGREDIENT_BENCHMARKS,
  SERVING_TEMP_SHORT,
  TEXTURE_META,
} from '../data/constants.ts';
import { RECIPES } from '../data/recipes.ts';
import {
  aggregateGroceryList,
  formatGroceryPlainText,
} from '../engine/nutritionEngine.ts';
import type { DailyPlan, TextureLevel } from '../types.ts';

interface Props {
  plan: DailyPlan;
  groceryChecked: Record<string, boolean>;
  onToggleGrocery: (key: string) => void;
  onClearGroceryChecks: () => void;
  onNotify: (msg: string) => void;
}

const GROUPS = ['肉鱼禽类', '蛋奶豆类', '主食谷薯', '蔬果类', '调味与工具'] as const;

export function PrepView({
  plan,
  groceryChecked,
  onToggleGrocery,
  onClearGroceryChecks,
  onNotify,
}: Props) {
  const [days, setDays] = useState<1 | 3>(1);
  const [query, setQuery] = useState('');
  const [textureFilter, setTextureFilter] = useState<'all' | TextureLevel>('all');
  const [onlySafeNeutropenia, setOnlySafeNeutropenia] = useState(
    plan.phase.foodSafetyPriority === 'strict'
  );
  const [onlyHighProtein, setOnlyHighProtein] = useState(false);

  const groceryItems = useMemo(() => aggregateGroceryList(plan, days), [plan, days]);

  const filteredRecipes = useMemo(() => {
    const q = query.trim();
    return RECIPES.filter((r) => {
      if (textureFilter !== 'all' && !r.adaptableTextures.includes(textureFilter)) return false;
      if (onlySafeNeutropenia && r.safetyTags.includes('avoid_neutropenia')) return false;
      if (onlyHighProtein && r.proteinG < 18) return false;
      if (
        q &&
        !r.name.includes(q) &&
        !r.whyShort.includes(q) &&
        !r.ingredients.some((i) => i.name.includes(q))
      ) {
        return false;
      }
      return true;
    });
  }, [query, textureFilter, onlySafeNeutropenia, onlyHighProtein]);

  const handleCopyGrocery = async () => {
    const text = formatGroceryPlainText(groceryItems, days, plan.phase.label, groceryChecked);
    try {
      await navigator.clipboard.writeText(text);
      onNotify('买菜清单已复制，可直接粘贴到家庭群');
    } catch {
      onNotify('复制失败，请手动选中清单文本复制');
    }
  };

  return (
    <div className="view-stack">
      <div className="page-header">
        <div>
          <h2 className="page-title">备餐与买菜清单</h2>
          <p className="page-desc">
            根据今日 6 餐自动汇总买菜量，并内置常见高蛋白食材对比与 40 道家常食谱检索。
          </p>
        </div>
      </div>

      {/* 自动汇总买菜清单 */}
      <section className="card">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 12 }}>
          <h3 className="card-title" style={{ margin: 0 }}>
            自动生成买菜清单（{days} 日用量参考）
          </h3>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <div className="check-group">
              <button
                type="button"
                className={`check-pill ${days === 1 ? 'active-full' : ''}`}
                onClick={() => setDays(1)}
              >
                按 1 天
              </button>
              <button
                type="button"
                className={`check-pill ${days === 3 ? 'active-full' : ''}`}
                onClick={() => setDays(3)}
              >
                按 3 天
              </button>
            </div>
            <button type="button" className="btn btn-sm" onClick={onClearGroceryChecks}>
              <RotateCcw size={13} />
              清空勾选
            </button>
            <button type="button" className="btn btn-sm btn-primary" onClick={handleCopyGrocery}>
              <Copy size={13} />
              复制发家庭群
            </button>
          </div>
        </div>

        {GROUPS.map((group) => {
          const items = groceryItems.filter((i) => i.category === group);
          if (!items.length) return null;
          return (
            <div key={group} style={{ marginTop: 12 }}>
              <p className="section-label">{group}</p>
              {items.map((item) => {
                const done = !!groceryChecked[item.key];
                return (
                  <div key={item.key} className="grocery-row">
                    <label className="grocery-check">
                      <input
                        type="checkbox"
                        checked={done}
                        onChange={() => onToggleGrocery(item.key)}
                      />
                      <span className={done ? 'grocery-done' : ''}>
                        <strong>{item.name}</strong>
                        <span style={{ display: 'block', fontSize: '0.78rem', color: 'var(--ink-soft)' }}>
                          {item.usages.map((u) => `${u.dishName}：${u.amount}`).join('；')}
                        </span>
                      </span>
                    </label>
                  </div>
                );
              })}
            </div>
          );
        })}
      </section>

      {/* 蛋白质等价对比与肉汤辟谣表 */}
      <section className="card">
        <h3 className="card-title">常见食材蛋白质对比（辟谣：喝汤不等于补蛋白）</h3>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>食材（常见熟/可食状态）</th>
                <th>参考份量</th>
                <th>蛋白质</th>
                <th>热量</th>
                <th>家属改造要点</th>
              </tr>
            </thead>
            <tbody>
              {INGREDIENT_BENCHMARKS.map((row) => (
                <tr key={row.name} style={row.proteinG <= 2 ? { background: 'var(--accent-soft)' } : undefined}>
                  <td><strong>{row.name}</strong></td>
                  <td className="num">{row.serving}</td>
                  <td className="num" style={{ fontWeight: 700, color: row.proteinG <= 2 ? 'var(--urgent)' : 'var(--primary)' }}>
                    约 {row.proteinG} g
                  </td>
                  <td className="num">约 {row.kcal} kcal</td>
                  <td>{row.tip}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 40 道家常食谱库检索 */}
      <section className="card">
        <h3 className="card-title">家常适配食谱库（共 {RECIPES.length} 道，筛出 {filteredRecipes.length} 道）</h3>
        <div className="form-grid form-grid-2" style={{ marginBottom: 12 }}>
          <div style={{ position: 'relative' }}>
            <Search size={16} style={{ position: 'absolute', left: 12, top: 14, color: 'var(--ink-soft)' }} />
            <input
              className="input"
              style={{ paddingLeft: 36 }}
              placeholder="搜菜名或食材，如：鱼、豆腐、山药、无糖"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <select
            className="select"
            value={textureFilter}
            onChange={(e) => setTextureFilter(e.target.value as 'all' | TextureLevel)}
            aria-label="按质地筛选"
          >
            <option value="all">全部质地等级</option>
            <option value="normal">普食（常规柔软）</option>
            <option value="soft">软食（少渣细软）</option>
            <option value="semi_liquid">半流质（稠粥糊羹）</option>
            <option value="pureed">匀浆流质（细泥糊状）</option>
          </select>
        </div>

        <div className="chip-wrap" style={{ marginBottom: 14 }}>
          <button
            type="button"
            className={`chip-btn ${onlySafeNeutropenia ? 'selected' : ''}`}
            onClick={() => setOnlySafeNeutropenia((v) => !v)}
          >
            仅看骨髓抑制食安期可用（全熟）
          </button>
          <button
            type="button"
            className={`chip-btn ${onlyHighProtein ? 'selected' : ''}`}
            onClick={() => setOnlyHighProtein((v) => !v)}
          >
            高蛋白（≥ 18 g/份）
          </button>
        </div>

        <div className="meals-grid">
          {filteredRecipes.map((r) => (
            <article key={r.id} className="card-subtle" style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                <strong style={{ fontSize: '0.96rem' }}>{r.name}</strong>
                <span className="num" style={{ fontSize: '0.78rem', color: 'var(--primary)', fontWeight: 700, whiteSpace: 'nowrap' }}>
                  {r.proteinG} g / {r.kcal} kcal
                </span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                <span className="tag tag-neutral">{SERVING_TEMP_SHORT[r.servingTemp]}</span>
                {r.adaptableTextures.map((t) => (
                  <span key={t} className="tag tag-neutral">{TEXTURE_META[t].short}</span>
                ))}
                {r.safetyTags.includes('avoid_neutropenia') && (
                  <span className="tag tag-urgent">粒缺期禁选</span>
                )}
              </div>
              <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--ink-muted)' }}>{r.whyShort}</p>
              <span style={{ fontSize: '0.77rem', color: 'var(--ink-soft)' }}>
                食材：{r.ingredients.map((i) => i.name).join('、')}
              </span>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
