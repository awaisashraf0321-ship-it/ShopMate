// Entries saved on the phone while there is no internet, waiting to be sent.
//
// An entry stays here until the server confirms it (see send.js). Each one
// belongs to the account that made it, so someone else logging in on the same
// phone neither sees it nor sends it.
import AsyncStorage from '@react-native-async-storage/async-storage';

const LIST_KEY = 'outbox';
const ACCOUNT_KEY = 'accountId';
// Android can't read back very large values, so photos are stored in pieces.
const PIECE = 400000;

let items = [];
let account = null;
let visible = [];
let loading = null;
let queue = Promise.resolve();
const listeners = new Set();

const photoKey = (id, n) => `outbox:photo:${id}:${n}`;

const changed = () => {
  visible = items.filter(item => item.account === account);
  listeners.forEach(listener => listener());
};

export const subscribe = listener => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** This account's waiting entries, oldest first. */
export const getWaiting = () => visible;

export const loadOutbox = () => {
  loading ??= (async () => {
    const [saved, savedAccount] = await Promise.all([
      AsyncStorage.getItem(LIST_KEY),
      AsyncStorage.getItem(ACCOUNT_KEY),
    ]);
    items = saved ? JSON.parse(saved) : [];
    account = savedAccount;
    changed();
  })().catch(error => {
    loading = null; // try again next time, and never overwrite what's there
    throw error;
  });
  return loading;
};

/** Runs one change at a time; memory changes only once the phone has it. */
const change = makeNext => {
  const result = queue.then(async () => {
    await loadOutbox();
    const next = makeNext(items);
    await AsyncStorage.setItem(LIST_KEY, JSON.stringify(next));
    items = next;
    changed();
  });
  queue = result.catch(() => {});
  return result;
};

/** Remembers who is logged in. Called after every log-in. */
export const setAccount = async id => {
  await loadOutbox();
  await AsyncStorage.setItem(ACCOUNT_KEY, String(id));
  account = String(id);
  changed();
};

/**
 * For people already logged in when this feature arrived: their account is
 * learned from the profile, and entries made before that become theirs.
 */
export const learnAccount = async id => {
  await loadOutbox();
  if (account !== null || id == null) return;
  await change(list =>
    list.map(item =>
      item.account === null ? { ...item, account: String(id) } : item,
    ),
  );
  await setAccount(id);
};

export const getAccount = async () => {
  await loadOutbox();
  return account;
};

const savePhoto = async (id, photo) => {
  const pieces = Math.ceil(photo.length / PIECE);
  for (let n = 0; n < pieces; n += 1) {
    await AsyncStorage.setItem(
      photoKey(id, n),
      photo.slice(n * PIECE, (n + 1) * PIECE),
    );
  }
  return pieces;
};

const deletePhoto = async (id, pieces) => {
  for (let n = 0; n < pieces; n += 1) {
    await AsyncStorage.removeItem(photoKey(id, n)).catch(() => {});
  }
};

export const readPhoto = async item => {
  let photo = '';
  for (let n = 0; n < (item.photoPieces ?? 0); n += 1) {
    photo += (await AsyncStorage.getItem(photoKey(item.id, n))) ?? '';
  }
  return photo;
};

/**
 * Keeps an entry on the phone. Resolves to { photoLost } (true when the phone
 * had no room for its photo); rejects when the entry itself was not saved.
 */
export const addWaiting = async ({ kind, body, party, maybeSent = false }) => {
  await loadOutbox();
  const id = `phone-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const { image, ...rest } = body;
  let photoPieces = 0;
  let photoLost = false;
  if (image) {
    try {
      photoPieces = await savePhoto(id, image);
    } catch {
      photoLost = true;
      await deletePhoto(id, Math.ceil(image.length / PIECE));
    }
  }
  try {
    await change(list => [
      ...list,
      { id, account, kind, party, body: rest, photoPieces, maybeSent },
    ]);
  } catch (error) {
    await deletePhoto(id, photoPieces);
    throw error;
  }
  return { photoLost };
};

export const updateWaiting = (id, fields) =>
  change(list =>
    list.map(item => (item.id === id ? { ...item, ...fields } : item)),
  );

export const removeWaiting = async id => {
  const pieces = items.find(item => item.id === id)?.photoPieces ?? 0;
  await change(list => list.filter(item => item.id !== id));
  await deletePhoto(id, pieces);
};
