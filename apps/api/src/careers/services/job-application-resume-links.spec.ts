import { GetAllJobApplicationsService } from './get-all-job-applications.service';
import { GetJobApplicationByIdService } from './get-job-application-by-id.service';

// QA round 2: CV downloads must be logged, so list/detail responses carry no CV address or signed link at all.

const STORED = 'https://b.s3.amazonaws.com/nest-next-starter/private/d/a.pdf';
const row = (id: string, resumeKey: string | null) => ({
    id,
    jobId: 'j1',
    fullName: 'A B',
    email: 'a@b.co',
    mobile: '+966500000000',
    resumeKey: resumeKey || '',
    resumeName: resumeKey ? 'resume.pdf' : '',
    resumeSize: resumeKey ? 1024 : 0,
    language: 'ar',
    notes: [],
    status: 'pending',
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
    job: { slug: 'dev', translations: [{ language: 'en', title: 'Dev' }, { language: 'ar', title: 'م' }] },
});

describe('job application responses carry no CV address', () => {
    it('the list', async () => {
        const prisma = {
            jobApplication: {
                findMany: jest.fn().mockResolvedValue([row('1', STORED), row('2', null)]),
                count: jest.fn().mockResolvedValue(2),
            },
        };
        const result = await new GetAllJobApplicationsService(prisma as never).execute({ pageNumber: 1, pageSize: 10 } as never);
        expect(JSON.stringify(result)).not.toContain('amazonaws');
        expect(result.items[0]).not.toHaveProperty('resumeKey');
        expect(result.items[0]).not.toHaveProperty('resumeUrl');
        expect(result.items[0].resumeName).toBe('resume.pdf');
    });

    it('the detail', async () => {
        const prisma = { jobApplication: { findUnique: jest.fn().mockResolvedValue(row('1', STORED)) } };
        const result = await new GetJobApplicationByIdService(prisma as never).execute('1');
        expect(JSON.stringify(result)).not.toContain('amazonaws');
        expect(result).not.toHaveProperty('resumeUrl');
    });
});
