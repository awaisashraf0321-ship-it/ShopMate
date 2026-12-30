import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import Toast from 'react-native-toast-message';

import { theme } from '../theme';
import { AppText, Button, Card } from '../ui';
import { useSendWaiting, useWaiting } from '../hooks/useOutbox';
import { removeWaiting, updateWaiting } from '../offline/outbox';
import { waitingDate } from '../offline/send';
import { categoryLabel, t } from '../i18n';

const { colors, spacing, sizes } = theme;

/**
 * Entries saved on this phone that the server doesn't have yet. Shows nothing
 * when there are none. `show(item)` picks which ones belong on this screen.
 */
const WaitingEntries = ({ show = () => true }) => {
  const entries = useWaiting().filter(show);
  const send = useSendWaiting();
  const [busy, setBusy] = useState(false);
  if (!entries.length) return null;

  const sendNow = async () => {
    setBusy(true);
    try {
      for (const { id, error } of entries) {
        if (error) await updateWaiting(id, { error: null });
      }
      const { sent, rejected } = await send();
      if (!sent) {
        Toast.show({
          type: 'error',
          text1: t('offline.notSent'),
          text2: rejected ? undefined : t('common.noInternet'),
        });
      }
    } finally {
      setBusy(false);
    }
  };

  const askRemove = ({ id }) =>
    Alert.alert(t('offline.removeTitle'), t('offline.removeText'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('delete.button'),
        style: 'destructive',
        onPress: () => removeWaiting(id).catch(() => {}),
      },
    ]);

  return (
    <Card padding="lg" style={styles.card}>
      <View style={styles.row}>
        <Icon name="cloud-off" size={sizes.icon.md} color={colors.warning} />
        <View style={styles.flex}>
          <AppText variant="bodyStrong">
            {t('offline.count', { n: entries.length })}
          </AppText>
          <AppText variant="caption" color="textSecondary">
            {t('offline.savedText')}
          </AppText>
        </View>
      </View>
      {entries.map(item => (
        <View key={item.id} style={[styles.row, styles.entry]}>
          <View style={styles.flex}>
            <AppText variant="label" numberOfLines={1}>
              {item.kind === 'expense' ? categoryLabel(item.party) : item.party}
            </AppText>
            <AppText
              variant="caption"
              color={item.error ? 'danger' : 'textSecondary'}
            >
              {item.error
                ? item.error === 'rejected'
                  ? t('offline.rejected')
                  : item.error
                : waitingDate(item)}
            </AppText>
          </View>
          <AppText
            variant="bodyStrong"
            color={item.kind === 'got' ? 'moneyIn' : 'moneyOut'}
          >
            Rs {Number(item.body.amount).toLocaleString()}
          </AppText>
          <Pressable
            onPress={() => askRemove(item)}
            disabled={busy}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={t('delete.button')}
          >
            <Icon
              name="delete-outline"
              size={sizes.icon.md}
              color={colors.danger}
            />
          </Pressable>
        </View>
      ))}
      <Button
        title={t('offline.sendNow')}
        icon="sync"
        variant="secondary"
        disabled={busy}
        onPress={sendNow}
        style={styles.send}
      />
    </Card>
  );
};

export default WaitingEntries;

const styles = StyleSheet.create({
  card: { marginVertical: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  entry: {
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  flex: { flex: 1 },
  send: { marginTop: spacing.lg },
});
