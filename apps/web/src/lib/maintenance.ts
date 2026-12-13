import { endpoint, MaintenancePublicSchema, type MaintenancePublicModel } from '@repo/shared';
import { webServerHeaders } from './api/server-headers';

/** Cache tag the API revalidates when maintenance mode changes (feature 005, research R7). */
export const MAINTENANCE_TAG = 'maintenance';

/** Half a minute, so switching it on or off shows within one. The proxy has no data cache: this is the only one. */
const TTL_MS = 30_000;
const RETRY_MS = 10_000;
const OFF: MaintenancePublicModel = { enabled: false, message: '', endsAt: null };

const cache = new Map<'ar' | 'en', { at: number; state: MaintenancePublicModel }>();

/**
 * Whether the admin has switched maintenance mode on, with the message in `lang`. Fails open: when the API cannot be asked
 * the website stays up (the `MAINTENANCE_MODE` server setting does not depend on the API).
 */
export async function getMaintenance(lang: 'ar' | 'en'): Promise<MaintenancePublicModel> {
    let entry = cache.get(lang);
    if (!entry || Date.now() - entry.at >= TTL_MS) {
        try {
            const base = process.env.BASE_URL ?? 'http://localhost:3001';
            const res = await fetch(`${base}${endpoint.site.maintenance}?lang=${lang}`, {
                headers: webServerHeaders(),
                signal: AbortSignal.timeout(2000),
                next: { revalidate: 30, tags: [MAINTENANCE_TAG] },
            } as RequestInit);
            if (!res.ok) throw new Error(`status ${res.status}`);
            const parsed = MaintenancePublicSchema.safeParse(await res.json());
            if (!parsed.success) throw new Error('contract mismatch');
            entry = { at: Date.now(), state: parsed.data };
        } catch (error) {
            console.error('[maintenance] could not read the maintenance setting', error);
            entry = { at: Date.now() - TTL_MS + RETRY_MS, state: OFF };
        }
        cache.set(lang, entry);
    }
    // The end time may pass while the answer is still cached.
    const { state } = entry;
    return state.endsAt && Date.parse(state.endsAt) <= Date.now() ? OFF : state;
}

/** Test hook. */
export function resetMaintenanceCache() {
    cache.clear();
}
