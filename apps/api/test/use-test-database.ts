import { readEnvFile, resolveTestDatabaseUrl } from '../src/config/test-database';

/**
 * Jest setupFiles: runs before each spec file loads anything, so the app, Prisma and `new PrismaService()` all connect
 * to the test database. (dotenv and Prisma never overwrite a variable that is already set.)
 */
const url = resolveTestDatabaseUrl(process.env, readEnvFile());
process.env.DATABASE_URL_TEST = url;
process.env.DATABASE_URL = url;
