import { COLORS, Spacing, MIN_TAP_SIZE, Animation, Radius, FontSize } from '@/constants/design';

describe('design constants', () => {
  it('exports COLORS with required keys', () => {
    expect(COLORS.primary).toBe('#00f3ff');
    expect(COLORS.secondary).toBe('#ff0055');
    expect(COLORS.success).toBe('#00ff9d');
    expect(COLORS.bg).toBe('#050508');
    expect(COLORS.text).toBe('#ffffff');
  });

  it('exports Spacing scale', () => {
    expect(Spacing.xs).toBe(4);
    expect(Spacing.sm).toBe(8);
    expect(Spacing.md).toBe(12);
    expect(Spacing.lg).toBe(16);
    expect(Spacing.xl).toBe(24);
  });

  it('MIN_TAP_SIZE meets accessibility guideline', () => {
    expect(MIN_TAP_SIZE).toBeGreaterThanOrEqual(44);
  });

  it('exports Animation durations', () => {
    expect(Animation.fast).toBe(150);
    expect(Animation.normal).toBe(250);
    expect(Animation.slow).toBe(400);
  });

  it('exports Radius values', () => {
    expect(Radius.sm).toBe(8);
    expect(Radius.md).toBe(12);
    expect(Radius.lg).toBe(16);
  });

  it('exports FontSize scale', () => {
    expect(FontSize.body).toBe(14);
    expect(FontSize.title).toBe(18);
  });
});
