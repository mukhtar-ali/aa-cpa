import { plainText } from './plain-text';

describe('plainText', () => {
    it('keeps the words of saved HTML and drops the tags', () => {
        expect(plainText('<p>First &amp; second.</p><p>Third<br/>line</p>')).toBe('First & second. Third line');
    });

    it('leaves ordinary text alone, including signs that are not tags', () => {
        expect(plainText('Revenue < 40 million and > 10 million')).toBe('Revenue < 40 million and > 10 million');
        expect(plainText('سطر أول\nسطر ثان')).toBe('سطر أول\nسطر ثان');
    });
});
