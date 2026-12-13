/**
 * Enters the Figma dummy content (content.mjs) through the same admin API the admin screens use, so every value passes the
 * real validation. Safe to run again: records are matched and updated, uploaded images are remembered.
 *
 *   pnpm --filter @repo/api content:figma            (the API must be running)
 *
 * Signs in with ADMIN_EMAIL / ADMIN_PASSWORD, or the SUPER_ADMIN_* values in apps/api/.env.
 * Content that is not in Figma is unpublished (never deleted); pass --keep-others to leave it published.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as content from './content.mjs';

const { DEFAULT_ESTIMATOR_CONFIG } = createRequire(import.meta.url)('@repo/shared');
const HERE = dirname(fileURLToPath(import.meta.url));
const env = process.env;
const API = (env.API_URL || `http://localhost:${env.APP_PORT || 3001}`).replace(/\/$/, '');
const EMAIL = env.ADMIN_EMAIL || env.SUPER_ADMIN_EMAIL;
const PASSWORD = env.ADMIN_PASSWORD || env.SUPER_ADMIN_PASSWORD;
const KEEP_OTHERS = process.argv.includes('--keep-others');

if (!['localhost', '127.0.0.1', '::1', '[::1]'].includes(new URL(API).hostname) && !process.argv.includes('--allow-remote')) {
    console.error(`Refusing to load dummy content into ${API}: it is not this machine. Pass --allow-remote if you mean it.`);
    process.exit(1);
}
if (!EMAIL || !PASSWORD) {
    console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD (or SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD in apps/api/.env).');
    process.exit(1);
}

const failures = [];
const waits = [];
let token;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function signIn() {
    const res = await fetch(`${API}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: EMAIL, password: PASSWORD }) });
    if (!res.ok) throw new Error(`Sign-in failed (${res.status}). Check the admin email and password.`);
    token = (await res.json()).token;
}

/** One admin request. Waits out rate limits and signs in again if the session expired. */
async function call(method, path, body, attempt = 0) {
    const headers = { authorization: `Bearer ${token}` };
    const isForm = body instanceof FormData;
    if (body && !isForm) headers['content-type'] = 'application/json';
    const res = await fetch(`${API}${path}`, { method, headers, body: body && !isForm ? JSON.stringify(body) : body });
    if (res.status === 429 && attempt < 5) {
        const header = [...res.headers].find(([name]) => name.startsWith('retry-after'));
        const seconds = Number(header?.[1]) || 60;
        waits.push({ path, seconds });
        console.log(`  Rate limit reached on ${method} ${path}: waiting ${Math.ceil(seconds / 60)} min. (Restarting the API and running this again also clears it.)`);
        await sleep((seconds + 2) * 1000);
        return call(method, path, body, attempt + 1);
    }
    if (res.status === 401 && attempt < 5) {
        await signIn();
        return call(method, path, body, attempt + 1);
    }
    const text = await res.text();
    let data;
    try {
        data = text ? JSON.parse(text) : null;
    } catch {
        data = text;
    }
    if (!res.ok) {
        const error = new Error(`${method} ${path} → ${res.status} ${JSON.stringify(data?.errors ?? data?.message ?? data).slice(0, 600)}`);
        error.status = res.status;
        throw error;
    }
    return data;
}

/** Runs one write and records a failure instead of stopping, so a single rejected record does not hide the rest. */
async function attempt(label, work) {
    try {
        return await work();
    } catch (error) {
        failures.push(`${label}: ${error.message}`);
        console.log(`  FAILED ${label}: ${error.message}`);
        return undefined;
    }
}

// ---------------------------------------------------------------------------
// Images
// ---------------------------------------------------------------------------
const CACHE_FILE = join(HERE, '.uploads-cache.json');
const cache = existsSync(CACHE_FILE) ? JSON.parse(readFileSync(CACHE_FILE, 'utf8')) : {};
const checked = new Map();

