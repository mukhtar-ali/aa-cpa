import { describe, expect, it } from 'vitest';
import { endpoint } from '@repo/shared';
import { INGEST_PATH } from './MonitoringReporter';

// MonitoringReporter is a client component and must not import @repo/shared (it would ship every zod schema to visitors),
// so it repeats the path. This test is what keeps the two equal.
describe('MonitoringReporter ingest path', () => {
    it('matches the shared endpoint', () => {
        expect(INGEST_PATH).toBe(endpoint.monitoring.ingest);
    });
});
