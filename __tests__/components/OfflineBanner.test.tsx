import React from 'react';
import { render } from '@testing-library/react-native';
import { OfflineBanner } from '@/components/OfflineBanner';

jest.mock('@/contexts/locale-context', () => ({
  useLocale: () => ({ t: (key: string) => (key === 'common.offline' ? "You're offline. Check your connection." : key) }),
}));

describe('OfflineBanner', () => {
  it('renders offline message', () => {
    const { getByText } = render(<OfflineBanner />);
    expect(getByText("You're offline. Check your connection.")).toBeTruthy();
  });

  it('matches snapshot', () => {
    const { toJSON } = render(<OfflineBanner />);
    expect(toJSON()).toMatchSnapshot();
  });
});