async function upload(file, folder = 'images') {
    if (checked.has(file)) return checked.get(file);
    const bytes = readFileSync(join(HERE, folder, file));
    const key = `${API}|${file}|${createHash('sha1').update(bytes).digest('hex')}`;
    let stored = cache[key];
    // A reset database or emptied storage folder leaves stale entries behind.
    if (stored && !(await fetch(new URL(stored.url, API)).then((r) => r.ok, () => false))) stored = undefined;
    if (!stored) {
        const kind = file.endsWith('.pdf') ? 'pdf' : 'image';
        const type = { pdf: 'application/pdf', png: 'image/png', webp: 'image/webp' }[file.split('.').pop()];
        const form = new FormData();
        form.append(kind, new Blob([bytes], { type }), file.split('/').pop());
        const res = await call('POST', `/api/upload/${kind}`, form);
        stored = kind === 'pdf' ? { url: res.data } : { url: res.url, width: res.width, height: res.height };
        cache[key] = stored;
        writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 2));
    }
    checked.set(file, stored);
    return stored;
}

/** Replaces every `img()` and `pdf()` marker and `{{image:file}}` placeholder with the uploaded file. */
async function resolveImages(value) {
    if (typeof value === 'string') {
        let out = value;
        for (const [marker, file] of value.matchAll(/\{\{image:([^}]+)\}\}/g)) out = out.replaceAll(marker, (await upload(file)).url);
        return out;
    }
    if (Array.isArray(value)) {
        const out = [];
        for (const item of value) out.push(await resolveImages(item));
        return out;
    }
    if (value && typeof value === 'object') {
        if (value.$pdf) return (await upload(value.$pdf, 'files')).url;
        if (value.$image) {
            const stored = await upload(value.$image);
            return { url: stored.url, width: stored.width, height: stored.height, alt: value.alt };
        }
        const out = {};
        for (const [name, item] of Object.entries(value)) out[name] = await resolveImages(item);
        return out;
    }
    return value;
}

// ---------------------------------------------------------------------------
// Records
// ---------------------------------------------------------------------------
const asList = (res) => (Array.isArray(res) ? res : (res?.data ?? res?.items ?? []));
const list = async (path) => asList(await call('GET', `${path}?page=1&pageSize=200&limit=200`));

/**
 * Creates or updates each wanted record. An update sends the stored record with the Figma values on top, as the admin form
 * does, so fields Figma says nothing about survive.
 */
async function sync(name, path, wanted, { find, toBody, unpublish }) {
    console.log(`${name}: ${wanted.length}`);
    const existing = await list(path);
    const kept = new Set();
    for (const item of wanted) {
        const label = `${name} "${item.slug ?? item.name?.en ?? item.name ?? item.key ?? item.question?.en}"`;
        await attempt(label, async () => {
            const current = find(existing, item);
            if (current) kept.add(current.id);
            const body = await resolveImages(toBody(item, current));
            if (current) await call('PUT', `${path}/${current.id}`, { ...current, ...body });
            else await call('POST', path, body);
        });
    }
    if (unpublish && !KEEP_OTHERS) {
        for (const other of existing.filter((e) => !kept.has(e.id) && e.isPublished)) {
            await attempt(`${name} unpublish "${other.slug ?? other.name?.en ?? other.name ?? other.city?.en ?? other.question?.en}"`, () => unpublish(other));
        }
    }
    return list(path);
}

const bySlug = (items, item) => items.find((e) => e.slug === item.slug) ?? (item.from ? items.find((e) => e.slug === item.from) : undefined);
const viaPublish = (path) => (item) => call('PUT', `${path}/${item.id}/publish`, { isPublished: false });
const viaUpdate = (path) => (item) => call('PUT', `${path}/${item.id}`, { ...item, isPublished: false });
const published = { isPublished: true };
const idOf = (items, slug) => {
    const found = items.find((i) => i.slug === slug);
    if (!found) throw new Error(`"${slug}" was not saved, so the records that need it cannot be linked`);
    return found.id;
};
const without = (item, ...keys) => Object.fromEntries(Object.entries(item).filter(([key]) => !keys.includes(key)));

const SECTION_PATH = '/api/admin/sections';
const SEO_PAGES = ['home', 'about', 'services', 'sectors', 'articles', 'careers', 'contact', 'privacy', 'terms', 'accessibility'];
const TEST_TEXT = /\[(اختبار|test)\]/i;
const FORBIDDEN_SEO_TEXT = /CPA Firm|محاسبون قانونيون|Jeddah|جدة/i;
const readSeo = (pageKey) => call('GET', `/api/seo?pageKey=${pageKey}`);
const readSection = (type) => call('GET', `${SECTION_PATH}/${type}`).catch((error) => (error.status === 404 ? {} : Promise.reject(error)));

