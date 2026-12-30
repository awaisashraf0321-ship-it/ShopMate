// Sending expenses and payments: straight away, later from the outbox, or as
// a corrected copy of an old entry.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiFetch } from '../api/ApiClient';
import { API_END_POINTS } from '../api/apiEndPoints';
import { GetExpenses } from '../api/ExpenseApi';
import { GetOutgoingPayments } from '../api/OutgoingPaymentsApi';
import { GetIngoingPayments } from '../api/IngoingPayments';
import { serverMessage } from '../helpers/session';
import { fetchAllPages } from '../helpers/lists';
import {
  addWaiting,
  getWaiting,
  loadOutbox,
  readPhoto,
  removeWaiting,
  updateWaiting,
} from './outbox';

const TIMEOUT = 20000;
// With no internet a request fails at once. A slower failure may mean the
// server got the entry but its answer was lost.
const SURE_FAILURE = 3000;

/** Date as the person sees it, "2026-11-18" (toISOString would shift it). */
export const localDate = date =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');

const KINDS = {
  expense: {
    post: API_END_POINTS.POST_EXPENSES,
    remove: API_END_POINTS.DELETE_EXPENSES,
    list: (body, ...page) => GetExpenses(body.expenseType, 0, ...page),
    describe: row => [row.ExpenseDate, row.ExpenseCategory],
    date: body => body.expenseDate,
    note: body => body.discription,
  },
  gave: {
    post: API_END_POINTS.OUTGOING_PAYMENT,
    remove: API_END_POINTS.DELETE_OUTGOING_PAYMENTS,
    list: (_body, ...page) => GetOutgoingPayments(0, ...page),
    describe: row => [row.ReceiptDate, row.SentTo],
    date: body => body.receiptDate,
    note: body => body.description,
  },
  got: {
    post: API_END_POINTS.INCOMING_PAYMENTS,
    remove: API_END_POINTS.DELETE_INGOING_PAYMENTS,
    list: (_body, ...page) => GetIngoingPayments(0, ...page),
    describe: row => [row.ReceiptDate, row.ReceivedFrom],
    date: body => body.receiptDate,
    note: body => body.description,
  },
};

export const waitingDate = item => KINDS[item.kind].date(item.body);
export const waitingNote = item => KINDS[item.kind].note(item.body);

/**
 * One request. status: 'saved' | 'rejected' (the server said no) |
 * 'later' (server trouble or logged out) | 'offline'.
 * maybeSent: the server may have done it although we got no clear answer.
 */
const request = async (endpoint, body) => {
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT);
  try {
    const response = await apiFetch(endpoint, {
      method: 'POST',
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: controller.signal,
    });
    const data = await response.json().catch(() => null);
    const code = response.ok ? data?.Status ?? 200 : response.status;
    if (code === 200 || code === 201) return { status: 'saved' };
    const later = code === 401 || code === 408 || code === 429 || code >= 500;
    return {
      status: later ? 'later' : 'rejected',
      maybeSent: code >= 500,
      message: serverMessage(data),
    };
  } catch {
    return {
      status: 'offline',
      maybeSent: Date.now() - started > SURE_FAILURE,
    };
  } finally {
    clearTimeout(timer);
  }
};

/**
 * Saves a new entry, on the phone when there is no internet.
 * status: 'saved' | 'waiting' | 'failed', with photoLost or message.
 */
export const saveEntry = async ({ kind, body, party }) => {
  const result = await request(KINDS[kind].post, body);
  if (result.status === 'saved') return result;
  if (result.status !== 'offline') {
    return { status: 'failed', message: result.message };
  }
  const { photoLost } = await addWaiting({
    kind,
    body,
    party,
    maybeSent: result.maybeSent,
  });
  return { status: 'waiting', photoLost };
};

/**
 * Corrects a saved entry. The server has no "update" for these, so the
 * corrected entry is saved first and only then is the old one deleted: if
 * anything fails in between there is one entry too many, never one too few.
 * status: 'saved' | 'oldLeft' | 'offline' | 'unsure' | 'failed'
 */
export const replaceEntry = async ({ kind, id, body }) => {
  const saved = await request(KINDS[kind].post, body);
  if (saved.status === 'offline') {
    return { status: saved.maybeSent ? 'unsure' : 'offline' };
  }
  if (saved.status !== 'saved') {
    return { status: 'failed', message: saved.message };
  }
  const endpoint = KINDS[kind].remove.replace('{id}', id);
  for (let attempt = 0; attempt < 2; attempt += 1) {
    if ((await request(endpoint)).status === 'saved') {
      return { status: 'saved' };
    }
  }
  return { status: 'oldLeft' };
};

const same = (a, b) =>
  String(a ?? '')
    .trim()
    .toLowerCase() ===
  String(b ?? '')
    .trim()
    .toLowerCase();

/** Did an earlier try reach the server after all? */
const isOnServer = async ({ kind, body, party }) => {
  const { list, describe, date, note } = KINDS[kind];
  const rows = await fetchAllPages(async (page, pageSize) => {
    const response = await list(body, page, pageSize);
    if (!response.ok) throw new Error('Could not check');
    return (await response.json())?.obj?.data ?? [];
  });
  return rows.some(row => {
    const [rowDate, rowParty] = describe(row);
    return (
      String(rowDate).slice(0, 10) === date(body) &&
      Number(row.Amount) === Number(body.amount) &&
      same(rowParty, party) &&
      same(row.Description, note(body))
    );
  });
};

const sendAll = async () => {
  await loadOutbox();
  let sent = 0;
  let rejected = 0;
  for (const item of getWaiting()) {
    if (item.error) continue;
    if (!(await AsyncStorage.getItem('accessToken'))) break;
    // Removed, or another account logged in, while we were sending.
    if (!getWaiting().some(({ id }) => id === item.id)) continue;

    if (item.maybeSent) {
      const arrived = await isOnServer(item).catch(() => null);
      if (arrived === null) break;
      if (arrived) {
        await removeWaiting(item.id);
        sent += 1;
        continue;
      }
    }
    // Noted first, in case the app is closed before the answer comes.
    await updateWaiting(item.id, { maybeSent: true });
    const image = await readPhoto(item);
    const result = await request(KINDS[item.kind].post, {
      ...item.body,
      image,
    });
    if (result.status === 'saved') {
      await removeWaiting(item.id);
      sent += 1;
    } else if (result.status === 'rejected') {
      await updateWaiting(item.id, {
        maybeSent: false,
        error: result.message || 'rejected',
      });
      rejected += 1;
    } else {
      await updateWaiting(item.id, {
        maybeSent: Boolean(item.maybeSent || result.maybeSent),
      });
      // Server trouble with one entry must not hold up the others.
      if (result.status === 'offline' || !result.maybeSent) break;
    }
  }
  return { sent, rejected };
};

let sending = null;

/** Sends what is waiting; two calls at once share one round. */
export const sendWaiting = () => {
  sending ??= sendAll()
    .catch(() => ({ sent: 0, rejected: 0 }))
    .finally(() => {
      sending = null;
    });
  return sending;
};
