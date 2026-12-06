import { applicationActivityItem } from './recent-activity';

// ADM-36: the query never selected the name, so every recent application read "Applicant".
describe('applicationActivityItem', () => {
    const createdAt = new Date('2026-12-01T10:00:00Z');

    it('shows the applicant name and the job title', () => {
        expect(applicationActivityItem({ id: 'a1', fullName: 'سارة الحربي', createdAt, job: { translations: [{ title: 'مدقق' }] } })).toEqual({
            id: 'a1',
            type: 'application',
            label: 'سارة الحربي',
            subLabel: 'مدقق',
            createdAt: '2026-12-01T10:00:00.000Z',
        });
    });

    it('falls back to "Applicant" and "a job posting" only when there is nothing better', () => {
        const item = applicationActivityItem({ id: 'a2', fullName: '  ', createdAt, job: null });
        expect(item.label).toBe('Applicant');
        expect(item.subLabel).toBe('a job posting');
    });
});
