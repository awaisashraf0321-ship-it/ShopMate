import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { replaceEntry, saveEntry } from '../app/offline/send';
import SelfExpense from '../app/screens/SelfExpense';
import BusinessExpense from '../app/screens/Business Expense';
import Gave from '../app/screens/Loan';
import Got from '../app/screens/MarkAttendance';

jest.mock('../app/screens/SelfExpense/design', () => 'Form');
jest.mock('../app/screens/Business Expense/design', () => 'Form');
jest.mock('../app/screens/Loan/design', () => 'Form');
jest.mock('../app/screens/MarkAttendance/design', () => 'Form');
jest.mock('../app/voice/VoiceSheet', () => 'VoiceSheet');
jest.mock('../app/components/Loader', () => 'Loader');
jest.mock('../app/components/ErrorModal', () => 'ErrorModal');
jest.mock('@react-navigation/native', () => ({ useFocusEffect: jest.fn() }));
jest.mock('react-native-image-picker', () => ({}));
jest.mock('react-native-toast-message', () => ({ show: jest.fn() }));
jest.mock('react-native-screens', () => ({}));
jest.mock('../app/components/ModuleContext', () => ({
  useModule: () => ({ selectedModule: 'Business Expense' }),
}));
jest.mock('../app/api/ExpenseApi', () => ({
  GetCategories: async () => [
    { Id: 5, Name: 'Food & Groceries' },
    { Id: 12, Name: 'Transportation' },
  ],
}));
jest.mock('../app/api/IngoingPayments', () => ({
  GetLookups: async () => [{ Id: 7, Name: 'Ahmed' }],
}));
jest.mock('../app/offline/send', () => ({
  ...jest.requireActual('../app/offline/send'),
  saveEntry: jest.fn(async () => ({ status: 'waiting' })),
  replaceEntry: jest.fn(async () => ({ status: 'saved' })),
}));

let tree;
const open = async (Screen, params) => {
  const navigation = {
    pop: jest.fn(),
    goBack: jest.fn(),
    navigate: jest.fn(),
  };
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity } },
  });
  await act(async () => {
    tree = renderer.create(
      <QueryClientProvider client={client}>
        <Screen navigation={navigation} route={{ params }} />
      </QueryClientProvider>,
    );
  });
  await act(async () => new Promise(resolve => setTimeout(resolve, 0)));
  return { navigation, form: () => tree.root.findByType('Form').props };
};
afterEach(async () => {
  await act(async () => tree.unmount());
  jest.clearAllMocks();
});

test.each([
  ['personal', SelfExpense, 1],
  ['business', BusinessExpense, 2],
])('editing a %s expense starts from what was saved', async (_n, Screen, m) => {
  const record = {
    Id: 40,
    Amount: 1200,
    ExpenseCategory: 'Transportation',
    PaymentMethod: 'Bank Transfer',
    ExpenseDate: '2026-11-17T00:00:00',
    Description: 'Petrol',
    ModuleId: m,
  };
  const { navigation, form } = await open(Screen, { edit: record });
  expect(form().category).toBe(12);
  await act(async () => form().setAmount('1500'));
  await act(async () => form().handleExpense());
  expect(replaceEntry).toHaveBeenCalledWith({
    kind: 'expense',
    id: 40,
    body: {
      expenseDate: '2026-11-17',
      expenseType: m,
      image: '',
      amount: 1500,
      paymentMethodId: 2,
      expenseCategoryId: 12,
      moduleId: m,
      discription: 'Petrol',
    },
  });
  expect(saveEntry).not.toHaveBeenCalled();
  expect(navigation.pop).toHaveBeenCalledWith(2);
});

test.each([
  ['gave', Gave, 'SentTo', 'sentTo', 'handleSave'],
  ['got', Got, 'ReceivedFrom', 'receivedFrom', 'handleIncomingPayments'],
])('editing "%s" finds the customer and keeps the day', async (...args) => {
  const [kind, Screen, field, sent, saveName] = args;
  const { form } = await open(Screen, {
    edit: {
      Id: 9,
      Amount: 500,
      [field]: 'Ahmed',
      Paymentmode: 'Credit Card',
      ReceiptDate: '2026-11-17T00:00:00',
      Module: 'SelfExpense',
    },
  });
  await act(async () => form()[saveName]());
  expect(replaceEntry).toHaveBeenCalledWith({
    kind,
    id: 9,
    body: expect.objectContaining({
      customerId: 7,
      [sent]: 'Ahmed',
      receiptDate: '2026-11-17',
      amount: 500,
      paymentMode: 3,
      moduleId: 1,
    }),
  });
});

test('a new entry saved offline closes the form; a double tap saves once', async () => {
  const { navigation, form } = await open(Gave, {
    customerId: 7,
    customerName: 'Ahmed',
  });
  await act(async () => form().setAmount('300'));
  const { handleSave } = form();
  await act(async () => Promise.all([handleSave(), handleSave()]));
  expect(saveEntry).toHaveBeenCalledTimes(1);
  expect(navigation.goBack).toHaveBeenCalledTimes(1);
});
