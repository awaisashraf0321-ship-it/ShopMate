// The offline outbox, against a pretend server behind fetch().
let AsyncStorage;
let outbox;
let send;
let server; // { online, rows, status, loseReply }

const reply = (status, body) => ({
  ok: status < 300,
  status,
  json: async () => body,
  clone: () => reply(status, body),
});

/** Closes and reopens the app: memory is gone, the phone's storage stays. */
const openApp = () => {
  jest.resetModules();
  jest.doMock('@react-native-async-storage/async-storage', () => ({
    __esModule: true,
    default: AsyncStorage,
  }));
  outbox = require('../app/offline/outbox');
  send = require('../app/offline/send');
};

const handle = async (url, options) => {
  if (!server.online) throw new Error('Network request failed');
  const method = options.method ?? 'GET';
  if (method === 'GET') {
    const page = Number(/Page=(\d+)/.exec(url)?.[1]);
    return reply(200, { obj: { data: page === 1 ? server.rows : [] } });
  }
  if (server.status !== 201) {
    return reply(server.status, { Message: 'No good' });
  }
  const removed = /delete\/(\d+)/.exec(url);
  if (removed) {
    if (server.failDelete) return reply(500, {});
    server.rows = server.rows.filter(row => row.Id !== Number(removed[1]));
    return reply(200, { Status: 200 });
  }
  const body = JSON.parse(options.body);
  server.rows.push({
    Id: 100 + server.rows.length,
    SentTo: body.sentTo,
    ReceiptDate: `${body.receiptDate}T00:00:00`,
    Amount: body.amount,
    Description: body.description,
    image: body.image,
    token: options.headers.Authorization,
  });
  if (server.loseReply) {
    jest.spyOn(Date, 'now').mockReturnValue(server.clock + 10000);
    throw new Error('Network request failed');
  }
  return reply(201, { Status: 201 });
};

const entry = (amount, extra = {}) => ({
  kind: 'gave',
  party: 'Ahmed',
  body: {
    customerId: 7,
    sentTo: 'Ahmed',
    receiptDate: '2026-11-18',
    amount,
    paymentMode: 1,
    moduleId: 2,
    description: 'cement',
    image: '',
    ...extra,
  },
});
const amounts = () => server.rows.map(row => row.Amount);

beforeEach(async () => {
  const store = new Map();
  AsyncStorage = {
    getItem: jest.fn(async key => store.get(key) ?? null),
    setItem: jest.fn(async (key, value) => void store.set(key, value)),
    removeItem: jest.fn(async key => void store.delete(key)),
    keys: () => [...store.keys()],
  };
  server = { online: true, rows: [], status: 201, clock: Date.now() };
  global.fetch = jest.fn(handle);
  openApp();
  await outbox.setAccount('user-a');
  await AsyncStorage.setItem('accessToken', 'token-a');
});
afterEach(() => jest.restoreAllMocks());

test('with internet an entry goes straight to the server', async () => {
  expect((await send.saveEntry(entry(500))).status).toBe('saved');
  expect(amounts()).toEqual([500]);
  expect(outbox.getWaiting()).toEqual([]);
});

test('offline entries survive closing the app and are sent once, in order', async () => {
  server.online = false;
  expect((await send.saveEntry(entry(500))).status).toBe('waiting');
  await send.saveEntry(entry(700));
  openApp();
  await outbox.loadOutbox();
  expect(outbox.getWaiting().map(i => i.body.amount)).toEqual([500, 700]);

  expect((await send.sendWaiting()).sent).toBe(0);
  expect(outbox.getWaiting()).toHaveLength(2);

  server.online = true;
  const [first] = await Promise.all([send.sendWaiting(), send.sendWaiting()]);
  expect(first.sent).toBe(2);
  await send.sendWaiting();
  expect(amounts()).toEqual([500, 700]);
  expect(outbox.getWaiting()).toEqual([]);
});

test('two identical offline entries are both kept', async () => {
  server.online = false;
  await send.saveEntry(entry(50));
  await send.saveEntry(entry(50));
  server.online = true;
  await send.sendWaiting();
  expect(amounts()).toEqual([50, 50]);
});

test('an entry whose reply was lost is not sent twice', async () => {
  jest.spyOn(Date, 'now').mockReturnValue(server.clock);
  server.loseReply = true;
  expect((await send.saveEntry(entry(900))).status).toBe('waiting');
  server.loseReply = false;
  expect((await send.sendWaiting()).sent).toBe(1);
  expect(amounts()).toEqual([900]);
  expect(outbox.getWaiting()).toEqual([]);
});

