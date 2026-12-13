import { z } from 'zod';

// Zod probes `Function('')` to decide whether it may generate code. Under the website's Content-Security-Policy (no
// 'unsafe-eval') every browser reports that probe as a violation, so browsers skip it. Imported before any schema is built.
if (typeof window !== 'undefined') z.config({ jitless: true });
