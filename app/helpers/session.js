import { t } from '../i18n';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { login } from '../api/AuthApi';
import { setAccount } from '../offline/outbox';
import { loginFields, pinSecrets } from './phoneAccount';

const REMEMBERED_PHONE = 'rememberedPhone';
const LOGIN_METHOD = 'loginMethod'; // 'pin' | 'password'

/** How the person last logged in, so Profile offers Change PIN or password. */
export const getLoginMethod = async () => {
  try {
    return (await AsyncStorage.getItem(LOGIN_METHOD)) || 'password';
  } catch {
    return 'password';
  }
};

export const setLoginMethod = method =>
  AsyncStorage.setItem(LOGIN_METHOD, method).catch(() => {});

export const getRememberedPhone = async () => {
  try {
    return (await AsyncStorage.getItem(REMEMBERED_PHONE)) || '';
  } catch {
    return '';
  }
};

export const forgetRememberedPhone = () =>
  AsyncStorage.removeItem(REMEMBERED_PHONE).catch(() => {});

/** Plain-language message for a failed request. */
export const friendlyError = (error, fallback = t('common.somethingWrong')) =>
  error?.message === 'NO_INTERNET' ? t('common.noInternet') : fallback;

/** Reads a server message from the API's different response shapes. */
export const serverMessage = data =>
  data?.Message ||
  data?.message ||
  // Validation errors: { errors: { Field: ['what is wrong'] } }
  Object.values(data?.errors ?? {}).flat()[0] ||
  data?.title ||
  '';

/**
 * Logs in with loginFields() and stores the tokens.
 * Resolves to { ok: true, userId } or { ok: false, status, message }.
 */
export const logIn = async fields => {
  const response = await login(fields);
  const data = await response.json().catch(() => ({}));
  if (response.ok && data.Status === 200 && data.obj?.Accesstoken) {
    // First, so entries waiting on this phone never go to the wrong account.
    if (data.obj.UserLoggedInId != null) {
      await setAccount(data.obj.UserLoggedInId);
    }
    await AsyncStorage.setItem('accessToken', data.obj.Accesstoken);
    await AsyncStorage.setItem('refreshToken', data.obj.Refreshtoken);
    return { ok: true, userId: data.obj.UserLoggedInId };
  }
  return { ok: false, status: response.status, message: serverMessage(data) };
};

/** Logs in with phone + PIN and remembers the number for next time. */
export const logInWithPhone = async ({ phone, pin }) => {
  let result;
  for (const secret of pinSecrets(phone, pin)) {
    result = await logIn(loginFields({ phone, secret }));
    // Only "wrong phone or PIN" is worth trying the PIN's other form for.
    if (result.ok || result.status !== 401) break;
  }
  if (result.ok) {
    await AsyncStorage.setItem(REMEMBERED_PHONE, phone);
    await setLoginMethod('pin');
  }
  return result;
};

/** Leaves the login/sign-up screens for the app, with no way "back". */
export const goToApp = navigation => {
  const root = navigation.getParent?.() ?? navigation;
  root.reset({ index: 0, routes: [{ name: 'Main' }] });
};
