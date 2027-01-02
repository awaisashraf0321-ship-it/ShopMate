import React from 'react';
import { StyleSheet, View } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { categoryStyle, useTheme } from '../theme';
import { AppText, Card } from '../ui';
import { categoryLabel, t } from '../i18n';
import { planTips, rowStatusText } from '../helpers/budget';

const rs = n => Math.round(n).toLocaleString();

const Bar = ({ planned, spent, status }) => {
  const { colors, radius } = useTheme();
  const share = planned > 0 ? Math.min(spent / planned, 1) : 1;
  const tone =
    status === 'over'
      ? colors.danger
      : status === 'unplanned'
      ? colors.warning
      : colors.success;
  return (
    <View
      style={[
        styles.track,
        { backgroundColor: colors.surfaceMuted, borderRadius: radius.pill },
      ]}
    >
      <View
        style={{
          width: `${Math.max(share * 100, spent > 0 ? 4 : 0)}%`,
          height: '100%',
          backgroundColor: tone,
          borderRadius: radius.pill,
        }}
      />
    </View>
  );
};

/**
 * "Plan vs what you spent" for one month: a row per category with a bar
 * and "Rs X left / Rs X over", the month's totals, and tips for next month.
 */
export default function PlanVsActual({ result, income }) {
  const { colors, spacing, sizes } = useTheme();
  const { rows, planned, spent } = result;
  const tips = planTips(result);
  const overIncome = Number(income) > 0 && planned > Number(income);

  return (
    <Card style={{ marginHorizontal: spacing.lg }} padding="lg">
      <AppText variant="title">{t('budget.vsTitle')}</AppText>

      {rows.length === 0 ? (
        <AppText
          variant="body"
          color="textSecondary"
          style={{ marginTop: spacing.sm }}
        >
          {t('budget.vsEmpty')}
        </AppText>
      ) : (
        <>
          <AppText
            variant="body"
            color="textSecondary"
            style={{ marginTop: spacing.xs }}
          >
            {t('budget.totalLine', { spent: rs(spent), planned: rs(planned) })}
          </AppText>
          {Number(income) > 0 ? (
            <AppText
              variant="label"
              color={overIncome ? 'danger' : 'textSecondary'}
              style={{ marginTop: spacing.xs }}
            >
              {overIncome
                ? t('budget.overIncome', {
                    amount: rs(planned - Number(income)),
                  })
                : t('budget.incomeLine', {
                    planned: rs(planned),
                    income: rs(income),
                  })}
            </AppText>
          ) : null}

          <View style={{ marginTop: spacing.md, gap: spacing.md }}>
            {rows.map(r => {
              const look = categoryStyle(r.name);
              const tone =
                r.status === 'over'
                  ? 'danger'
                  : r.status === 'unplanned'
                  ? 'warning'
                  : 'success';
              return (
                <View key={r.name} style={[styles.row, { gap: spacing.md }]}>
                  <View style={[styles.icon, { backgroundColor: look.color }]}>
                    <Icon
                      name={look.icon}
                      size={sizes.icon.md}
                      color={look.iconColor}
                    />
                  </View>
                  <View style={styles.flex}>
                    <View style={styles.rowTop}>
                      <AppText
                        variant="bodyStrong"
                        numberOfLines={1}
                        style={styles.flex}
                      >
                        {categoryLabel(r.name)}
                      </AppText>
                      <AppText variant="label" color={tone}>
                        {rowStatusText(r)}
                      </AppText>
                    </View>
                    <Bar
                      planned={r.planned}
                      spent={r.spent}
                      status={r.status}
                    />
                    {r.planned > 0 ? (
                      <AppText variant="caption" color="textSecondary">
                        {t('budget.spentOf', {
                          spent: rs(r.spent),
                          planned: rs(r.planned),
                        })}
                      </AppText>
                    ) : null}
                  </View>
                </View>
              );
            })}
          </View>

          {tips.length ? (
            <View
              style={[
                styles.tips,
                {
                  backgroundColor: colors.primarySoft,
                  padding: spacing.md,
                  gap: spacing.sm,
                  marginTop: spacing.lg,
                },
              ]}
            >
              <View style={[styles.row, { gap: spacing.xs }]}>
                <Icon
                  name="lightbulb-outline"
                  size={sizes.icon.md}
                  color={colors.primary}
                />
                <AppText variant="bodyStrong" color="primary">
                  {t('budget.tipsTitle')}
                </AppText>
              </View>
              {tips.map(tip => (
                <AppText key={tip} variant="body">
                  • {tip}
                </AppText>
              ))}
            </View>
          ) : null}
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  track: { height: 8, overflow: 'hidden', marginVertical: 6 },
  tips: { borderRadius: 16 },
});
