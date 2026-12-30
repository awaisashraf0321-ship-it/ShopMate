import VoiceSheet from '../../voice/VoiceSheet';
import { screenFill } from '../../theme';
import { StyleSheet, Text, View, Keyboard } from 'react-native';
import React from 'react';
import Toast from 'react-native-toast-message';
import { useSaveEntry } from '../../hooks/useSaveEntry';
import { localDate } from '../../offline/send';
import {
  dateOf,
  idFrom,
  moduleOf,
  noteOf,
  paymentModeOf,
} from '../../helpers/editEntry';
import { missingExpenseField } from '../../helpers/moneyWords';
import Design from '../Business Expense/design';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { GetCategories } from '../../api/ExpenseApi';
import ErrorModal from '../../components/ErrorModal';
import Loader from '../../components/Loader';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';

import { useRef, useEffect } from 'react';
import { t } from '../../i18n';
const LAST_CATEGORY_KEY = 'lastExpenseCategory:business';

const BusinessExpenseScreen = ({ navigation, route }) => {
  // Voice input: the mic in the header opens the panel; the Dashboard mic
  // opens this screen with { startVoice: true }.
  // Opened from a saved expense's Edit button.
  const editing = route?.params?.edit;
  const [voiceOpen, setVoiceOpen] = useState(
    Boolean(route?.params?.startVoice),
  );
  const [amount, setAmount] = useState(
    editing ? String(Number(editing.Amount) || '') : '',
  );
  const [category, setCategory] = useState('');
  const [date, setDate] = useState(() =>
    editing ? dateOf(editing) : new Date(),
  );
  const [note, setNote] = useState(editing ? noteOf(editing) : '');
  const [showDate, setShowDate] = useState(false);
  const [showTime, setShowTime] = useState(false);
  const [open, setOpen] = useState(false);
  const [expenseType, setExpenseType] = useState('');
  // Most expenses are paid in cash, so start there.
  const [paymentMode, setPaymentMode] = useState(
    editing ? paymentModeOf(editing) : 1,
  );
  const [activeExpenseTab, setActiveExpenseTab] = useState(1);
  const [showErrorModal2, setShowErrorModal2] = useState(false);
  const [errorMessage2, setErrorMessage2] = useState('');
  const scrollRef = useRef(null);
  const [visible, setVisible] = useState(false);
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [imageUri3, setImageUri3] = useState(null);
  const [base64Image3, setBase64Image3] = useState(null);
  const [isDescriptionFocused, setDescriptionFoucused] = useState(false);

  const { save, saving } = useSaveEntry({ kind: 'expense', editing });

  const handleExpense = async () => {
    const missing = missingExpenseField({ amount, category });
    if (missing) {
      Toast.show({ type: 'error', text1: missing });
      return;
    }
    const payload = {
      expenseDate: localDate(date),
      expenseType: 2,
      amount: Number(amount),
      paymentMethodId: Number(paymentMode),
      image: base64Image3 || '',
      expenseCategoryId: Number(category),
      moduleId: editing ? moduleOf(editing, 2) : 2,
      discription: note,
    };
    const done = await save({
      body: payload,
      party: categories?.find(c => c.Id === Number(category))?.Name,
      savedText: t('expense.saved'),
      notSavedText: t('expense.notSaved'),
    });
    if (!done) return;
    if (editing) {
      navigation.pop(2); // past the old entry's page, which is gone now
      return;
    }
    AsyncStorage.setItem(LAST_CATEGORY_KEY, String(category)).catch(() => {});
    navigation.goBack();
  };

  const {
    data: categories,
    isLoading: categoriesLoading2,
    error: categoriesError,
  } = useQuery({
    queryKey: ['expenseCategories', 2],
    queryFn: () => GetCategories(2),
  });

  // Start on the category used last time: most people buy the same things.
  useEffect(() => {
    if (category || !categories?.length) return;
    if (editing) {
      const id = idFrom(
        categories,
        editing.ExpenseCategoryId,
        editing.ExpenseCategory,
      );
      if (id != null) setCategory(id);
      return;
    }
    AsyncStorage.getItem(LAST_CATEGORY_KEY)
      .then(saved => {
        const id = Number(saved);
        if (categories.some(c => c.Id === id)) setCategory(id);
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categories]);
  // console.log( categories);
  console.log('Loading:', categoriesLoading2);
  console.log('Error:', categoriesError);

  const handleAmountChange = value => {
    const cleanedValue = value.replace(/[^0-9]/g, '');
    const parts = cleanedValue.split('.');
    if (parts[0].length > 7) return;

    setAmount(cleanedValue);
  };
  const pickFromGallery = () => {
    launchImageLibrary(
      {
        mediaType: 'photo',
        quality: 0.8,
        includeBase64: true,
      },
      async response => {
        if (response.didCancel) return;
        if (response.errorMessage) {
          console.log(response.errorMessage);
        }
        const assets = response?.assets[0];
        if (assets?.uri && assets?.base64) {
          setImageUri3(assets?.uri);
          setBase64Image3(assets?.base64);
        }
      },
    );
  };

  const openCamera = () => {
    launchCamera(
      {
        mediaType: 'photo',
        quality: 0.8,
        saveToPhotos: true,
        includeBase64: true,
      },
      async response => {
        if (response.didCancel) return;
        if (response.errorMessage) {
          console.log(response.errorMessage);
          return;
        }
        const assets = response.assets[0];
        if (assets?.uri && assets?.base64) {
          setImageUri3(assets?.uri);
          setBase64Image3(assets?.base64);
        }
      },
    );
  };
  const imageRemove = () => {
    setImageUri3(null);
    setBase64Image3(null);
  };

  useEffect(() => {
    const KeyboardHide = Keyboard.addListener('keyboardDidHide', () => {
      setDescriptionFoucused(false);
    });
    return () => KeyboardHide.remove();
  }, []);

  const applyVoice = draft => {
    setVoiceOpen(false);
    if (!draft) return;
    if (draft.amount != null) setAmount(String(Math.round(draft.amount)));
    if (draft.categoryId != null) setCategory(draft.categoryId);
    if (draft.paymentMode != null) setPaymentMode(draft.paymentMode);
    if (draft.date) setDate(draft.date);
    if (draft.note) setNote(draft.note);
  };

  return (
    <View style={screenFill}>
      <ErrorModal
        visible={showErrorModal2}
        onClose={() => setShowErrorModal2(false)}
        text={t('common.couldNotSave')}
        errorMessage={errorMessage2}
      />
      <Loader visible={saving} />
      <Design
        title={editing ? t('edit.title') : undefined}
        onVoicePress={editing ? undefined : () => setVoiceOpen(true)}
        paymentMode={paymentMode}
        setPaymentMode={setPaymentMode}
        open={open}
        expenseType={expenseType}
        setExpenseType={setExpenseType}
        setOpen={setOpen}
        amount={amount}
        setAmount={setAmount}
        date={date}
        showDate={showDate}
        showTime={showTime}
        setShowTime={setShowTime}
        setShowDate={setShowDate}
        note={note}
        setNote={setNote}
        category={category}
        setCategory={setCategory}
        navigation={navigation}
        activeExpenseTab={activeExpenseTab}
        categories={categories}
        loading={categoriesLoading2}
        setActiveExpenseTab={setActiveExpenseTab}
        handleExpense={handleExpense}
        handleAmountChange={handleAmountChange}
        setDate={setDate}
        scrollRef={scrollRef}
        visible={visible}
        setVisible={setVisible}
        showPhotoModal={showPhotoModal}
        setShowPhotoModal={setShowPhotoModal}
        pickFromGallery={pickFromGallery}
        openCamera={openCamera}
        imageUri={imageUri3}
        setImageUri={setImageUri3}
        imageRemove={imageRemove}
        isDescriptionFocused={isDescriptionFocused}
        setDescriptionFoucused={setDescriptionFoucused}
      />
      <VoiceSheet
        visible={voiceOpen}
        categories={categories || []}
        onClose={() => setVoiceOpen(false)}
        onApply={applyVoice}
      />
    </View>
  );
};

export default BusinessExpenseScreen;
