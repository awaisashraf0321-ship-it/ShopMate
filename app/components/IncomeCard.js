import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { spacing, useTheme } from '../theme';
import { AppText, Button, Card, TextField } from '../ui';
import { t } from '../i18n';
import { cleanAmount } from '../helpers/salary';

/**
 * Monthly income for the Monthly plan. With no income yet it asks for one
 * (big, can't miss it); afterwards it is one line with a Change button.
 */
export default function IncomeCard({ income, onSave, saving }) {
  const { colors, spacing, sizes } = useTheme();
  const hasIncome = Number(income) > 0;
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState('');

  const open = !hasIncome || editing;

  const save = async () => {
    const ok = await onSave(Number(value));
    if (ok) {
      setEditing(false);
      setValue('');
    }
  };

  if (!open) {
    return (
      <Card key="income-summary" padding="lg" style={styles.incomeCard}>
        <Icon
          name="account-balance-wallet"
          size={sizes.icon.lg}
          color={colors.primary}
        />
        <AppText variant="bodyStrong" style={styles.flex}>
          {t('salary.current', { amount: Number(income).toLocaleString() })}
        </AppText>
        <Button
          title={t('common.change')}
          variant="ghost"
          size="sm"
          fullWidth={false}
          onPress={() => {
            setValue(String(Math.round(Number(income))));
            setEditing(true);
          }}
        />
      </Card>
    );
  }

  return (
    <Card
      key="income-form"
      padding="lg"
      style={{ borderWidth: 2, borderColor: colors.primary }}
    >
      <View style={[styles.row, { gap: spacing.md, marginBottom: spacing.sm }]}>
        <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>
          <Icon
            name="account-balance-wallet"
            size={sizes.icon.lg}
            color={colors.primary}
          />
        </View>
        <View style={styles.flex}>
          <AppText variant="title">{t('salary.title')}</AppText>
          <AppText variant="caption" color="textSecondary">
            {t('salary.why')}
          </AppText>
        </View>
      </View>
      <TextField
        inset={false}
        label={t('salary.amount')}
        icon="payments"
        placeholder="50000"
        keyboardType="number-pad"
        value={value}
        onChangeText={text => setValue(cleanAmount(text))}
      />
      <View style={[styles.row, { gap: spacing.sm }]}>
        {hasIncome ? (
          <Button
            title={t('common.cancel')}
            variant="secondary"
            onPress={() => setEditing(false)}
            style={styles.flex}
          />
        ) : null}
        <Button
          title={t('salary.save')}
          icon="check-circle-outline"
          onPress={save}
          loading={saving}
          disabled={!(Number(value) > 0)}
          style={styles.flex}
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  icon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  incomeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 85,
    gap: spacing.md,
  },
});
