import { readEnvFile, resetTestDatabase } from '../src/config/test-database';

/**
 * Jest globalSetup: refuses to run without a separate test database, then empties and re-migrates it. Anything thrown
 * here (refusal or failed reset) stops the whole run before a single spec starts.
 */
export default async function setupTestDb() {
    resetTestDatabase(process.env, readEnvFile());
}
