import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { ErrorRetryBanner } from '@/components/ErrorRetryBanner';

jest.mock('@/contexts/locale-context', () => ({
  useLocale: () => ({ t: (key: string) => key }),
}));

jest.mock('expo-haptics', () => ({ impactAsync: jest.fn() }));

describe('ErrorRetryBanner', () => {
  it('renders message and retry button', () => {
    const onRetry = jest.fn();
    const { getByText } = render(
      <ErrorRetryBanner message="Connection problem." retryLabel="Retry" onRetry={onRetry} />
    );
    expect(getByText('Connection problem.')).toBeTruthy();
    expect(getByText('Retry')).toBeTruthy();
  });

  it('calls onRetry when Retry is pressed', () => {
    const onRetry = jest.fn();
    const { getByText } = render(
      <ErrorRetryBanner message="Error" retryLabel="Retry" onRetry={onRetry} />
    );
    fireEvent.press(getByText('Retry'));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('matches snapshot', () => {
    const { toJSON } = render(
      <ErrorRetryBanner message="Connection problem." retryLabel="Retry" onRetry={() => {}} />
    );
    expect(toJSON()).toMatchSnapshot();
  });
});
