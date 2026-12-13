import { PrismaClient } from '@prisma/client';
import { backfillMedia } from '@/media/media-library';
import { ResourceService } from '@/resource/resource.service';

/** Run once right after the media_assets migration is deployed: `pnpm --filter api media:backfill`. Safe to re-run. */
async function main() {
    const prisma = new PrismaClient();
    try {
        const result = await backfillMedia(prisma, new ResourceService());
        console.log(`Media library: ${result.added} images added, ${result.alreadyThere} already there, ${result.missing.length} not found in storage.`);
        for (const entry of result.missing) console.log(`  missing: ${entry}`);
    } finally {
        await prisma.$disconnect();
    }
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
