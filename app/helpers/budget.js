// Monthly plan vs what was actually spent, per category.
//
// The plan lives in the Monthly Budget API (entries: category id + amount),
// the real spending in the personal expenses list. We match them by
// category name for the chosen month and turn the gap into plain advice.
import { t, categoryLabel } from '../i18n';

const sameMonth = (value, month, year) => {
  const d = new Date(value);
  return (
    !Number.isNaN(d.getTime()) &&
    d.getMonth() + 1 === month &&
    d.getFullYear() === year
  );
};

/** Category name for an id or a name, using the categories list. */
const nameOf = (value, categories) => {
  if (value == null || value === '') return null;
  const byId = (categories ?? []).find(c => String(c.Id) === String(value));
  return byId ? byId.Name : String(value);
};

/** Plan entries carry the category id (ExpenceCategory) and/or its name. */
const planCategory = (plan, categories) => {
  const byId = (categories ?? []).find(
    c => String(c.Id) === String(plan?.ExpenceCategory),
  );
  return byId?.Name ?? nameOf(plan?.expenceCategory, categories);
};

const expenseCategory = (expense, categories) =>
  nameOf(expense?.ExpenseCategory ?? expense?.ExpenseCategoryId, categories);

/** Rounds a suggestion up to the next Rs 500, so it is easy to remember. */
const roundUp = amount => Math.ceil(amount / 500) * 500;

/**
 * rows: [{ name, planned, spent, status: 'under' | 'over' | 'unplanned' }]
 * (over first, then unplanned, then the rest by planned amount),
 * plus totals for the month.
 */
export const planVsActual = ({ plans, expenses, categories, month, year }) => {
  const byName = new Map();
  const row = name => {
    if (!byName.has(name)) byName.set(name, { name, planned: 0, spent: 0 });
    return byName.get(name);
  };

  (plans ?? [])
    .filter(p => sameMonth(p.Date, month, year))
    .forEach(p => {
      const name = planCategory(p, categories);
      if (name) row(name).planned += Number(p.Amount) || 0;
    });
  (expenses ?? [])
    .filter(e => sameMonth(e.ExpenseDate, month, year))
    .forEach(e => {
      const name = expenseCategory(e, categories);
      if (name) row(name).spent += Number(e.Amount) || 0;
    });

  const order = { over: 0, unplanned: 1, under: 2 };
  const rows = [...byName.values()]
    .map(r => ({
      ...r,
      status:
        r.planned === 0 ? 'unplanned' : r.spent > r.planned ? 'over' : 'under',
    }))
    .filter(r => r.planned > 0 || r.spent > 0)
    .sort(
      (a, b) =>
        order[a.status] - order[b.status] ||
        b.spent - b.planned - (a.spent - a.planned) ||
        b.planned - a.planned,
    );

  return {
    rows,
    planned: rows.reduce((s, r) => s + r.planned, 0),
    spent: rows.reduce((s, r) => s + r.spent, 0),
  };
};

const rs = n => Math.round(n).toLocaleString();

/** Short line under a category: "Rs 500 left" / "Rs 2,500 over" / … */
export const rowStatusText = r => {
  if (r.status === 'unplanned')
    return t('budget.notPlanned', { amount: rs(r.spent) });
  if (r.status === 'over')
    return t('budget.overBy', { amount: rs(r.spent - r.planned) });
  return t('budget.left', { amount: rs(r.planned - r.spent) });
};

/** Up to three plain tips for next month, most important first. */
export const planTips = ({ rows, planned, spent }) => {
  const tips = [];
  rows
    .filter(r => r.status === 'over')
    .forEach(r =>
      tips.push(
        t('budget.tipOver', {
          category: categoryLabel(r.name),
          over: rs(r.spent - r.planned),
          suggest: rs(roundUp(r.spent)),
        }),
      ),
    );
  rows
    .filter(r => r.status === 'unplanned')
    .forEach(r =>
      tips.push(
        t('budget.tipUnplanned', {
          category: categoryLabel(r.name),
          amount: rs(r.spent),
        }),
      ),
    );
  if (!tips.length && spent > 0 && planned > spent) {
    tips.push(t('budget.tipSaved', { amount: rs(planned - spent) }));
  }
  return tips.slice(0, 3);
};
