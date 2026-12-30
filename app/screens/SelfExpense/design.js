import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';

import AmountInput from '../../components/AmountInput';
import CategorySelector from '../../components/CategorySelector';
import NoteInput from '../../components/NoteInput';
import DatePicker from '../../components/DatePicker';
import Loader from '../../components/Loader';
import PaymentMethod from '../../components/PaymentMethod';
import DropdownStylishBtn from '../../components/DropdownStylishBtn';
import SavePayment from '../../components/SavePayment';
import { categoryStyle, theme } from '../../theme';
import { AppText } from '../../ui';
import styles from './style';
import { t } from '../../i18n';

/**
 * Add Expense form, shared by the personal (SelfExpense) and business
 * (Business Expense) screens; only the header text differs.
 * Header row (back + title), then the fields in the order people fill
 * them: amount, category, date, payment method, note. t('expense.save')
 * stays pinned at the bottom.
 */
const Design = ({
  navigation,
  amount,
  setAmount,
  category,
  setCategory,
  note,
  date,
  setDate,
  setNote,
  showDate,
  setShowDate,
  showTime,
  setShowTime,
  paymentMode,
  setPaymentMode,
  categories,
  loading,
  handleExpense,
  handleAmountChange,
  scrollRef,
  visible,
  setVisible,
  showPhotoModal,
  setShowPhotoModal,
  pickFromGallery,
  openCamera,
  imageUri,
  imageRemove,
  setImageUri,
  setDescriptionFoucused,
  title = t('expense.add'),
  subTitle = t('expense.personalShort'),
  onVoicePress,
}) => {
  // The note is optional: a small "Add a note" link until it's wanted.
  const [noteOpen, setNoteOpen] = useState(false);
  const showNote = noteOpen || Boolean(note);

  return (
    <View style={styles.screen}>
      <DropdownStylishBtn
        navigation={navigation}
        showDropdown={false}
        showBack
        Margin={false}
        showPlus={false}
        title={title}
        subTitle={subTitle}
        back={() => navigation.goBack()}
        rightAction={
          onVoicePress
            ? { icon: 'mic', label: t('home.voice'), onPress: onVoicePress }
            : undefined
        }
      />
      <Loader visible={loading} />

      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          ref={scrollRef}
          style={styles.screen}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <AmountInput
            amount={amount}
            setAmount={setAmount}
            currency="Rs"
            amountTitle={t('expense.amount')}
            placeholder="0"
            handleAmountChange={handleAmountChange}
            autoFocus
            onFocus={() => setDescriptionFoucused(true)}
            onBlur={() => setDescriptionFoucused(false)}
          />

          <View style={styles.section}>
            <CategorySelector
              categories={categories || []}
              category={category}
              setCategory={setCategory}
              selectedIcon={categoryStyle}
              visible={visible}
              setVisible={setVisible}
              amount={amount}
              title={t('category.whatFor')}
              inline
            />
          </View>

          <View style={styles.section}>
            <DatePicker
              date={date}
              setDate={setDate}
              showDate={showDate}
              setShowDate={setShowDate}
              showTime={showTime}
              setShowTime={setShowTime}
              timePicker={false}
            />
          </View>

          <View style={styles.section}>
            <PaymentMethod
              paymentMode={paymentMode}
              setPaymentMode={setPaymentMode}
              amount={amount}
              condition
              showPhotoModal={showPhotoModal}
              setShowPhotoModal={setShowPhotoModal}
              pickFromGallery={pickFromGallery}
              openCamera={openCamera}
              imageUri={imageUri}
              imageRemove={imageRemove}
              setImageUri={setImageUri}
            />
          </View>

          {!showNote ? (
            <Pressable
              onPress={() => setNoteOpen(true)}
              style={styles.addNote}
              accessibilityRole="button"
              hitSlop={8}
            >
              <Icon name="add" size={20} color={theme.colors.primary} />
              <AppText variant="bodyStrong" color="primary">
                {t('money.addNote')}
              </AppText>
            </Pressable>
          ) : (
            <View style={styles.section}>
              <NoteInput
                autoFocus={noteOpen && !note}
                note={note}
                setNote={setNote}
                onFocus={() => {
                  setDescriptionFoucused(true);
                  setTimeout(
                    () => scrollRef?.current?.scrollToEnd({ animated: true }),
                    150,
                  );
                }}
                onBlur={() => setDescriptionFoucused(false)}
              />
            </View>
          )}
        </ScrollView>

        <View style={styles.footer}>
          <SavePayment
            amount={amount}
            onPress={handleExpense}
            title={t('expense.save')}
          />
        </View>
      </KeyboardAvoidingView>
    </View>
  );
};

export default Design;
