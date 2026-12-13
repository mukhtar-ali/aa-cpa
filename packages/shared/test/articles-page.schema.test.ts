import { describe, expect, it } from 'vitest';
import { ArticlesPageWebSchema } from '../src';

const sampleArticle = {
    id: 'art-1',
    slug: 'zakat-guide',
    title: 'Zakat Guide',
    category: 'Zakat & Tax',
    date: '2026-11-01',
    readingMinutes: 4,
    image: { src: '/uploads/test.webp', alt: 'Zakat Guide', width: 800, height: 600 },
    href: '/en/articles/zakat-guide',
    excerpt: 'Everything you need to know.',
    isFeatured: true,
    isCaseStory: false,
    isFallback: false,
};

const validPayload = {
    hero: {
        title: 'Insights and articles',
        subtitle: 'Professional publications',
        image: { src: '/uploads/hero.webp', alt: 'Hero', width: 1200, height: 600 },
    },
    featuredTitle: 'Featured articles',
    listEyebrow: 'Publications',
    listTitle: 'All articles',
    featured: [sampleArticle],
    categories: [
        { id: 'cat-1', slug: 'zakat', name: 'Zakat & Tax', isCaseStory: false },
        { id: 'cat-2', slug: 'case-stories', name: 'Case Stories' },
    ],
    items: [sampleArticle],
    pagination: { page: 1, pageSize: 8, total: 12, totalPages: 2 },
};

describe('ArticlesPageWebSchema', () => {
    it('parses a payload with featured, items, categories, and pagination', () => {
        const parsed = ArticlesPageWebSchema.safeParse(validPayload);
        expect(parsed.success).toBe(true);
        if (parsed.success) {
            expect(parsed.data.categories).toEqual(validPayload.categories);
            expect(parsed.data.pagination).toEqual({ page: 1, pageSize: 8, total: 12, totalPages: 2 });
            expect(parsed.data.featured).toHaveLength(1);
            expect(parsed.data.items).toHaveLength(1);
        }
    });

    it('accepts zero total with empty lists and totalPages = 1', () => {
        const parsed = ArticlesPageWebSchema.safeParse({
            ...validPayload,
            featured: [],
            categories: [],
            items: [],
            pagination: { page: 1, pageSize: 8, total: 0, totalPages: 1 },
        });
        expect(parsed.success).toBe(true);
    });

    it('rejects missing categories or pagination', () => {
        const { categories: _c, ...withoutCategories } = validPayload;
        expect(ArticlesPageWebSchema.safeParse(withoutCategories).success).toBe(false);

        const { pagination: _p, ...withoutPagination } = validPayload;
        expect(ArticlesPageWebSchema.safeParse(withoutPagination).success).toBe(false);
    });

    it.each([
        ['page < 1', { page: 0, pageSize: 8, total: 10, totalPages: 2 }],
        ['non-integer page', { page: 1.5, pageSize: 8, total: 10, totalPages: 2 }],
        ['pageSize < 1', { page: 1, pageSize: 0, total: 10, totalPages: 1 }],
        ['negative total', { page: 1, pageSize: 8, total: -1, totalPages: 1 }],
        ['totalPages < 1', { page: 1, pageSize: 8, total: 0, totalPages: 0 }],
        ['non-integer totalPages', { page: 1, pageSize: 8, total: 10, totalPages: 1.5 }],
    ])('rejects bad pagination (%s)', (_label, pagination) => {
        const parsed = ArticlesPageWebSchema.safeParse({ ...validPayload, pagination });
        expect(parsed.success).toBe(false);
    });
});
