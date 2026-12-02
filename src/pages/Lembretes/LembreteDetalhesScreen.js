import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  Modal,
  StyleSheet,
  ActivityIndicator,
  Platform,
  Alert,
} from 'react-native';
import { FontAwesome6 } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import globalStyles, {
  WEB_TOUCH_SCROLL_STYLE,
} from '../../../components/StyleSheet/Styles';
import ModalStyle from '../../../components/StyleSheet/ModalStyle';
import CancelButton from '../../../components/common/Buttons/CancelButton';
import SaveButton from '../../../components/common/Buttons/SaveButton';
import ConfirmModal from '../../../components/modals/ShoppingModals/ConfirmModal';
import ItemFormModal from '../../../components/modals/ShoppingModals/ItemFormModal';
import {
  HeaderIconButton,
  HeaderSyncButton,
} from '../../../components/common/HeaderActionButtons';
import { useAppSettings } from '../../context/AppSettingsContext';
import { getReminderOriginInfo } from '../../services/syncService';
import {
  startVoiceNameDictation,
  stopVoiceNameDictation,
  abortVoiceNameDictation,
  formatTranscribedProductName,
} from '../../services/voiceInputService';
import {
  getReminderListById,
  renameReminderList,
  setReminderSaveLocalCopyOnUnlink,
  addReminderListItem,
  updateReminderListItem,
  updateReminderListItemQuantity,
  deleteReminderListItem,
  normalizeCategoryName,
} from '../../storage/shoppingStorage';

