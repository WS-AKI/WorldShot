import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { Text } from 'react-native';
import { PressableScale } from '@/components/PressableScale';

// jest-expo が reanimated をモックするため、そのままレンダー・操作のみ検証
describe('PressableScale', () => {
  it('renders children', () => {
    const { getByText } = render(
      <PressableScale>
        <Text>Press me</Text>
      </PressableScale>
    );
    expect(getByText('Press me')).toBeTruthy();
  });

  it('calls onPress when pressed', () => {
    const onPress = jest.fn();
    const { getByText } = render(
      <PressableScale onPress={onPress}>
        <Text>Press me</Text>
      </PressableScale>
    );
    fireEvent.press(getByText('Press me'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
