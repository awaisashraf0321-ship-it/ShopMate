import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import Toast from 'react-native-toast-message';
import { useQueryClient } from '@tanstack/react-query';
import { getWaiting, loadOutbox, subscribe } from '../offline/outbox';
import { sendWaiting } from '../offline/send';
import { t } from '../i18n';

const RETRY_EVERY = 30000;

// Everything on screen that a new, changed or sent entry can alter.
const AFFECTED = [
  'expenses',
  'outgoingPayments',
  'incomingPayments',
  'expenseDashboard',
  'paymentDashboard',
  'balanceSummary',
  'spendingGraph',
];

export const refreshEntries = queryClient =>
  AFFECTED.forEach(key => queryClient.invalidateQueries({ queryKey: [key] }));

/** Entries waiting on this phone for internet. */
export const useWaiting = () => useSyncExternalStore(subscribe, getWaiting);

/** send() sends what is waiting and says how it went. */
export const useSendWaiting = () => {
  const queryClient = useQueryClient();
  return useCallback(async () => {
    const result = await sendWaiting();
    if (result.sent) {
      refreshEntries(queryClient);
      Toast.show({
        type: 'success',
        text1: t('offline.sent', { n: result.sent }),
      });
    }
    return result;
  }, [queryClient]);
};

/** Mounted once while logged in: sends on opening the app and every 30 s. */
export const OutboxSender = () => {
  const send = useSendWaiting();
  const waiting = useWaiting().some(item => !item.error);

  useEffect(() => {
    loadOutbox()
      .then(send)
      .catch(() => {});
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') send();
    });
    return () => subscription.remove();
  }, [send]);

  useEffect(() => {
    if (!waiting) return undefined;
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') send();
    }, RETRY_EVERY);
    return () => clearInterval(timer);
  }, [waiting, send]);

  return null;
};