function RenameReminderListModal({ visible, initialName = '', onClose, onSubmit }) {
  const { colors } = useAppSettings();
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (visible) {
      setName(initialName || '');
      setError('');
    }
  }, [visible, initialName]);

  const handleSave = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Informe o nome da lista de lembretes.');
      return;
    }
    setError('');
    onSubmit(trimmed);
  };

  return (
    <Modal
      animationType="fade"
      transparent={true}
      visible={visible}
      onRequestClose={onClose}
    >
      <View style={ModalStyle.modalCenteredView}>
        <View
          style={[
            ModalStyle.modalView,
            {
              backgroundColor: colors.card,
              borderColor: colors.borderColor,
              borderWidth: 1,
            },
          ]}
        >
          <Text style={[ModalStyle.modalTitle, { color: colors.textoEscuro }]}>
            Renomear Lista de Lembretes
          </Text>

          <View style={ModalStyle.modalInputContainer}>
            <Text style={[ModalStyle.modalLabel, { color: colors.textoEscuro }]}>
              Nome da lista *
            </Text>
            <TextInput
              style={[
                globalStyles.input,
                {
                  backgroundColor: colors.inputBackground,
                  borderColor: colors.borderColor,
                  color: colors.textoEscuro,
                },
              ]}
              placeholder="Ex: Compra do Mês, Churrasco, Farmácia..."
              placeholderTextColor={colors.textMuted}
              value={name}
              onChangeText={(t) => {
                setName(t);
                if (error) setError('');
              }}
              onSubmitEditing={handleSave}
            />
          </View>

          {error ? (
            <Text style={[localStyles.errorText, { color: colors.logoutRed }]}>
              {error}
            </Text>
          ) : null}

          <View style={ModalStyle.modalButtonContainer}>
            <CancelButton onPress={onClose} style={ModalStyle.modalButton} />
            <SaveButton onPress={handleSave} style={ModalStyle.modalButton} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const ReminderListItemRow = React.memo(function ReminderListItemRow({
  item,
  colors,
  radiusCard,
  borderWidth,
  onEdit,
  onDecrement,
  onIncrement,
  onRequestDelete,
}) {
  const qty = Math.max(1, Number(item.quantity) || 1);
  const unit = item.unit || 'un';
  const notes = item.notes || item.description || '';
  const catName = normalizeCategoryName(item.category);
  const isMinQty = qty <= 1;

  return (
    <View
      style={[
        localStyles.itemCard,
        {
          backgroundColor: colors.card,
          borderColor: colors.borderColor,
          borderRadius: radiusCard,
          borderWidth,
        },
      ]}
    >
      <TouchableOpacity
        style={localStyles.itemMainArea}
        activeOpacity={0.75}
        onPress={() => onEdit(item)}
      >
        <Text style={[localStyles.itemName, { color: colors.textoEscuro }]}>
          {item.name}
        </Text>

        <View style={localStyles.itemMetaRow}>
          <View
            style={[
              localStyles.categoryBadge,
              { backgroundColor: colors.badgeBg || colors.verdeSuave },
            ]}
          >
            <Text
              style={[
                localStyles.categoryBadgeText,
                { color: colors.badgeText || colors.principal },
              ]}
            >
              {catName}
            </Text>
          </View>
          <Text style={[localStyles.itemUnitText, { color: colors.textMuted }]}>
            {qty} {unit}
          </Text>
        </View>

        {notes ? (
          <Text
            style={[localStyles.itemDescription, { color: colors.textMuted }]}
          >
            {notes}
          </Text>
        ) : null}
      </TouchableOpacity>

      <View style={localStyles.itemRightActions}>
        <View
          style={[
            localStyles.quantityStepper,
            {
              backgroundColor: colors.surfaceMuted,
              borderColor: colors.borderColor,
              borderWidth,
            },
          ]}
        >
          <TouchableOpacity
            onPress={() =>
              isMinQty ? onRequestDelete(item) : onDecrement(item)
            }
            style={[localStyles.stepperBtn, { backgroundColor: colors.card }]}
            accessibilityLabel={
              isMinQty
                ? `Excluir ${item.name}`
                : `Diminuir quantidade de ${item.name}`
            }
          >
            <FontAwesome6
              name={isMinQty ? 'trash-can' : 'minus'}
              size={13}
              color={
                isMinQty
                  ? colors.danger || colors.logoutRed
                  : colors.textoEscuro
              }
            />
          </TouchableOpacity>

          <Text style={[localStyles.stepperVal, { color: colors.textoEscuro }]}>
            {qty}
          </Text>

          <TouchableOpacity
            onPress={() => onIncrement(item)}
            style={[localStyles.stepperBtn, { backgroundColor: colors.card }]}
            accessibilityLabel={`Aumentar quantidade de ${item.name}`}
          >
            <FontAwesome6 name="plus" size={13} color={colors.principal} />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
});

export default function LembreteDetalhesScreen({ route, navigation }) {
  const reminderListId = route?.params?.reminderListId;
  const insets = useSafeAreaInsets();
  const bottomPad = Platform.OS === 'web' ? 10 : Math.max(insets.bottom, 10);
  const {
    colors,
    radiusCard,
    radiusButton,
    radiusInput,
    borderWidth,
    openSettings,
    dataVersion,
    syncState,
  } = useAppSettings();
  const [showSaveCopyConfirm, setShowSaveCopyConfirm] = useState(false);

  const [reminderList, setReminderList] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [searchText, setSearchText] = useState('');
  const [quickAddText, setQuickAddText] = useState('');
  const [isListeningVoice, setIsListeningVoice] = useState(false);
  const [voiceFeedback, setVoiceFeedback] = useState('');
  const quickAddInputRef = useRef(null);

  const [isRenameModalVisible, setIsRenameModalVisible] = useState(false);
  const [isItemModalVisible, setIsItemModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [itemToDelete, setItemToDelete] = useState(null);

  const loadReminderList = useCallback(async () => {
    if (!reminderListId) {
      setIsLoading(false);
      return;
    }
    try {
      const found = await getReminderListById(reminderListId);
      setReminderList(found);
    } catch (error) {
      console.error('Erro ao carregar lista de lembretes:', error);
    } finally {
      setIsLoading(false);
    }
  }, [reminderListId]);

  useEffect(() => {
    loadReminderList();
    const unsubscribe = navigation.addListener('focus', loadReminderList);
    return unsubscribe;
  }, [navigation, loadReminderList, dataVersion]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const node = quickAddInputRef.current;
    if (node && typeof node.setAttribute === 'function') {
      node.setAttribute('autocomplete', 'new-password');
      node.setAttribute('data-lpignore', 'true');
      node.setAttribute('data-form-type', 'other');
      node.setAttribute('name', 'reminder_quick_entry_no_autofill');
    }
  }, [reminderList?.id, isLoading]);

  useEffect(() => {
    return () => {
      abortVoiceNameDictation();
    };
  }, []);

  const handleToggleQuickVoice = useCallback(async () => {
    if (isListeningVoice) {
      stopVoiceNameDictation();
      setIsListeningVoice(false);
      return;
    }

    setVoiceFeedback('');
    const { started } = await startVoiceNameDictation({
      onStart: () => {
        setIsListeningVoice(true);
        setVoiceFeedback('');
      },
      onInterimResult: (partialText) => {
        const formatted = formatTranscribedProductName(partialText);
        if (formatted) {
          setQuickAddText(formatted);
        }
      },
      onFinalResult: (finalText) => {
        const formatted = formatTranscribedProductName(finalText);
        if (formatted) {
          setQuickAddText(formatted);
        }
      },
      onEnd: () => {
        setIsListeningVoice(false);
      },
      onError: ({ code, message }) => {
        setIsListeningVoice(false);
        setVoiceFeedback(message || '');
        if (
          code === 'unavailable' ||
          code === 'not-allowed' ||
          code === 'service-not-allowed'
        ) {
          if (
            Platform.OS === 'web' &&
            typeof window !== 'undefined' &&
            typeof window.alert === 'function'
          ) {
            window.alert(`Ditado por Voz\n\n${message}`);
          } else {
            Alert.alert('Ditado por Voz', message);
          }
        }
      },
    });
    if (started) {
      setIsListeningVoice(true);
    }
  }, [isListeningVoice]);

  const items = useMemo(
    () => (Array.isArray(reminderList?.items) ? reminderList.items : []),
    [reminderList]
  );

  const summaryStats = useMemo(() => {
    const totalProducts = items.length;
    const totalUnits = items.reduce(
      (acc, it) => acc + Math.max(1, Number(it.quantity) || 1),
      0
    );
    return {
      totalProducts,
      totalUnits: Math.round(totalUnits * 100) / 100,
    };
  }, [items]);

  // Configure green header matching ListaDetalhesScreen
  useEffect(() => {
    if (!reminderList) return;
    const countLabel = `${items.length} ${items.length === 1 ? 'item' : 'itens'}`;

    navigation.setOptions({
      title: reminderList.name,
      headerTitleAlign: 'left',
      headerLeftContainerStyle: {
        paddingLeft: 2,
        marginRight: 0,
      },
      headerTitleContainerStyle: {
        flex: 1,
        minWidth: 0,
        marginHorizontal: 0,
        paddingRight: 4,
      },
      headerRightContainerStyle: {
        flexShrink: 0,
        paddingRight: 4,
      },
      headerTitle: () => (
        <View style={localStyles.headerTitleWrap}>
          <Text
            style={[
              localStyles.headerTitleName,
              { color: colors.textoPrincipal },
            ]}
            numberOfLines={1}
            ellipsizeMode="tail"
          >
            {reminderList.name}
          </Text>
          <Text
            style={[
              localStyles.headerTitleSub,
              { color: colors.textoPrincipal },
            ]}
            numberOfLines={1}
            ellipsizeMode="tail"
          >
            Lista de Lembretes • {countLabel}
          </Text>
        </View>
      ),
      headerRight: () => (
        <View style={localStyles.headerRightRow}>
          <HeaderSyncButton />
          <HeaderIconButton
            iconName="pen-to-square"
            color={colors.textoPrincipal}
            onPress={() => setIsRenameModalVisible(true)}
            accessibilityLabel="Editar nome da lista de lembretes"
          />
          <HeaderIconButton
            iconName="gear"
            color={colors.textoPrincipal}
            onPress={openSettings}
            accessibilityLabel="Abrir Configurações"
          />
        </View>
      ),
    });
  }, [reminderList, items.length, colors, navigation, openSettings]);

  const handleRenameSubmit = async (newName) => {
    if (!reminderList) return;
    const updated = await renameReminderList(reminderList.id, newName);
    if (updated) {
      setReminderList(updated);
    }
    setIsRenameModalVisible(false);
  };

  const handleOpenAddItem = () => {
    setEditingItem(null);
    setIsItemModalVisible(true);
  };

  const handleOpenEditItem = useCallback((item) => {
    setEditingItem(item);
    setIsItemModalVisible(true);
  }, []);

  const handleSubmitItem = async (itemData) => {
    if (!reminderList) return;
    let updated;
    if (editingItem?.id) {
      updated = await updateReminderListItem(reminderList.id, editingItem.id, {
        name: itemData.name,
        quantity: itemData.quantity,
        unit: itemData.unit,
        category: itemData.category,
        notes: itemData.notes ?? itemData.description ?? '',
      });
    } else {
      updated = await addReminderListItem(reminderList.id, {
        name: itemData.name,
        quantity: itemData.quantity,
        unit: itemData.unit,
        category: itemData.category,
        notes: itemData.notes ?? itemData.description ?? '',
      });
    }
    if (updated) {
      setReminderList(updated);
    }
    setIsItemModalVisible(false);
    setEditingItem(null);
  };

  const handleIncrement = useCallback(
    async (item) => {
      if (!reminderListId) return;
      const updated = await updateReminderListItemQuantity(
        reminderListId,
        item.id,
        1
      );
      if (updated) setReminderList(updated);
    },
    [reminderListId]
  );

  const handleDecrement = useCallback(
    async (item) => {
      if (!reminderListId) return;
      const currentQty = Number(item.quantity) || 1;
      if (currentQty <= 1) return;
      const updated = await updateReminderListItemQuantity(
        reminderListId,
        item.id,
        -1
      );
      if (updated) setReminderList(updated);
    },
    [reminderListId]
  );

  const handleRequestDeleteItem = useCallback((item) => {
    setItemToDelete(item);
  }, []);

  const renderItem = useCallback(
    ({ item }) => (
      <ReminderListItemRow
        item={item}
        colors={colors}
        radiusCard={radiusCard}
        borderWidth={borderWidth}
        onEdit={handleOpenEditItem}
        onDecrement={handleDecrement}
        onIncrement={handleIncrement}
        onRequestDelete={handleRequestDeleteItem}
      />
    ),
    [
      colors,
      radiusCard,
      borderWidth,
      handleOpenEditItem,
      handleDecrement,
      handleIncrement,
      handleRequestDeleteItem,
    ]
  );

  const handleConfirmDeleteItem = async () => {
    if (!reminderList || !itemToDelete) return;
    const updated = await deleteReminderListItem(
      reminderList.id,
      itemToDelete.id
    );
    if (updated) setReminderList(updated);
    setItemToDelete(null);
  };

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

  if (!reminderList) {
    return (
      <View
        style={[
          globalStyles.screen,
          localStyles.centered,
          { backgroundColor: colors.background },
        ]}
      >
        <Text style={[localStyles.emptyTitle, { color: colors.textoEscuro }]}>
          Lista de lembretes não encontrada
        </Text>
        <TouchableOpacity
          style={[localStyles.backButton, { backgroundColor: colors.principal }]}
          onPress={() => navigation.goBack()}
        >
          <Text
            style={[
              localStyles.backButtonText,
              { color: colors.textoPrincipal },
            ]}
          >
            Voltar aos lembretes
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  const query = searchText.trim().toLowerCase();
  const filteredItems = items.filter((item) =>
    query ? item.name.toLowerCase().includes(query) : true
  );

  const summaryText = `Total: ${summaryStats.totalProducts} ${
    summaryStats.totalProducts === 1 ? 'produto' : 'produtos'
  } • ${summaryStats.totalUnits} ${
    summaryStats.totalUnits === 1 ? 'item' : 'itens'
  }`;

  const handleQuickAddItem = async () => {
    if (!reminderList) return;
    const trimmed = String(quickAddText || '').trim();
    if (!trimmed) {
      quickAddInputRef.current?.focus?.();
      return;
    }
    setQuickAddText('');
    quickAddInputRef.current?.focus?.();
    const updated = await addReminderListItem(reminderList.id, {
      name: trimmed,
      quantity: 1,
      unit: 'un',
    });
    if (updated) {
      setReminderList(updated);
    }
    quickAddInputRef.current?.focus?.();
  };

  return (
    <View style={[globalStyles.screen, { backgroundColor: colors.background }]}>
      <View
        style={[
          globalStyles.contentContainer,
          { flex: 1, minHeight: 0, paddingHorizontal: 16, paddingTop: 12 },
        ]}
      >
        {syncState?.isLinked && getReminderOriginInfo(reminderList, syncState) ? (() => {
          const syncOrigin = getReminderOriginInfo(reminderList, syncState);
          const willSaveCopy = Boolean(reminderList?.saveLocalCopyOnUnlink);
          return (
            <View
              style={[
                localStyles.syncContextBar,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.borderColor,
                },
              ]}
            >
              <View
                style={[
                  localStyles.originBadge,
                  {
                    backgroundColor: syncOrigin.isOwn
                      ? colors.verdeSuave
                      : colors.surfaceMuted,
                    borderColor: syncOrigin.isOwn
                      ? colors.principal
                      : colors.borderColor,
                  },
                ]}
              >
                <Text
                  style={[
                    localStyles.originBadgeText,
                    {
                      color: syncOrigin.isOwn
                        ? colors.principal
                        : colors.textoEscuro,
                    },
                  ]}
                  numberOfLines={1}
                >
                  {syncOrigin.label}
                </Text>
              </View>

              {!syncOrigin.isOwn ? (
                <TouchableOpacity
                  onPress={async () => {
                    if (willSaveCopy) {
                      const updated = await setReminderSaveLocalCopyOnUnlink(
                        reminderList.id,
                        false
                      );
                      if (updated) setReminderList(updated);
                    } else {
                      setShowSaveCopyConfirm(true);
                    }
                  }}
                  activeOpacity={0.75}
                  style={[
                    localStyles.syncCopyButton,
                    {
                      backgroundColor: willSaveCopy
                        ? colors.verdeSuave
                        : 'transparent',
                      borderColor: willSaveCopy
                        ? colors.principal
                        : colors.borderColor,
                    },
                  ]}
                >
                  <FontAwesome6
                    name={willSaveCopy ? 'circle-check' : 'copy'}
                    size={12}
                    color={willSaveCopy ? colors.principal : colors.textoEscuro}
                  />
                  <Text
                    style={[
                      localStyles.syncCopyButtonText,
                      {
                        color: willSaveCopy
                          ? colors.principal
                          : colors.textoEscuro,
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {willSaveCopy
                      ? 'Cópia será salva ao sair'
                      : 'Salvar uma cópia deste lembrete'}
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          );
        })() : null}

        {/* Fast Sequential Inline Quick-Add Bar */}
        <View
          style={[
            localStyles.quickAddRow,
            {
              backgroundColor: colors.card,
              borderColor: colors.borderColor,
              borderRadius: radiusInput,
              borderWidth,
            },
          ]}
        >
          <TextInput
            key="quick-add-reminder-input"
            ref={quickAddInputRef}
            style={[localStyles.quickAddInput, { color: colors.textoEscuro }]}
            placeholder="Adicionar lembrete..."
            placeholderTextColor={colors.textMuted}
            value={quickAddText}
            onChangeText={setQuickAddText}
            autoFocus={false}
            returnKeyType="done"
            blurOnSubmit={false}
            submitBehavior="submit"
            autoComplete="off"
            importantForAutofill="no"
            textContentType="none"
            autoCorrect={false}
            spellCheck={false}
            inputMode="text"
            aria-autocomplete="none"
            onKeyPress={(e) => {
              if (Platform.OS === 'web' && e?.nativeEvent?.key === 'Enter') {
                e.preventDefault?.();
                handleQuickAddItem();
              }
            }}
            onSubmitEditing={() => {
              if (Platform.OS !== 'web') {
                handleQuickAddItem();
              }
            }}
            accessibilityLabel="Digite o nome do lembrete para adicionar rapidamente"
          />
          <TouchableOpacity
            onPress={handleToggleQuickVoice}
            {...(Platform.OS === 'web'
              ? { onMouseDown: (e) => e.preventDefault() }
              : {})}
            activeOpacity={0.8}
            style={[
              localStyles.quickMicBtn,
              {
                backgroundColor: isListeningVoice
                  ? colors.dangerSoft
                  : colors.surfaceMuted,
                borderColor: isListeningVoice
                  ? colors.logoutRed
                  : colors.borderColor,
              },
            ]}
            accessibilityLabel={
              isListeningVoice
                ? 'Parar ditado por voz'
                : 'Ditar lembrete por voz'
            }
          >
            <FontAwesome6
              name={isListeningVoice ? 'stop' : 'microphone'}
              size={14}
              color={isListeningVoice ? colors.logoutRed : colors.principal}
            />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={handleQuickAddItem}
            {...(Platform.OS === 'web'
              ? { onMouseDown: (e) => e.preventDefault() }
              : {})}
            disabled={!quickAddText.trim()}
            activeOpacity={0.85}
            style={[
              localStyles.quickAddBtn,
              {
                backgroundColor: colors.principal,
                opacity: quickAddText.trim() ? 1 : 0.5,
              },
            ]}
            accessibilityLabel="Adicionar lembrete"
          >
            <FontAwesome6
              name="plus"
              size={16}
              color={colors.onPrimary || colors.textoPrincipal}
            />
          </TouchableOpacity>
        </View>

        {isListeningVoice || voiceFeedback ? (
          <Text
            style={[
              localStyles.quickVoiceHint,
              {
                color: isListeningVoice ? colors.logoutRed : colors.textMuted,
              },
            ]}
          >
            {isListeningVoice
              ? 'Ouvindo... fale o nome do lembrete'
              : voiceFeedback}
          </Text>
        ) : null}

        {items.length > 0 ? (
          <View
            style={[
              localStyles.searchRow,
              {
                backgroundColor: colors.card,
                borderColor: colors.borderColor,
                borderRadius: radiusInput,
                borderWidth,
              },
            ]}
          >
            <FontAwesome6
              name="magnifying-glass"
              size={14}
              color={colors.textMuted}
            />
            <TextInput
              style={[localStyles.searchInput, { color: colors.textoEscuro }]}
              placeholder="Buscar item nos lembretes..."
              placeholderTextColor={colors.textMuted}
              value={searchText}
              onChangeText={setSearchText}
              autoComplete="off"
              importantForAutofill="no"
              textContentType="none"
              autoCorrect={false}
              inputMode="text"
              aria-autocomplete="none"
            />
            {searchText ? (
              <TouchableOpacity onPress={() => setSearchText('')}>
                <FontAwesome6 name="xmark" size={14} color={colors.textMuted} />
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}

        {filteredItems.length === 0 ? (
          <View style={localStyles.emptyListBox}>
            <View
              style={[
                localStyles.emptyIconBox,
                { backgroundColor: colors.verdeSuave },
              ]}
            >
              <FontAwesome6
                name="clipboard-check"
                size={30}
                color={colors.principal}
              />
            </View>
            <Text style={[localStyles.emptyTitle, { color: colors.textoEscuro }]}>
              {items.length === 0
                ? 'Lista de lembretes vazia'
                : 'Nenhum item encontrado'}
            </Text>
            <Text style={[localStyles.emptySubtitle, { color: colors.textMuted }]}>
              {items.length === 0
                ? 'Digite no campo acima e pressione Enter para adicionar vários lembretes em sequência.'
                : 'Tente limpar o filtro de busca acima.'}
            </Text>
          </View>
        ) : (
          <FlatList
            style={{ flex: 1, minHeight: 0, ...WEB_TOUCH_SCROLL_STYLE }}
            data={filteredItems}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            nestedScrollEnabled={true}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingBottom: 140 }}
            showsVerticalScrollIndicator={false}
          />
        )}
      </View>

      {/* Clean Fixed Bottom Summary Bar */}
      <View
        style={[
          localStyles.fixedSummaryBar,
          {
            backgroundColor: colors.card,
            borderTopColor: colors.principal,
            minHeight: 46 + bottomPad,
            paddingBottom: bottomPad,
          },
        ]}
      >
        <View style={[globalStyles.contentContainer, localStyles.summaryInner]}>
          <View style={localStyles.summaryLeft}>
            <FontAwesome6
              name="clipboard-check"
              size={14}
              color={colors.principal}
              style={{ marginRight: 8 }}
            />
            <Text
              style={[localStyles.summaryText, { color: colors.textoEscuro }]}
              numberOfLines={1}
            >
              {summaryText}
            </Text>
          </View>
        </View>
      </View>

      <ItemFormModal
        visible={isItemModalVisible}
        initialItem={editingItem}
        mode={editingItem ? 'edit' : 'manual'}
        requirePrice={false}
        customTitle={
          editingItem ? 'Editar Item de Lembrete' : 'Novo Item de Lembrete'
        }
        onClose={() => {
          setIsItemModalVisible(false);
          setEditingItem(null);
        }}
        onSubmit={handleSubmitItem}
      />

      <RenameReminderListModal
        visible={isRenameModalVisible}
        initialName={reminderList.name}
        onClose={() => setIsRenameModalVisible(false)}
        onSubmit={handleRenameSubmit}
      />

      <ConfirmModal
        visible={Boolean(itemToDelete)}
        title="Excluir Item de Lembrete"
        message={`Deseja remover "${
          itemToDelete?.name || ''
        }" da lista de lembretes "${reminderList.name}"?`}
        confirmLabel="Excluir"
        onCancel={() => setItemToDelete(null)}
        onConfirm={handleConfirmDeleteItem}
      />

      <ConfirmModal
        visible={showSaveCopyConfirm}
        title="Salvar uma cópia deste lembrete"
        message="Este lembrete continuará sendo atualizado em tempo real enquanto a sincronização estiver ativa. Assim que a sincronização for encerrada, uma cópia independente será salva neste aparelho para você continuar usando."
        confirmLabel="Confirmar"
        onCancel={() => setShowSaveCopyConfirm(false)}
        onConfirm={async () => {
          setShowSaveCopyConfirm(false);
          const updated = await setReminderSaveLocalCopyOnUnlink(
            reminderList.id,
            true
          );
          if (updated) setReminderList(updated);
        }}
      />
    </View>
  );
}

const localStyles = StyleSheet.create({
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  syncContextBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 10,
  },
  originBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  originBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  syncCopyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  syncCopyButtonText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  quickAddRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 14,
    paddingRight: 6,
    paddingVertical: 5,
    marginBottom: 10,
    gap: 6,
  },
  quickAddInput: {
    flex: 1,
    minWidth: 0,
    flexShrink: 1,
    minHeight: 40,
    fontSize: 14.5,
  },
  quickAddBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickMicBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    flexShrink: 0,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickVoiceHint: {
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: -6,
    marginBottom: 8,
    marginLeft: 4,
  },
  backButton: {
    marginTop: 14,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
  },
  backButtonText: {
    fontWeight: 'bold',
  },
  headerTitleWrap: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'column',
    justifyContent: 'center',
    paddingRight: 2,
  },
  headerTitleName: {
    fontSize: 19,
    fontWeight: 'bold',
    flexShrink: 1,
  },
  headerTitleSub: {
    fontSize: 10.5,
    fontWeight: '500',
    opacity: 0.85,
    marginTop: 1,
  },
  headerRightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 2,
  },
  headerIconBtn: {
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    height: 42,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 14,
  },
  emptyListBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  emptyIconBox: {
    width: 68,
    height: 68,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 6,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    padding: 13,
    marginBottom: 10,
    borderWidth: 1,
  },
  itemMainArea: {
    flex: 1,
    marginRight: 8,
  },
  itemName: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  itemMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  categoryBadge: {
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginRight: 8,
  },
  categoryBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  itemUnitText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  itemDescription: {
    fontSize: 12,
    marginTop: 4,
    fontStyle: 'italic',
  },
  itemRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  quantityStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 11,
    borderWidth: 1,
    paddingHorizontal: 3,
    paddingVertical: 3,
  },
  stepperBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepperVal: {
    minWidth: 26,
    textAlign: 'center',
    fontSize: 14,
    fontWeight: 'bold',
    paddingHorizontal: 4,
  },
  deleteItemBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
  bottomActionBar: {
    borderTopWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
  },
  addItemButton: {
    width: '100%',
    height: 46,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addItemButtonText: {
    fontSize: 15,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  fixedSummaryBar: {
    borderTopWidth: 2,
    paddingHorizontal: 16,
    paddingTop: 10,
    justifyContent: 'center',
  },
  summaryInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  summaryText: {
    fontSize: 13.5,
    fontWeight: 'bold',
  },
  errorText: {
    fontSize: 13,
    marginBottom: 8,
    fontWeight: '600',
  },
});
