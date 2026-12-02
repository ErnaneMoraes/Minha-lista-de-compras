import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { FontAwesome6 } from '@expo/vector-icons';
import globalStyles, {
  WEB_TOUCH_SCROLL_STYLE,
} from '../../components/StyleSheet/Styles';
import { useAppSettings } from '../context/AppSettingsContext';
import {
  loadLists,
  calculateListStats,
  formatCurrency,
  formatMonthYearBR,
} from '../storage/shoppingStorage';

export default function RelatorioScreen({ navigation }) {
  const { colors, radiusCard, borderWidth, cardShadow, dataVersion } =
    useAppSettings();
  const [lists, setLists] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      const loadedLists = await loadLists();
      setLists(loadedLists);
    } catch (error) {
      console.error('Erro ao carregar resumo de gastos:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    const unsubscribe = navigation.addListener('focus', loadData);
    return unsubscribe;
  }, [navigation, loadData, dataVersion]);

  const monthlyEvolution = useMemo(() => {
    const completedLists = lists.filter((list) =>
      Boolean(list?.completed || list?.finalizada)
    );
    const monthTotalsMap = {};
    let totalSpent = 0;

    for (const list of completedLists) {
      const stats = calculateListStats(list);
      totalSpent += stats.estimatedTotal;

      const dateRef = list.createdAt || list.completedAt;
      const { key: monthKey, label: monthLabel } = formatMonthYearBR(dateRef);
      if (!monthTotalsMap[monthKey]) {
        monthTotalsMap[monthKey] = {
          key: monthKey,
          label: monthLabel,
          total: 0,
          listCount: 0,
          itemCount: 0,
        };
      }
      monthTotalsMap[monthKey].total += stats.estimatedTotal;
      monthTotalsMap[monthKey].listCount += 1;
      monthTotalsMap[monthKey].itemCount += stats.totalItems;
    }

    totalSpent = Math.round(totalSpent * 100) / 100;

    const entries = Object.values(monthTotalsMap)
      .map((entry) => ({
        ...entry,
        total: Math.round(entry.total * 100) / 100,
      }))
      .sort((a, b) => b.key.localeCompare(a.key));

    const maxMonthTotal = entries.reduce(
      (max, entry) => (entry.total > max ? entry.total : max),
      0
    );

    return {
      entries,
      totalSpent,
      maxMonthTotal,
    };
  }, [lists]);

  if (isLoading) {
    return (
      <View
        style={[
          globalStyles.screen,
          localStyles.centered,
          { backgroundColor: colors.background },
        ]}
      >
        <ActivityIndicator size="large" color={colors.principal} />
      </View>
    );
  }

  return (
    <ScrollView
      style={[
        globalStyles.screen,
        { backgroundColor: colors.background, ...WEB_TOUCH_SCROLL_STYLE },
      ]}
      contentContainerStyle={[localStyles.scrollContent, { paddingBottom: 140 }]}
      nestedScrollEnabled={true}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View style={globalStyles.contentContainer}>
        <View
          style={[
            localStyles.card,
            cardShadow,
            {
              backgroundColor: colors.card,
              borderColor: colors.borderColor,
              borderRadius: radiusCard,
              borderWidth,
            },
          ]}
        >
          <View style={localStyles.headerRow}>
            <View
              style={[
                localStyles.headerIconWrap,
                { backgroundColor: colors.verdeSuave },
              ]}
            >
              <FontAwesome6
                name="chart-simple"
                size={18}
                color={colors.principal}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text
                style={[localStyles.cardTitle, { color: colors.textoEscuro }]}
              >
                Evolução Mensal
              </Text>
              <Text
                style={[localStyles.cardSubtitle, { color: colors.textMuted }]}
              >
                {monthlyEvolution.entries.length > 0
                  ? `Total acumulado: ${formatCurrency(monthlyEvolution.totalSpent)}`
                  : 'Acompanhe seus gastos mês a mês'}
              </Text>
            </View>
          </View>

          {monthlyEvolution.entries.length === 0 ? (
            <View style={localStyles.emptyBox}>
              <FontAwesome6
                name="calendar-xmark"
                size={30}
                color={colors.textMuted}
              />
              <Text
                style={[localStyles.emptyTitle, { color: colors.textoEscuro }]}
              >
                Nenhuma compra finalizada ainda
              </Text>
              <Text
                style={[localStyles.emptyDesc, { color: colors.textMuted }]}
              >
                Finalize suas listas de compras para visualizar aqui o
                comparativo mensal dos seus gastos.
              </Text>
            </View>
          ) : (
            <View style={localStyles.monthsList}>
              {monthlyEvolution.entries.map((month, index) => {
                const sharePct =
                  monthlyEvolution.totalSpent > 0
                    ? Math.round(
                        (month.total / monthlyEvolution.totalSpent) * 100
                      )
                    : 0;
                const barWidthPct =
                  monthlyEvolution.maxMonthTotal > 0
                    ? Math.max(
                        4,
                        Math.round(
                          (month.total / monthlyEvolution.maxMonthTotal) * 100
                        )
                      )
                    : 0;
                const isLast = index === monthlyEvolution.entries.length - 1;

                return (
                  <View
                    key={month.key}
                    style={[
                      localStyles.monthRow,
                      !isLast && {
                        borderBottomWidth: 1,
                        borderBottomColor: colors.surfaceMuted,
                        paddingBottom: 14,
                        marginBottom: 14,
                      },
                    ]}
                  >
                    <View style={localStyles.monthTopRow}>
                      <View style={{ flex: 1, marginRight: 10 }}>
                        <Text
                          style={[
                            localStyles.monthName,
                            { color: colors.textoEscuro },
                          ]}
                          numberOfLines={1}
                        >
                          {month.label}
                        </Text>
                        <Text
                          style={[
                            localStyles.monthMeta,
                            { color: colors.textMuted },
                          ]}
                          numberOfLines={1}
                        >
                          {month.listCount}{' '}
                          {month.listCount === 1
                            ? 'compra finalizada'
                            : 'compras finalizadas'}{' '}
                          • {month.itemCount}{' '}
                          {month.itemCount === 1 ? 'produto' : 'produtos'}
                        </Text>
                      </View>
                      <View style={localStyles.monthValueWrap}>
                        <Text
                          style={[
                            localStyles.monthAmount,
                            { color: colors.principal },
                          ]}
                        >
                          {formatCurrency(month.total)}
                        </Text>
                        <Text
                          style={[
                            localStyles.monthPct,
                            { color: colors.textMuted },
                          ]}
                        >
                          {sharePct}% do total
                        </Text>
                      </View>
                    </View>

                    <View
                      style={[
                        localStyles.barTrack,
                        { backgroundColor: colors.surfaceMuted },
                      ]}
                    >
                      <View
                        style={[
                          localStyles.barFill,
                          {
                            width: `${barWidthPct}%`,
                            backgroundColor: colors.verdePrincipal,
                          },
                        ]}
                      />
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>
      </View>
    </ScrollView>
  );
}

const localStyles = StyleSheet.create({
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  card: {
    padding: 18,
    marginBottom: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 18,
  },
  headerIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  cardSubtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  monthsList: {
    width: '100%',
  },
  monthRow: {
    width: '100%',
  },
  monthTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  monthName: {
    fontSize: 15,
    fontWeight: '700',
  },
  monthMeta: {
    fontSize: 12,
    marginTop: 2,
  },
  monthValueWrap: {
    alignItems: 'flex-end',
  },
  monthAmount: {
    fontSize: 15,
    fontWeight: 'bold',
  },
  monthPct: {
    fontSize: 11,
    marginTop: 1,
  },
  barTrack: {
    width: '100%',
    height: 9,
    borderRadius: 999,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 999,
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 28,
    paddingHorizontal: 12,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginTop: 12,
    textAlign: 'center',
  },
  emptyDesc: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
  },
});
