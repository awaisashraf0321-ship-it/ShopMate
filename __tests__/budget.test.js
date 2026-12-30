import { planVsActual, planTips, rowStatusText } from '../app/helpers/budget';
import { salaryUpdateBody, cleanAmount } from '../app/helpers/salary';

jest.mock('../app/api/Profile', () => ({}));

const categories = [
  { Id: 5, Name: 'Food & Groceries' },
  { Id: 1, Name: 'Bill Expense' },
  { Id: 12, Name: 'Transportation' },
];

// November 2026: plan by category id, spending by category name.
const plans = [
  { Id: 1, ExpenceCategory: 5, Amount: 10000, Date: '2026-11-01' },
  { Id: 2, ExpenceCategory: 1, Amount: 6000, Date: '2026-11-02' },
  { Id: 3, ExpenceCategory: 5, Amount: 9999, Date: '2026-10-01' }, // other month
];
const expenses = [
  {
    ExpenseCategory: 'Food & Groceries',
    Amount: 8000,
    ExpenseDate: '2026-11-05',
  },
  {
    ExpenseCategory: 'Food & Groceries',
    Amount: 4500,
    ExpenseDate: '2026-11-20',
  },
  { ExpenseCategory: 'Bill Expense', Amount: 5000, ExpenseDate: '2026-11-10' },
  {
    ExpenseCategory: 'Transportation',
    Amount: 1200,
    ExpenseDate: '2026-11-11',
  },
  { ExpenseCategory: 'Bill Expense', Amount: 700, ExpenseDate: '2026-10-11' }, // other month
];

const result = planVsActual({
  plans,
  expenses,
  categories,
  month: 11,
  year: 2026,
});

test('matches plan and spending per category for the month', () => {
  expect(result.rows.map(r => [r.name, r.planned, r.spent, r.status])).toEqual([
    ['Food & Groceries', 10000, 12500, 'over'],
    ['Transportation', 0, 1200, 'unplanned'],
    ['Bill Expense', 6000, 5000, 'under'],
  ]);
  expect(result.planned).toBe(16000);
  expect(result.spent).toBe(18700);
});

test('plain status and next-month tips', () => {
  expect(rowStatusText(result.rows[0])).toBe(
    `Rs ${(2500).toLocaleString()} over`,
  );
  expect(rowStatusText(result.rows[2])).toBe(
    `Rs ${(1000).toLocaleString()} left`,
  );
  const tips = planTips(result);
  expect(tips[0]).toContain('Food & Groceries');
  expect(tips[0]).toContain((12500).toLocaleString()); // suggest the real spend
  expect(tips[1]).toContain('Transportation');
});

test('saved tip when everything stayed on plan', () => {
  const ok = planVsActual({
    plans,
    expenses: expenses.slice(2, 3),
    categories,
    month: 11,
    year: 2026,
  });
  expect(planTips(ok)).toEqual([
    `Well done: you saved Rs ${(11000).toLocaleString()} against your plan this month.`,
  ]);
});

test('salary update keeps name, email and login number', () => {
  expect(
    salaryUpdateBody({
      user: { FullName: 'Ali', Email: 'x@y.z' },
      details: {
        Email: '03001234567@no-email.shopmate.invalid',
        PhoneNumber: '03001234567',
      },
      rememberedPhone: '03001234567',
      salary: 50000,
    }),
  ).toEqual({
    fullName: 'Ali',
    email: '03001234567@no-email.shopmate.invalid',
    phoneNumber: '03001234567',
    salary: 50000,
  });
  // No name given at sign-up: the API needs one, so use the number.
  expect(
    salaryUpdateBody({ user: {}, rememberedPhone: '03001234567', salary: 1 }),
  ).toEqual({
    fullName: '03001234567',
    email: '03001234567@no-email.shopmate.invalid',
    phoneNumber: '03001234567',
    salary: 1,
  });
  expect(salaryUpdateBody({ user: {}, salary: 1 })).toBeNull();
  expect(cleanAmount('0,50.000 Rs')).toBe('50000');
});