test("another account neither sees nor sends someone's entries", async () => {
  server.online = false;
  await send.saveEntry(entry(500));
  server.online = true;
  await outbox.setAccount('user-b');
  await AsyncStorage.setItem('accessToken', 'token-b');
  expect(outbox.getWaiting()).toEqual([]);
  await send.sendWaiting();
  expect(server.rows).toEqual([]);

  await outbox.setAccount('user-a');
  await AsyncStorage.setItem('accessToken', 'token-a');
  await send.sendWaiting();
  expect(server.rows[0].token).toBe('Bearer token-a');
});

test('nothing is sent while logged out', async () => {
  server.online = false;
  await send.saveEntry(entry(500));
  server.online = true;
  await AsyncStorage.removeItem('accessToken');
  await send.sendWaiting();
  expect(outbox.getWaiting()).toHaveLength(1);
});

test('entries made before the account was known are given to it', async () => {
  await AsyncStorage.removeItem('accountId');
  openApp();
  server.online = false;
  await send.saveEntry(entry(500));
  await outbox.learnAccount('user-a');
  expect(outbox.getWaiting()).toHaveLength(1);
  await outbox.learnAccount('user-b');
  expect(await outbox.getAccount()).toBe('user-a');
});

test('a refused entry stays, with the reason; server trouble keeps trying', async () => {
  server.online = false;
  await send.saveEntry(entry(500));
  server.online = true;
  server.status = 503;
  await send.sendWaiting();
  expect(outbox.getWaiting()[0].error).toBeUndefined();
  server.status = 400;
  expect((await send.sendWaiting()).rejected).toBe(1);
  expect(outbox.getWaiting()[0].error).toBe('No good');
});

test('a large photo is stored in pieces, sent whole and cleaned up', async () => {
  const image = 'x'.repeat(1000001);
  server.online = false;
  await send.saveEntry(entry(500, { image }));
  expect(AsyncStorage.keys().filter(k => /photo/.test(k))).toHaveLength(3);
  server.online = true;
  await send.sendWaiting();
  expect(server.rows[0].image).toBe(image);
  expect(AsyncStorage.keys().filter(k => /photo/.test(k))).toEqual([]);
});

test('when the phone cannot store the entry, saving fails out loud', async () => {
  server.online = false;
  AsyncStorage.setItem.mockRejectedValue(new Error('full'));
  await expect(send.saveEntry(entry(500))).rejects.toThrow('full');
  expect(outbox.getWaiting()).toEqual([]);
});

describe('correcting an entry', () => {
  beforeEach(() => send.saveEntry(entry(500)));
  const fix = () =>
    send.replaceEntry({ kind: 'gave', id: 100, body: entry(550).body });

  test('leaves only the corrected one', async () => {
    expect((await fix()).status).toBe('saved');
    expect(amounts()).toEqual([550]);
  });

  test('never deletes the old one unless the new one is saved', async () => {
    server.status = 400;
    expect((await fix()).status).toBe('failed');
    server.online = false;
    expect((await fix()).status).toBe('offline');
    expect(amounts()).toEqual([500]);
  });

  test('says so when the old one could not be deleted', async () => {
    server.failDelete = true;
    expect((await fix()).status).toBe('oldLeft');
    expect(amounts()).toEqual([500, 550]);
  });
});

test('categories load from the phone when offline', async () => {
  const { withSavedCopy } = require('../app/offline/savedCopy');
  const list = [{ Id: 1, Name: 'Food' }];
  const offline = async () => {
    throw new Error('NO_INTERNET');
  };
  await expect(withSavedCopy('c', offline)).rejects.toThrow('NO_INTERNET');
  await withSavedCopy('c', async () => list);
  expect(await withSavedCopy('c', offline)).toEqual(list);
});

test('a waiting payment counts in the balance, once the list is known', () => {
  const { withWaiting } = require('../app/helpers/khata');
  const waiting = [{ id: 'phone-1', ...entry(300) }];
  expect(withWaiting([{ Id: 1 }], waiting, 'gave')[1]).toMatchObject({
    CustomerId: 7,
    Amount: 300,
    waiting: true,
  });
  expect(withWaiting([], waiting, 'got')).toEqual([]);
  expect(withWaiting(undefined, waiting, 'gave')).toEqual([]);
});
