import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { OnboardingScreen } from '@/components/OnboardingScreen';

jest.mock('react-native/Libraries/Utilities/Dimensions', () => ({
  get: () => ({ width: 390, height: 844 }),
  addEventListener: jest.fn(),
  removeEventListener: jest.fn(),
}));

jest.mock('@/contexts/locale-context', () => ({
  useLocale: () => ({
    t: (key: string) => {
      const map: Record<string, string> = {
        'onboarding.title1': 'WorldShot',
        'onboarding.body1': 'Photo Battle. Earn SKR.',
        'onboarding.title2': 'How it works',
        'onboarding.body2': 'Connect wallet and battle.',
        'onboarding.skip': 'Skip',
        'onboarding.next': 'Next',
        'onboarding.getStarted': 'Get started',
      };
      return map[key] ?? key;
    },
  }),
}));

describe('OnboardingScreen', () => {
  it('renders first slide content', () => {
    const onComplete = jest.fn();
    const { getByText } = render(<OnboardingScreen onComplete={onComplete} />);
    expect(getByText('WorldShot')).toBeTruthy();
    expect(getByText('Photo Battle. Earn SKR.')).toBeTruthy();
  });

  it('Skip calls onComplete', () => {
    const onComplete = jest.fn();
    const { getByText } = render(<OnboardingScreen onComplete={onComplete} />);
    fireEvent.press(getByText('Skip'));
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('matches snapshot', () => {
    const { toJSON } = render(<OnboardingScreen onComplete={() => {}} />);
    expect(toJSON()).toMatchSnapshot();
  });
});
