import { PrismaClient } from '@prisma/client';
import { migrateAuditHistory } from '@/audit/migrate-audit-history';

/** Run once right after the audit_events migration is deployed: `pnpm --filter api audit:migrate-history`. Safe to re-run. */
async function main() {
    const prisma = new PrismaClient();
    try {
        const result = await migrateAuditHistory(prisma);
        console.log(`Audit history: ${result.cvDownloads} CV downloads and ${result.erasures} erasures copied, ${result.skipped} already present.`);
    } finally {
        await prisma.$disconnect();
    }
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
