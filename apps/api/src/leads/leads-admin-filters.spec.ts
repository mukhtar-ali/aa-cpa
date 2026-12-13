import { LeadsService } from './leads.service';

// ADM-10 filters and ADM-35 search, checked through the where clause the list sends to the database.
describe('LeadsService admin list filters', () => {
    const setup = () => {
        const prisma: any = {
            contact: { findMany: jest.fn().mockResolvedValue([]), count: jest.fn().mockResolvedValue(0) },
        };
        return { prisma, service: new LeadsService(prisma, {} as never, {} as never, {} as never, {} as never) };
    };

    it('a "to" date includes that whole day', async () => {
        const { prisma, service } = setup();
        await service.listAdmin({ from: '2026-12-01', to: '2026-12-03' });
        const where = prisma.contact.findMany.mock.calls[0][0].where;
        expect(where.createdAt.gte.toISOString()).toBe('2026-12-01T00:00:00.000Z');
        expect(where.createdAt.lte.toISOString()).toBe('2026-12-03T23:59:59.999Z');
    });

    it('a mobile typed with the leading 0 also matches the stored +966 form', async () => {
        const { prisma, service } = setup();
        await service.listAdmin({ q: '0551234567' });
        const where = prisma.contact.findMany.mock.calls[0][0].where;
        expect(where.OR).toContainEqual({ mobile: { contains: '551234567' } });
    });

    it('filters by service and assignee', async () => {
        const { prisma, service } = setup();
        await service.listAdmin({ serviceId: 'srv-1', assignedToId: 'u-1' });
        expect(prisma.contact.findMany.mock.calls[0][0].where).toMatchObject({ serviceId: 'srv-1', assignedToId: 'u-1' });
    });
});
