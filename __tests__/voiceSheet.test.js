import React from 'react';
import { TextInput } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NativeSpeech from '../specs/NativeSpeech';
import VoiceSheet from '../app/voice/VoiceSheet';
import { Button, SegmentedControl } from '../app/ui';

jest.mock('react-native-vector-icons/MaterialIcons', () => 'Icon');
jest.mock('react-native-linear-gradient', () => 'LinearGradient');
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaView: 'SafeAreaView',
}));
jest.mock('../specs/NativeSpeech', () => ({
  __esModule: true,
  default: {
    isAvailable: jest.fn(async () => true),
    requestPermission: jest.fn(async () => true),
    onSpeechEvent: jest.fn(),
    start: jest.fn(),
    stop: jest.fn(),
    cancel: jest.fn(),
  },
}));

const categories = [{ Id: 12, Name: 'Transportation' }];

test('switching to Urdu listens in Urdu, remembers it and fills the form', async () => {
  let hear;
  NativeSpeech.onSpeechEvent.mockImplementation(listener => {
    hear = listener;
    return { remove: jest.fn() };
  });
  const onApply = jest.fn();
  let tree;
  await act(async () => {
    tree = renderer.create(
      <VoiceSheet visible categories={categories} onApply={onApply} />,
    );
  });
  expect(NativeSpeech.start).toHaveBeenLastCalledWith('en-US');

  await act(async () =>
    tree.root.findByType(SegmentedControl).props.onChange('ur'),
  );
  expect(NativeSpeech.start).toHaveBeenLastCalledWith('ur-PK');
  expect(await AsyncStorage.getItem('voiceLanguage')).toBe('ur');

  const heard = 'کل پیٹرول پر پانچ سو روپے نقد';
  await act(async () => {
    hear({ type: 'final', text: heard });
    hear({ type: 'end' });
  });
  expect(tree.root.findByType(TextInput).props.value).toBe(heard);
  await act(async () => tree.root.findByType(Button).props.onPress());
  expect(onApply).toHaveBeenCalledWith(
    expect.objectContaining({ amount: 500, categoryId: 12, paymentMode: 1 }),
  );
  await act(async () => tree.unmount());
});
