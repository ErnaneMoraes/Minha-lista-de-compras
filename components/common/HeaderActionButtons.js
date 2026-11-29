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
    </TouchableOpacity>
  );
}

export function HeaderSyncButton() {
  const { colors, darkMode, syncState, openSyncModal } = useAppSettings();
  const [isPopoverOpen, setIsPopoverOpen] = useState(false);

  const participants = useMemo(
    () =>
      Array.isArray(syncState?.participants) ? syncState.participants : [],
    [syncState?.participants]
  );

  const peers = useMemo(
    () =>
      participants.filter(
        (p) => p?.deviceId && p.deviceId !== syncState?.deviceId
      ),
    [participants, syncState?.deviceId]
  );

  const hasActiveRoom = Boolean(syncState?.isLinked && syncState?.roomId);
  if (!hasActiveRoom) {
    return null;
  }

  const hasConnectedPeer = participants.length >= 2 || peers.length > 0;
  const isWaitingForPeer = !hasConnectedPeer;
  const iconColor = isWaitingForPeer ? '#F59E0B' : '#22C55E';

  const cardBg = colors.card || colors.surface || (darkMode ? '#1D2026' : '#FFFFFF');
  const textPrimary = colors.textoEscuro || (darkMode ? '#E2E2E9' : '#202124');
  const textMuted = colors.textMuted || (darkMode ? '#9AA0A6' : '#5F6368');
  const borderColor = colors.borderColor || (darkMode ? '#323741' : '#DADCE0');
  const primaryBg = colors.principal || colors.primary || '#1A73E8';
  const onPrimaryText = colors.onPrimary || '#FFFFFF';

  const peerLabel = peers
    .map((p) => p.nickname || 'Outro aparelho')
    .join(', ');

  return (
    <>
      <HeaderIconButton
        iconName="arrows-rotate"
        color={iconColor}
        onPress={() => setIsPopoverOpen(true)}
        accessibilityLabel={
          isWaitingForPeer
            ? 'Sincronização aguardando aparelho'
            : 'Sincronização ativa entre aparelhos'
        }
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
                backgroundColor: cardBg,
                borderColor,
              },
            ]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.cardHeader}>
              <View
                style={[
                  styles.statusBadge,
                  isWaitingForPeer
                    ? {
                        backgroundColor: darkMode
                          ? 'rgba(245, 158, 11, 0.16)'
                          : '#FEF3C7',
                        borderColor: '#F59E0B',
                      }
                    : {
                        backgroundColor: darkMode
                          ? 'rgba(34, 197, 94, 0.16)'
                          : '#DCFCE7',
                        borderColor: '#22C55E',
                      },
                ]}
              >
                <View
                  style={[
                    styles.inlineDot,
                    {
                      backgroundColor: isWaitingForPeer
                        ? '#F59E0B'
                        : '#22C55E',
                    },
                  ]}
                />
                <Text
                  style={[
                    styles.statusBadgeText,
                    {
                      color: isWaitingForPeer
                        ? darkMode
                          ? '#FDE68A'
                          : '#92400E'
                        : darkMode
                          ? '#86EFAC'
                          : '#166534',
                    },
                  ]}
                >
                  {isWaitingForPeer
                    ? 'Aguardando aparelho...'
                    : 'Sincronização ativa'}
                </Text>
              </View>
            </View>

            {isWaitingForPeer ? (
              <Text style={[styles.waitingHint, { color: textPrimary }]}>
                Abra Sincronizar App para exibir o QR Code e conectar outro
                aparelho.
              </Text>
            ) : (
              <>
                <Text style={[styles.connectedLabel, { color: textMuted }]}>
                  Conectado com:
                </Text>
                <Text style={[styles.peerName, { color: textPrimary }]}>
                  {peerLabel}
                </Text>
              </>
            )}

            {hasConnectedPeer && syncState?.versionWarning ? (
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
                    borderColor,
                    backgroundColor: 'transparent',
                  },
                ]}
              >
                <Text
                  style={[styles.secondaryBtnText, { color: textPrimary }]}
                >
                  Fechar
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  setIsPopoverOpen(false);
                  openSyncModal();
                }}
                style={[styles.primaryBtn, { backgroundColor: primaryBg }]}
              >
                <FontAwesome6
                  name="arrows-rotate"
                  size={13}
                  color={onPrimaryText}
                />
                <Text style={[styles.primaryBtnText, { color: onPrimaryText }]}>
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
  waitingHint: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
    marginBottom: 16,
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
