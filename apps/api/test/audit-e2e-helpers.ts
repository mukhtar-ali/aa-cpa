import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { PermissionEnum } from '@repo/shared';
import { AppModule } from '@/app.module';
import { databaseTarget } from '@/config/test-database';
import { PrismaService } from '@/prisma/prisma.service';
import { runWithAuditContext } from '@/audit/request-context';
import { roleForPermissions } from '@/roles/role-store';

/**
 * Feature 005 audit e2e: the whole app on the REAL test database (the other e2e specs mock Prisma), with the real
 * AuthGuard. Each user is a real row with a real signed access token, so the audit trail records real actors.
 */
export async function bootAuditApp(override?: (builder: ReturnType<typeof Test.createTestingModule>) => void) {
    const builder = Test.createTestingModule({ imports: [AppModule] });
    override?.(builder);
    const moduleRef = await builder.compile();
    const app: INestApplication = moduleRef.createNestApplication();
    await app.init();
    const prisma = app.get(PrismaService);
    await assertTestDatabase(prisma);
    return { app, prisma, jwt: app.get(JwtService) };
}

/** Refuses to touch anything but the test database (same check as redirects-db.e2e-spec.ts). */
export async function assertTestDatabase(prisma: PrismaService) {
    const [{ name }] = await prisma.$queryRaw<{ name: string }[]>`SELECT DATABASE() AS name`;
    const expected = databaseTarget(process.env.DATABASE_URL_TEST ?? '', 'DATABASE_URL_TEST').database;
    if (name.toLowerCase() !== expected) throw new Error(`Not the test database: connected to ${name}`);
}

let counter = 0;

export async function makeUser(prisma: PrismaService, jwt: JwtService, permissions: PermissionEnum[], fullName = 'Audit Tester') {
    counter += 1;
    const tag = `${Date.now().toString(36)}${counter}`;
    const role = await roleForPermissions(prisma, permissions);
    const user = await prisma.user.create({
        data: { fullName, email: `audit-${tag}@test.local`, username: `audit_${tag}`, password: 'x', permissions, roleId: role.id },
    });
    return { id: user.id, fullName, email: user.email, token: `Bearer ${jwt.sign({ id: user.id })}` };
}

/** Runs service code as `actor`, the way a request would (for actions not driven through HTTP here). */
export function asActor<T>(actor: { id: string; fullName: string }, fn: () => Promise<T>): Promise<T> {
    return runWithAuditContext({ req: { user: { id: actor.id, fullName: actor.fullName, permissions: Object.values(PermissionEnum) }, ip: '127.0.0.1' } as never, requestId: 'e2e' }, fn);
}

export async function eventsFor(prisma: PrismaService, where: { action?: string; targetType?: string; targetId?: string | null; actorId?: string }) {
    return prisma.auditEvent.findMany({ where: { ...where, targetId: where.targetId ?? undefined }, orderBy: [{ at: 'asc' }, { id: 'asc' }] });
}
