import { DEFAULT_ESTIMATOR_CONFIG } from '@repo/shared';

export interface EstimatorCalculationResult {
    baseFee: number;
    min: number;
    max: number;
    currency: string;
}

export { DEFAULT_ESTIMATOR_CONFIG };

export function roundToIncrement(value: number, increment: number): number {
    const step = increment > 0 ? increment : 500;
    const rounded = Math.round((value + 1e-9) / step) * step;
    return Math.max(step, rounded);
}

export function calculateEstimate(
    config: Record<string, any>,
    answers: Record<string, string | number>,
): EstimatorCalculationResult {
    const pricing = config?.pricing || DEFAULT_ESTIMATOR_CONFIG.pricing;
    const serviceBases: Record<string, number> =
        pricing?.serviceBases || DEFAULT_ESTIMATOR_CONFIG.pricing.serviceBases;
    const entityFactors: Record<string, number> =
        pricing?.entityFactors || DEFAULT_ESTIMATOR_CONFIG.pricing.entityFactors;
    const booksFactors: Record<string, number> =
        pricing?.booksFactors || DEFAULT_ESTIMATOR_CONFIG.pricing.booksFactors;
    const revenueBandFactors: Record<string, number> =
        pricing?.revenueBandFactors || DEFAULT_ESTIMATOR_CONFIG.pricing.revenueBandFactors;
    const revenueBands: { maxRevenue: number; factor: number }[] =
        Array.isArray(pricing?.revenueBands) && pricing.revenueBands.length > 0
            ? pricing.revenueBands
            : DEFAULT_ESTIMATOR_CONFIG.pricing.revenueBands;

    const serviceKey = String(answers?.service || answers?.service_type || 'external-audit');
    const base = serviceBases[serviceKey] ?? 25000;

    // Resolve revenue factor (either band slug or numeric SAR amount)
    const rawRev = answers?.revenue ?? answers?.revenueBand ?? answers?.revenue_scale;
    let revenueFactor = 1.0;
    if (typeof rawRev === 'number' || (typeof rawRev === 'string' && /^\d+(\.\d+)?$/.test(rawRev))) {
        const revNum = Number(rawRev);
        const sorted = [...revenueBands].sort((a, b) => a.maxRevenue - b.maxRevenue);
        const matched = sorted.find((b) => revNum <= b.maxRevenue) || sorted[sorted.length - 1];
        if (matched) {
            revenueFactor = matched.factor;
        }
    } else if (typeof rawRev === 'string' && rawRev) {
        if (revenueBandFactors[rawRev] !== undefined) {
            revenueFactor = revenueBandFactors[rawRev];
        } else {
            // Check option factor in questions array
            const revQ = (config?.questions || []).find((q: any) => q.id === 'revenue' || q.id === 'revenue_scale');
            const opt = revQ?.options?.find(
                (o: any) => o.id === rawRev || o.value === rawRev,
            );
            if (opt?.factor) {
                revenueFactor = Number(opt.factor);
            }
        }
    }

    const entitiesKey = String(answers?.entities ?? answers?.entity_type ?? '1');
    const entitiesFactor = entityFactors[entitiesKey] ?? 1.0;

    const booksKey = String(answers?.books ?? answers?.books_condition ?? 'monthly');
    const booksFactor = booksFactors[booksKey] ?? 1.0;

    const baseFee = base * revenueFactor * entitiesFactor * booksFactor;
    const spreadPercent =
        typeof config?.spreadPercent === 'number' && config.spreadPercent >= 0
            ? config.spreadPercent
            : 15;
    const roundingTo =
        typeof config?.roundingTo === 'number' && config.roundingTo > 0
            ? config.roundingTo
            : 500;

    const spreadRatio = spreadPercent / 100;
    const rawMin = baseFee * (1 - spreadRatio);
    const rawMax = baseFee * (1 + spreadRatio);

    const min = roundToIncrement(rawMin, roundingTo);
    const max = Math.max(min, roundToIncrement(rawMax, roundingTo));

    return {
        baseFee,
        min,
        max,
        currency: config?.currency || 'SAR',
    };
}
