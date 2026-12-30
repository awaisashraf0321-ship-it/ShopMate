import React from 'react';
import { Platform, TextInput } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import {
  create,
  diff,
} from 'react-native/Libraries/ReactNative/ReactFabricPublicInstance/ReactNativeAttributePayload';

import TextField from '../app/ui/TextField';

jest.mock('react-native-vector-icons/MaterialIcons', () => 'Icon');

const attributes = { style: { lineHeight: true, fontSize: true } };
const inputStyle = () => {
  let tree;
  act(() => {
    tree = ReactTestRenderer.create(
      <TextField label="Name" value="Ali" onChangeText={() => {}} />,
    );
  });
  return tree.root.findByType(TextInput).props.style;
};

const realOS = Platform.OS;
afterEach(() => {
  Platform.OS = realOS;
});

// A null or missing lineHeight ends up as 0 on Android: invisible text.
test('Android always gets a real line height', () => {
  Platform.OS = 'android';
  const style = inputStyle();
  expect(create({ style }, attributes)).toEqual({
    fontSize: 15,
    lineHeight: 22,
  });
  // Also when an input already on screen had none (Fast Refresh).
  expect(
    diff({ style: [{ fontSize: 15 }] }, { style }, attributes).lineHeight,
  ).toBe(22);
});

test('iOS gets no line height', () => {
  Platform.OS = 'ios';
  expect(create({ style: inputStyle() }, attributes)).toEqual({ fontSize: 15 });
});
