import { downloadNameFromKey } from './storage-keys';

// ADM-40: CV downloads were named "<uuid>-name.pdf".
describe('downloadNameFromKey', () => {
    const id = '0b6f2f0e-8c3e-4f7a-9d5e-1a2b3c4d5e6f';

    it('drops the unique id in front of the stored name', () => {
        expect(downloadNameFromKey(`nest-next-starter/private/2026-12-05/${id}-cv.pdf`)).toBe('cv.pdf');
        expect(downloadNameFromKey(`${id}-السيرة_الذاتية.pdf`)).toBe('السيرة_الذاتية.pdf');
    });

    it('keeps names that do not start with an id, and never returns an empty name', () => {
        expect(downloadNameFromKey('a/b/cv.pdf')).toBe('cv.pdf');
        expect(downloadNameFromKey(`a/${id}-`)).toBe(`${id}-`);
    });
});