async function snapshot() {
    const data = { sections: {}, records: {} };
    for (const type of [...Object.keys(content.sections), 'estimator-config', 'notification-settings']) data.sections[type] = await readSection(type);
    data.seo = {};
    for (const key of SEO_PAGES) data.seo[key] = await readSeo(key);
    for (const path of ['article-categories', 'authors', 'job-departments', 'offices', 'testimonials', 'client-logos', 'credentials', 'faqs', 'sectors', 'services', 'news', 'jobs']) {
        data.records[path] = await list(`/api/admin/${path}`);
    }
    mkdirSync(join(HERE, 'backups'), { recursive: true });
    const file = join(HERE, 'backups', `before-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
    writeFileSync(file, JSON.stringify(data, null, 2));
    console.log(`Saved what was there before to ${file}`);
}

/**
 * Figma's first estimator question asks for the yearly revenue as an amount. Only the questions change: prices, factors and
 * the approval status stay as they are (the amount is priced by the stored revenue bands).
 */
async function estimator() {
    const stored = await readSection('estimator-config');
    const base = stored.questions?.length ? stored : DEFAULT_ESTIMATOR_CONFIG;
    // The calculator reads either spelling; the stored one is kept.
    const isRevenue = (q) => q.id === 'revenue' || q.id === 'revenue_scale';
    const revenue = { id: base.questions.find(isRevenue)?.id ?? 'revenue', title: content.revenueQuestion, type: 'number', options: [] };
    await call('PUT', `${SECTION_PATH}/estimator-config`, { ...base, questions: [revenue, ...base.questions.filter((q) => !isRevenue(q))] });
}

/** The first content seed sent inquiries to a made-up domain; point those addresses at the firm's. */
async function inboxes() {
    const stored = await readSection('notification-settings');
    const text = JSON.stringify(stored);
    if (text.includes('@cpa-firm.sa')) await call('PUT', `${SECTION_PATH}/notification-settings`, JSON.parse(text.replaceAll('@cpa-firm.sa', '@aacpa.sa')));
}

/**
 * Writes every page's SEO title and description from content.mjs, removes any QA test markers ("[اختبار]" / "[test]"),
 * and fails if any title or description still contains stale template branding ("CPA Firm", "محاسبون قانونيون") or "Jeddah"/"جدة".
 */
async function syncSearchTexts() {
    for (const pageKey of SEO_PAGES) {
        const current = (await readSeo(pageKey))?.content ?? {};
        const desired = content.seoPages?.[pageKey];
        const marked = Object.keys(current).filter((key) => TEST_TEXT.test(JSON.stringify(current[key])));
        const cleared = Object.fromEntries(marked.map((key) => [key, { ar: '', en: '' }]));
        const next = {
            ...current,
            ...cleared,
            ...(desired ? { title: desired.title, description: desired.description } : {}),
        };
        if (desired || marked.length > 0) {
            await call('PUT', '/api/seo', { pageKey, content: next });
            if (marked.length > 0) console.log(`  Removed test search text from "${pageKey}" (${marked.join(', ')})`);
        }

        const saved = (await readSeo(pageKey))?.content ?? next;
        for (const field of ['title', 'description', 'ogTitle', 'ogDescription']) {
            const value = saved[field];
            if (!value) continue;
            const serialized = typeof value === 'string' ? value : JSON.stringify(value);
            const match = serialized.match(FORBIDDEN_SEO_TEXT);
            if (match) {
                throw new Error(`SEO "${pageKey}.${field}" still contains forbidden text "${match[0]}": ${serialized}`);
            }
        }
    }
}

/** Without a working refresh call the website keeps serving its cached pages, so say so instead of leaving it to be noticed. */
async function websiteRefresh() {
    const url = env.WEB_REVALIDATE_URL;
    const secret = env.WEB_REVALIDATE_SECRET;
    const works = url && secret
        ? await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', 'x-revalidate-secret': secret }, body: JSON.stringify({ tags: ['chrome'] }) }).then((res) => res.ok, () => false)
        : false;
    if (works) return;
    console.log(`
WARNING: the website was not told to refresh, so it can show the old content for an hour or more.
To fix it for good, set the same WEB_REVALIDATE_SECRET in apps/api/.env and apps/web/.env.local, then restart both.
To see this content now: stop the website, delete apps/web/.next/cache/fetch-cache, and start it again.`);
}

async function main() {
    console.log(`Loading Figma content into ${API}`);
    await signIn();
    await snapshot();

    const a = '/api/admin';
    const categories = await sync('Article categories', `${a}/article-categories`, content.categories, { find: bySlug, toBody: (c) => without(c, 'from') });
    const authors = await sync('Authors', `${a}/authors`, content.authors, { find: (items, x) => items.find((e) => e.name?.en === x.name.en), toBody: (x) => x });
    const departments = await sync('Job departments', `${a}/job-departments`, content.departments, { find: bySlug, toBody: (d) => d });
    const offices = await sync('Offices', `${a}/offices`, content.offices, {
        find: (items, o) => items.find((e) => e.city?.en?.includes(o.key)),
        toBody: (o) => ({ ...without(o, 'key'), ...published }),
        unpublish: viaUpdate(`${a}/offices`),
    });
    await sync('Testimonials', `${a}/testimonials`, content.testimonials, {
        find: (items, x) => items.find((e) => e.name?.en === x.name.en),
        toBody: (x) => ({ ...x, ...published }),
        unpublish: viaUpdate(`${a}/testimonials`),
    });
    await sync('Client logos', `${a}/client-logos`, content.clientLogos, {
        find: (items, x) => items.find((e) => e.name === x.name),
        toBody: (x) => ({ ...x, ...published }),
        unpublish: viaUpdate(`${a}/client-logos`),
    });
    await sync('Credentials', `${a}/credentials`, content.credentials, {
        find: (items, x) => items.find((e) => e.name?.en === x.name.en),
        toBody: (x) => ({ ...x, ...published }),
        unpublish: viaUpdate(`${a}/credentials`),
    });
    const sectors = await sync('Sectors', `${a}/sectors`, content.sectors, {
        find: bySlug,
        toBody: (s) => ({ ...s, ...published }),
        unpublish: viaPublish(`${a}/sectors`),
    });
    const services = await sync('Services', `${a}/services`, content.services, {
        find: bySlug,
        toBody: (s) => ({ ...s, ...published }),
        unpublish: viaPublish(`${a}/services`),
    });
    await sync('Questions', `${a}/faqs`, content.faqs, {
        find: (items, f) => items.find((e) => e.question?.ar === f.question.ar),
        toBody: (f) => ({ ...without(f, 'serviceSlug'), serviceId: f.serviceSlug ? idOf(services, f.serviceSlug) : null, ...published }),
        unpublish: viaUpdate(`${a}/faqs`),
    });
    await sync('Articles', `${a}/news`, content.articles, {
        find: bySlug,
        toBody: (x) => ({
            ...without(x, 'category', 'sectorSlugs'),
            categoryId: idOf(categories, x.category),
            authorId: authors.find((e) => e.name?.en === content.authors[0].name.en)?.id ?? null,
            sectorIds: (x.sectorSlugs ?? []).map((s) => idOf(sectors, s)),
            ...published,
        }),
        unpublish: viaPublish(`${a}/news`),
    });
    await sync('Jobs', `${a}/jobs`, content.jobs, {
        find: bySlug,
        toBody: (j) => {
            const office = offices.find((o) => o.city?.en?.includes(j.office));
            return { ...without(j, 'department', 'office'), departmentId: idOf(departments, j.department), officeId: office?.id ?? null, location: office?.city, ...published };
        },
        unpublish: viaPublish(`${a}/jobs`),
    });

    console.log(`Page sections: ${Object.keys(content.sections).length}`);
    for (const [type, data] of Object.entries(content.sections)) {
        await attempt(`Section ${type}`, async () => {
            const body = await resolveImages(data);
            await call('PUT', `${SECTION_PATH}/${type}`, { ...(await readSection(type)), ...body });
        });
    }

    console.log('Fee estimator questions');
    await attempt('Fee estimator', estimator);
    await attempt('Notification addresses', inboxes);
    await attempt('Search texts', syncSearchTexts);

    console.log(`\nFinished with ${failures.length} failure(s) and ${waits.length} rate-limit wait(s).`);
    for (const failure of failures) console.log(`- ${failure}`);
    await websiteRefresh();
    process.exitCode = failures.length ? 1 : 0;
}

main().catch((error) => {
    console.error(error.message);
    process.exit(1);
});
