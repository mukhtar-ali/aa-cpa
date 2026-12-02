import { describe, expect, it } from 'vitest';
import { DEFAULT_ESTIMATOR_CONFIG, EstimatorConfigSchema } from '../src';

// ADM-21: nonsense prices were saved and the public estimate read "500 to 500 SAR".
const withPricing = (pricing: Record<string, unknown>) => ({
    ...DEFAULT_ESTIMATOR_CONFIG,
    pricing: { ...(DEFAULT_ESTIMATOR_CONFIG as any).pricing, ...pricing },
});

describe('EstimatorConfigSchema pricing rules', () => {
    it('accepts the default configuration', () => {
        expect(EstimatorConfigSchema.safeParse(DEFAULT_ESTIMATOR_CONFIG).success).toBe(true);
    });

    it.each([
        ['a negative base fee', { serviceBases: { audit: -100 } }],
        ['a zero factor', { entityFactors: { '1': 0 } }],
        ['unordered revenue bands', { revenueBands: [{ maxRevenue: 20_000_000, factor: 1.4 }, { maxRevenue: 5_000_000, factor: 1 }] }],
    ])('rejects %s', (_label, pricing) => {
        expect(EstimatorConfigSchema.safeParse(withPricing(pricing)).success).toBe(false);
    });

    it('rejects a negative spread and a zero rounding', () => {
        expect(EstimatorConfigSchema.safeParse({ ...DEFAULT_ESTIMATOR_CONFIG, spreadPercent: -5 }).success).toBe(false);
        expect(EstimatorConfigSchema.safeParse({ ...DEFAULT_ESTIMATOR_CONFIG, roundingTo: 0 }).success).toBe(false);
    });
});
