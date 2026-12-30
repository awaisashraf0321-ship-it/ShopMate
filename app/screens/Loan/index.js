import { screenFill } from '../../theme';
import { Keyboard, StyleSheet, Text, View } from 'react-native';
import React from 'react';
import Design from './design';
import { useState, useRef } from 'react';
import Toast from 'react-native-toast-message';
import { GAVE, missingPaymentField } from '../../helpers/moneyWords';
import { useSaveEntry } from '../../hooks/useSaveEntry';
import { localDate } from '../../offline/send';
import {
  dateOf,
  idFrom,
  moduleOf,
  noteOf,
  paymentModeOf,
} from '../../helpers/editEntry';
import ErrorModal from '../../components/ErrorModal';
import { Screen } from 'react-native-screens';
import { useModule } from '../../components/ModuleContext';
import { GetLookups } from '../../api/IngoingPayments';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { CustomerDelete } from '../../api/CustomerApi';
import { useEffect } from 'react';
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import { t } from '../../i18n';

const LoanScreen = ({ navigation, route }) => {
  // Opened from a saved entry's Edit button.
  const editing = route?.params?.edit;
  const [amount, setAmount] = useState(
    editing ? String(Number(editing.Amount) || '') : '',
  );
  const [category, setCategory] = useState('');
  // Opened from a customer's page: that customer is already chosen.
  const fromCustomer = route?.params?.customerId != null;
  const [sentTo, setSentTo] = useState(
    route?.params?.customerName ?? editing?.SentTo ?? '',
  );
  // Most payments are cash, so start there.
  const [paymentMode, setPaymentMode] = useState(
    editing ? paymentModeOf(editing) : 1,
  );
  const [note, setNote] = useState(editing ? noteOf(editing) : '');
  const [showDate, setShowDate] = useState(false);
  const [showTime, setShowTime] = useState(false);
  const [date, setDate] = useState(() =>
    editing ? dateOf(editing) : new Date(),
  );
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState(
    route?.params?.customerId ?? null,
  );
  const [visible, setVisible] = useState(false);
  const [search, setSearch] = useState('');
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [imageUri1, setImageUri1] = useState(null);
  const [base64Image1, setBase64Image1] = useState(null);
  const [isDescriptionFocused, setIsDescriptionFocused] = useState(false);
  const [selectedPaymentId3, setSelectedPaymentId3] = useState(null);
  const [deleteModal4, SetDeleteModal4] = useState(false);
  const scrollRef = useRef(null);

  const { selectedModule } = useModule();
  const moduleId = selectedModule === 'Self Expense' ? 1 : 2;
  const { save, saving } = useSaveEntry({ kind: 'gave', editing });
  const handleSave = async () => {
    const missing = missingPaymentField({
      amount,
      party: selectedCustomerId == null ? '' : sentTo,
      words: GAVE,
    });
    if (missing) {
      Toast.show({ type: 'error', text1: missing });
      return;
    }
    const done = await save({
      body: {
        customerId: selectedCustomerId,
        sentTo: sentTo,
        receiptDate: localDate(date),
        amount: Number(amount),
        image: base64Image1 || '',
        paymentMode: Number(paymentMode),
        moduleId: editing ? moduleOf(editing, moduleId) : moduleId,
        description: note,
      },
      party: sentTo,
      savedText: GAVE.saved({
        amount: Number(amount).toLocaleString(),
        name: sentTo,
      }),
      notSavedText: t('money.notSaved'),
    });
    if (!done) return;
    if (editing) {
      navigation.pop(2); // past the old entry's page, which is gone now
    } else if (fromCustomer) {
      navigation.goBack();
    } else {
      navigation.navigate('MainTabs', { screen: 'DashboardTab' });
    }
  };
  const { data: getNames, refetch } = useQuery({
    queryKey: ['getmyLookups'],
    queryFn: () => GetLookups(),
  });

  // Editing: find the customer again, by id or else by name.
  useEffect(() => {
    if (!editing || selectedCustomerId != null) return;
    const id = idFrom(getNames, editing.CustomerId, editing.SentTo);
    if (id != null) setSelectedCustomerId(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [getNames]);

  const queryClient = useQueryClient();

  const deleteCustomer = useMutation({
    mutationFn: id => CustomerDelete(id),

    onMutate: async id => {
      await queryClient.cancelQueries({
        queryKey: ['getmyLookups'],
      });

      const previousData = queryClient.getQueryData(['getmyLookups']);

      queryClient.setQueryData(['getmyLookups'], oldData => {
        return oldData?.filter(item => item.Id !== id);
      });

      return { previousData };
    },

    onError: (error, id, context) => {
      queryClient.setQueryData(['getmyLookups'], context?.previousData);

      console.log('delete api error', error);
    },

    onSuccess: async () => {
      await refetch();
    },

    onSettled: () => {
      queryClient.invalidateQueries({
        queryKey: ['getmyLookups'],
      });
    },
  });
  const cusLength = getNames?.length;

  let cusSearch = [];
  for (let i = 0; i < getNames?.length; i++) {
    if (
      getNames[i].Name.trim()
        .toLowerCase()
        .includes(search.trim().toLowerCase())
    ) {
      cusSearch.push(getNames[i]);
    }
  }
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
          setImageUri1(assets?.uri);
          setBase64Image1(assets?.base64);
          await AsyncStorage.setItem('MygalleryImage', assets?.uri);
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
          setImageUri1(assets?.uri);
          setBase64Image1(assets?.base64);
        }
      },
    );
  };

  const imageRemove = () => {
    setImageUri1(null);
    setBase64Image1(null);
  };

  useEffect(() => {
    const KeyboardHide = Keyboard.addListener('keyboardDidHide', () => {
      setIsDescriptionFocused(false);
    });
    return () => KeyboardHide.remove();
  }, []);

  return (
    <View style={screenFill}>
      <ErrorModal
        visible={showErrorModal}
        onClose={() => setShowErrorModal(false)}
        text={t('money.notSaved')}
        errorMessage={errorMessage}
      />
      <Design
        date={date}
        setDate={setDate}
        showDate={showDate}
        setShowDate={setShowDate}
        showTime={showTime}
        setShowTime={setShowTime}
        note={note}
        setNote={setNote}
        paymentMode={paymentMode}
        setPaymentMode={setPaymentMode}
        sentTo={sentTo}
        setSentTo={setSentTo}
        navigation={navigation}
        amount={amount}
        setAmount={setAmount}
        category={category}
        setCategory={setCategory}
        handleSave={handleSave}
        formTitle={editing ? t('edit.title') : undefined}
        Loading={saving}
        handleAmountChange={handleAmountChange}
        getNames={cusSearch}
        selectedCustomerId={selectedCustomerId}
        setSelectedCustomerId={setSelectedCustomerId}
        visible={visible}
        setVisible={setVisible}
        scrollRef={scrollRef}
        search={search}
        setSearch={setSearch}
        cusLength={cusLength}
        showPhotoModal={showPhotoModal}
        setShowPhotoModal={setShowPhotoModal}
        pickFromGallery={pickFromGallery}
        launchImageLibrary={launchImageLibrary}
        openCamera={openCamera}
        imageUri1={imageUri1}
        imageRemove={imageRemove}
        setImageUri1={setImageUri1}
        isDescriptionFocused={isDescriptionFocused}
        setIsDescriptionFocused={setIsDescriptionFocused}
        deleteCustomer={deleteCustomer}
        selectedPaymentId3={selectedPaymentId3}
        setSelectedPaymentId3={setSelectedPaymentId3}
        deleteModal4={deleteModal4}
        SetDeleteModal4={SetDeleteModal4}
      />
    </View>
  );
};

export default LoanScreen;

const styles = StyleSheet.create({});
