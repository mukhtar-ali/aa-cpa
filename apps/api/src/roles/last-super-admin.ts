import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/**
 * There is always an active Super Admin (feature 006, FR-004). Call inside the transaction of a change that would take
 * `userId` out of that role. The lock on the role row makes two such changes wait for each other.
 */
export async function assertNotLastSuperAdmin(tx: Prisma.TransactionClient, userId: string) {
    await tx.$queryRaw`SELECT id FROM roles WHERE isSuperAdmin = true FOR UPDATE`;
    const others = await tx.user.count({
        where: { id: { not: userId }, isActive: true, isDeleted: false, role: { isSuperAdmin: true } },
    });
    if (others === 0) throw new ConflictException('This is the only active Super Admin.');
}
