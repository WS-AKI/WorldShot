/**
 * GameConfig / GameRules の型とデフォルト値のテスト
 */

import {
  DEFAULT_GAME_CONFIG,
  getDefaultGameConfig,
  type GameConfig,
  type RewardDistribution,
} from '../../src/constants/GameRules';

describe('GameRules / GameConfig', () => {
  describe('DEFAULT_GAME_CONFIG', () => {
    it('has required GameConfig shape', () => {
      expect(DEFAULT_GAME_CONFIG).toMatchObject({
        entryFee: expect.any(Number),
        adminAddress: expect.any(String),
        rewardDistribution: {
          winner: expect.any(Number),
          fee: expect.any(Number),
        },
      });
    });

    it('entryFee is positive number', () => {
      expect(DEFAULT_GAME_CONFIG.entryFee).toBeGreaterThan(0);
    });

    it('rewardDistribution sums make sense (winner + fee)', () => {
      const { winner, fee } = DEFAULT_GAME_CONFIG.rewardDistribution;
      expect(winner).toBeGreaterThanOrEqual(0);
      expect(fee).toBeGreaterThanOrEqual(0);
    });
  });

  describe('getDefaultGameConfig', () => {
    it('returns a valid GameConfig', () => {
      const config = getDefaultGameConfig();
      const assertConfig: GameConfig = config;
      expect(assertConfig.entryFee).toBe(DEFAULT_GAME_CONFIG.entryFee);
      expect(assertConfig.adminAddress).toBeDefined();
      expect(assertConfig.rewardDistribution).toEqual(DEFAULT_GAME_CONFIG.rewardDistribution);
    });

    it('returns new object reference each call', () => {
      const a = getDefaultGameConfig();
      const b = getDefaultGameConfig();
      expect(a).not.toBe(b);
      expect(a).toEqual(b);
    });
  });

  describe('types', () => {
    it('RewardDistribution has winner and fee', () => {
      const rd: RewardDistribution = { winner: 100, fee: 10 };
      expect(rd.winner).toBe(100);
      expect(rd.fee).toBe(10);
    });

    it('GameConfig accepts valid shape', () => {
      const config: GameConfig = {
        entryFee: 100,
        adminAddress: 'So11111111111111111111111111111111111111112',
        rewardDistribution: { winner: 90, fee: 10 },
      };
      expect(config.entryFee).toBe(100);
    });
  });
});
