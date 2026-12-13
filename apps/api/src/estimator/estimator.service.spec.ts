import { EstimatorPublicSchema, EstimateResponseSchema } from '@repo/shared';
import { DEFAULT_ESTIMATOR_CONFIG } from './calculator';
import { EstimatorService } from './estimator.service';

describe('EstimatorService', () => {
    let service: EstimatorService;
    let prisma: any;
    let leadsService: any;

    const approvedConfig = {
        ...DEFAULT_ESTIMATOR_CONFIG,
        status: 'approved' as const,
    };

    beforeEach(() => {
        prisma = {
            section: {
                findUnique: jest.fn().mockResolvedValue({
                    type: 'estimator-config',
                    data: approvedConfig,
                }),
            },
            monitoringEvent: {
                create: jest.fn().mockResolvedValue({ id: 'evt-1' }),
            },
        };
        leadsService = {
            submitQuote: jest.fn(),
        };
        service = new EstimatorService(prisma, leadsService);
    });

    it('getPublicConfig("en") returns non-empty English titles, option labels, and disclaimer', async () => {
        const res = await service.getPublicConfig('en');

        expect(EstimatorPublicSchema.safeParse(res).success).toBe(true);
        expect(res.questions).toHaveLength(DEFAULT_ESTIMATOR_CONFIG.questions.length);
        for (const q of res.questions) {
            expect(q.title.trim().length).toBeGreaterThan(0);
            expect(q.options.length).toBeGreaterThan(0);
            for (const opt of q.options) {
                expect(opt.label.trim().length).toBeGreaterThan(0);
            }
        }
        expect(res.questions[0].title).toBe(DEFAULT_ESTIMATOR_CONFIG.questions[0].title.en);
        expect(res.questions[0].options[0].label).toBe(
            DEFAULT_ESTIMATOR_CONFIG.questions[0].options[0].label.en,
        );
        expect(res.disclaimer).toBe(DEFAULT_ESTIMATOR_CONFIG.disclaimer.en);
    });

    it('getPublicConfig("ar") returns non-empty Arabic titles, option labels, and disclaimer', async () => {
        const res = await service.getPublicConfig('ar');

        expect(EstimatorPublicSchema.safeParse(res).success).toBe(true);
        expect(res.questions[0].title).toBe(DEFAULT_ESTIMATOR_CONFIG.questions[0].title.ar);
        expect(res.questions[0].options[0].label).toBe(
            DEFAULT_ESTIMATOR_CONFIG.questions[0].options[0].label.ar,
        );
        expect(res.disclaimer).toBe(DEFAULT_ESTIMATOR_CONFIG.disclaimer.ar);
    });

    it('computeEstimate returns the disclaimer in the requested language', async () => {
        const body = {
            answers: {
                service: 'external-audit',
                revenue: 'under-5m',
                entities: '1',
                books: 'monthly',
            },
        };

        const en = await service.computeEstimate(body, 'en');
        expect(EstimateResponseSchema.safeParse(en).success).toBe(true);
        expect(en.disclaimer).toBe(DEFAULT_ESTIMATOR_CONFIG.disclaimer.en);

        const ar = await service.computeEstimate(body, 'ar');
        expect(EstimateResponseSchema.safeParse(ar).success).toBe(true);
        expect(ar.disclaimer).toBe(DEFAULT_ESTIMATOR_CONFIG.disclaimer.ar);
    });

    it('uses the requested language default disclaimer when config.disclaimer is missing', async () => {
        prisma.section.findUnique.mockResolvedValue({
            type: 'estimator-config',
            data: { ...approvedConfig, disclaimer: { ar: '', en: '' } },
        });

        const en = await service.computeEstimate(
            { answers: { service: 'external-audit' } },
            'en',
        );
        expect(en.disclaimer).toBe(DEFAULT_ESTIMATOR_CONFIG.disclaimer.en);

        const ar = await service.computeEstimate(
            { answers: { service: 'external-audit' } },
            'ar',
        );
        expect(ar.disclaimer).toBe(DEFAULT_ESTIMATOR_CONFIG.disclaimer.ar);
    });
});
