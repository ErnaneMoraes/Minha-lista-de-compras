import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import FontAwesome6 from '@expo/vector-icons/FontAwesome6';
import { useAppSettings } from '../../src/context/AppSettingsContext';

export const HEADER_ICON_SIZE = 22;

export function HeaderIconButton({
  iconName,
  onPress,
  color,
  accessibilityLabel,
  badgeDotColor = null,
  style = null,
}) {
  const { colors } = useAppSettings();
  const iconColor = color || colors.headerText || colors.textoPrincipal;

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      style={[styles.iconButton, style]}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      <FontAwesome6 name={iconName} size={HEADER_ICON_SIZE} color={iconColor} />
      {badgeDotColor ? (
        <View
          style={[
            styles.activeDot,
            {
              backgroundColor: badgeDotColor,
              borderColor: colors.headerBackground || colors.fundoBarra || '#0F172A',
            },
          ]}
        />
      ) : null}
    </TouchableOpacity>
  );
}

export function HeaderSyncButton() {
  const { colors, darkMode, syncState, openSyncModal } = useAppSettings();
  const [isPopoverOpen, setIsPopoverOpen] = useState(false);

  const peers = useMemo(() => {
    if (!Array.isArray(syncState?.participants)) return [];
    return syncState.participants.filter(
      (p) => p?.deviceId && p.deviceId !== syncState?.deviceId
    );
  }, [syncState?.participants, syncState?.deviceId]);

  if (!syncState?.isLinked) {
    return null;
  }

  const peerLabel =
    peers.length > 0
      ? peers.map((p) => p.nickname || 'Outro aparelho').join(', ')
      : 'Aguardando outro aparelho conectar...';

  const activeGreen = darkMode ? '#4ADE80' : '#16A34A';
  const badgeGreen = '#22C55E';

  return (
    <>
      <HeaderIconButton
        iconName="arrows-rotate"
        color={activeGreen}
        badgeDotColor={badgeGreen}
        onPress={() => setIsPopoverOpen(true)}
        accessibilityLabel="Status da sincronização entre aparelhos"
      />

      <Modal
        visible={isPopoverOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsPopoverOpen(false)}
      >
        <Pressable
          style={styles.backdrop}
          onPress={() => setIsPopoverOpen(false)}
        >
          <Pressable
            style={[
              styles.card,
              {
                backgroundColor: colors.fundoCard || colors.surface,
                borderColor: colors.borda || '#334155',
              },
            ]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.cardHeader}>
              <View
                style={[
                  styles.statusBadge,
                  {
                    backgroundColor: darkMode
                      ? 'rgba(34, 197, 94, 0.16)'
                      : '#DCFCE7',
                    borderColor: darkMode ? '#22C55E' : '#86EFAC',
                  },
                ]}
              >
                <View style={[styles.inlineDot, { backgroundColor: badgeGreen }]} />
                <Text
                  style={[
                    styles.statusBadgeText,
                    { color: darkMode ? '#86EFAC' : '#166534' },
                  ]}
                >
                  Sincronização ativa
                </Text>
              </View>
            </View>

            <Text
              style={[
                styles.connectedLabel,
                { color: colors.textoSecundario || '#64748B' },
              ]}
            >
              Conectado com:
            </Text>
            <Text
              style={[
                styles.peerName,
                { color: colors.textoPrincipal || '#0F172A' },
              ]}
            >
              {peerLabel}
            </Text>

            {syncState?.versionWarning ? (
              <View
                style={[
                  styles.warningBox,
                  {
                    backgroundColor: darkMode
                      ? 'rgba(245, 158, 11, 0.14)'
                      : '#FFFBEB',
                    borderColor: darkMode ? '#F59E0B' : '#FCD34D',
                  },
                ]}
              >
                <FontAwesome6
                  name="triangle-exclamation"
                  size={14}
                  color={darkMode ? '#FBBF24' : '#B45309'}
                />
                <Text
                  style={[
                    styles.warningText,
                    { color: darkMode ? '#FDE68A' : '#92400E' },
                  ]}
                >
                  {syncState.versionWarning}
                </Text>
              </View>
            ) : null}

            <View style={styles.actionsRow}>
              <TouchableOpacity
                onPress={() => setIsPopoverOpen(false)}
                style={[
                  styles.secondaryBtn,
                  {
                    borderColor: colors.borda || '#CBD5E1',
                    backgroundColor: colors.fundoSecundario || 'transparent',
                  },
                ]}
              >
                <Text
                  style={[
                    styles.secondaryBtnText,
                    { color: colors.textoPrincipal || '#0F172A' },
                  ]}
                >
                  Fechar
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  setIsPopoverOpen(false);
                  openSyncModal();
                }}
                style={[
                  styles.primaryBtn,
                  { backgroundColor: colors.primary || '#16A34A' },
                ]}
              >
                <FontAwesome6
                  name="arrows-rotate"
                  size={13}
                  color={colors.onPrimary || '#FFFFFF'}
                />
                <Text
                  style={[
                    styles.primaryBtnText,
                    { color: colors.onPrimary || '#FFFFFF' },
                  ]}
                >
                  Sincronizar App
                </Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  activeDot: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 9,
    height: 9,
    borderRadius: 5,
    borderWidth: 1.5,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  inlineDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  connectedLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 3,
  },
  peerName: {
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 14,
  },
  warningBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 14,
  },
  warningText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '600',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 2,
  },
  secondaryBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  secondaryBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  primaryBtn: {
    flex: 1.35,
    minHeight: 42,
    borderRadius: 12,
    flexDirection: 'row',
    gap: 7,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  primaryBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
});
