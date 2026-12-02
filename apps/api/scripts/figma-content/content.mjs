/**
 * The dummy content of the approved Figma frames (file 1jzfujyx2OJ6EKDRD2X6Xm, page "Page 1"), read 2026-11-29.
 *
 * Arabic is from Figma with its typos corrected and the firm's name spelled as the owner gave it. Dates are mock dates.
 * Where Figma has no text (most articles, jobs and services) the drafts in drafts.mjs are used. Figma has no English:
 * every English string and every draft is unreviewed (see docs/content/figma-content-report.md).
 *
 * `img(name)` refers to a file in ./images and `pdf(name)` to one in ./files; the loader uploads it and puts the returned
 * address in its place.
 */
import { articleDrafts, jobDrafts, serviceDrafts } from './drafts.mjs';

export const t = (ar, en) => ({ ar, en });
export const pdf = (file) => ({ $pdf: file });
export const img = (file, ar = '', en = '') => ({ $image: file, alt: t(ar, en) });
const action = (ar, en, href, variant = 'primary') => ({ label: t(ar, en), href, variant });
const block = (ar, en, bodyAr, bodyEn) => ({ title: t(ar, en), body: t(bodyAr, bodyEn) });
const pageHeader = (title, subtitle) => ({ title, subtitle, image: img('page-header.webp') });

const PHONE = '+966 55 534 6560';
const EMAIL = 'info@aacpa.sa';
const FIRM_AR = 'عبدالرحمن الشبيبشيري للاستشارات المهنية';
const FIRM_EN = 'Abdulrahman Al-Shabibshiri Professional Consulting';
const FIRM_SHORT = t('الشبيبشيري', 'Al-Shabibshiri');
// `#quote` opens the "get a quote" popup.
const quoteRequest = (variant) => action('اطلب عرض سعر', 'Request a quote', '#quote', variant);

const partnerQuote = {
    title: t('شريك واحد، من أول ملف\nحتى توقيع التقرير.', 'One partner, from the first file\nto the signed report.'),
    body: t('لا وسيط بينك وبين من يوقّع. يقرأ ملفك، ويناقشك فيه، ويوقّع عليه بنفسه.', 'No go-between separates you from the person who signs. They read your file, discuss it with you and sign it themselves.'),
    action: quoteRequest(),
    image: img('boardroom.webp'),
};

// ---------------------------------------------------------------------------
// Reference records
// ---------------------------------------------------------------------------
export const categories = [
    // `from` reuses a record created by the first content seed instead of leaving an empty filter chip behind.
    { slug: 'company-news', from: 'insights', name: t('أخبار الشركة', 'Company news'), order: 1, isCaseStory: false },
    { slug: 'audit', name: t('المراجعة', 'Audit'), order: 2, isCaseStory: false },
    { slug: 'tax-zakat', from: 'tax-updates', name: t('الضريبة والزكاة', 'Tax and zakat'), order: 3, isCaseStory: false },
    { slug: 'regulations', name: t('تحديثات الأنظمة', 'Regulatory updates'), order: 4, isCaseStory: false },
    { slug: 'case-stories', name: t('قصص من القطاعات', 'Sector stories'), order: 5, isCaseStory: true },
];

export const authors = [
    {
        name: t('فريق الشبيبشيري', 'Al-Shabibshiri team'),
        role: t('شركاء مرخّصون', 'Licensed partners'),
        bio: t('نكتب بلغة واضحة عن المراجعة والضريبة والزكاة، ليستفيد أصحاب المنشآت وفريقهم المالي.', 'We write about audit, tax and zakat in plain language, for business owners and their finance teams.'),
        avatar: img('author.webp'),
        order: 1,
    },
];

export const departments = [
    { slug: 'audit-assurance', name: t('المراجعة', 'Audit'), order: 1 },
    { slug: 'tax-zakat', name: t('الضرائب والزكاة', 'Tax and zakat'), order: 2 },
    { slug: 'advisory', name: t('الاستشارات', 'Advisory'), order: 3 },
    { slug: 'training', name: t('التدريب', 'Training'), order: 4 },
];

const directions = (q) => `https://maps.google.com/?q=${encodeURIComponent(q)}`;
// mapX is the pin's centre measured from the left of the picture, mapY its tip from the top.
// Real geographic coordinates (latitude/longitude) are left empty until supplied by the client.
export const offices = [
    { key: 'Riyadh', city: t('الرياض', 'Riyadh'), address: t('حي الصحافة، الرياض 13321', 'Al Sahafah District, Riyadh 13321'), mapUrl: directions('Al Sahafah, Riyadh 13321'), mapX: 77, mapY: 62, latitude: null, longitude: null, image: img('kingdom-centre.webp'), isHeadquarters: true, order: 1 },
    { key: 'Khobar', city: t('الخبر', 'Al Khobar'), address: t('الخبر، المنطقة الشرقية', 'Al Khobar, Eastern Province'), mapUrl: directions('Al Khobar'), mapX: 28, mapY: 51, latitude: null, longitude: null, image: img('palms.webp'), isHeadquarters: false, order: 2 },
    { key: 'Qassim', city: t('القصيم', 'Al Qassim'), address: t('القصيم', 'Al Qassim'), mapUrl: directions('Al Qassim'), mapX: 54, mapY: 90, latitude: null, longitude: null, image: img('palms.webp'), isHeadquarters: false, order: 3 },
];

export const testimonials = [
    {
        quote: t('«قبل انتقالنا إلى الشبيبشيري كنا ننتظر أسابيع للحصول على تقرير واحد. اليوم يتابع ملفنا شريك مرخّص مباشرة، وتصلنا الملاحظات خلال أيام لا أسابيع.»', '“Before moving to Al-Shabibshiri we waited weeks for a single report. Today a licensed partner follows our file directly, and findings reach us in days, not weeks.”'),
        name: t('عمر السالم', 'Omar Al-Salem'),
        role: t('المدير المالي', 'Chief Financial Officer'),
        company: t('شركة نموذجية للمقاولات', 'Sample Contracting Company'),
        avatar: img('author.webp'),
        rating: 5,
        order: 1,
        placement: [],
    },
];

// Layer names in Figma ("Logo · shell"), in marquee order. The file in ./images/logos has the same name.
const row1 = ['agricultural-company', 'al-ajial-factory', 'al-rabie', 'al-watan', 'alfahhad-travel', 'alkhorayef-water-power', 'apex-pharma', 'aqua-arabia', 'arabian-pipes', 'arabian-printing-publishing', 'ayla-gulf-contracting', 'blominvest', 'byd', 'china-zhejiang-construction', 'crowne-plaza-riyadh-minhal', 'dan', 'elyak', 'finzey-finance', 'foqsco', 'four-star-films', 'golden-scent'];
const row2 = ['hydrocosmos-international', 'ia-logo', 'intercontinental-riyadh', 'isi-international', 'jiangsu-hanjian', 'kafaat', 'ledar', 'lindo', 'manens', 'masco-group', 'radisson-blu-riyadh', 'safa', 'saudi-electricity', 'saudi-taihan', 'sft', 'shell', 'tbea', 'thimar-aloqailat', 'travel-gates', 'private-unidentified-boxed-logo'];
const displayName = (slug) => slug.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
export const clientLogos = [row1, row2].flatMap((names, r) =>
    names.map((slug, i) => ({ name: displayName(slug), logo: img(`logos/${slug}.png`, displayName(slug), displayName(slug)), row: r + 1, order: i + 1 })),
);

// Figma shows five slots; three of them are empty placeholders ("شعار الجهة").
export const credentials = [
    { name: t('الهيئة السعودية للمراجعين والمحاسبين (SOCPA)', 'Saudi Organization for Chartered and Professional Accountants (SOCPA)'), logo: img('socpa.png', 'شعار SOCPA', 'SOCPA logo'), url: 'https://socpa.org.sa', order: 1 },
    { name: t('شبكة 3E Accounting العالمية', '3E Accounting International Network'), logo: img('3e-accounting.png', 'شعار 3E Accounting', '3E Accounting logo'), order: 2 },
];

// ---------------------------------------------------------------------------
// Services and sectors
// ---------------------------------------------------------------------------
const service = (slug, order, title, summary, file) => ({ slug, order, title, summary, image: img(file), ...serviceDrafts[slug] });

export const services = [
    service('local-content', 1, t('مراجعة وشهادة المحتوى المحلي', 'Local content audit and certification'), t('عزّز نسبة المحتوى المحلي لمنشأتك وافتح أبواب المنافسة على العقود الحكومية، بخطوات مبسطة، مدقّقة، ومعتمدة.', 'Raise your local content score and open the door to government contracts through simple, audited and certified steps.'), 'service-local-content.webp'),
    {
        ...service('external-audit', 2, t('المراجعة الخارجية وضمان الجودة', 'External audit and quality assurance'), t('تقارير مراجعة جاهزة للبنوك ومجالس الإدارة، يراجعها شريك مرخّص مباشرة، لا فريق مبتدئين متغيّر.', 'Audit reports ready for banks and boards, reviewed by a licensed partner directly, not by a rotating junior team.'), 'service-external-audit.webp'),
        heroSubtitle: t('دقة الشركات العالمية الكبرى، بقرب شريك محلي', 'Global-firm rigour with the closeness of a local partner'),
        statement: t('تحتاج البنوك ومجالس الإدارة والجهات التنظيمية إلى بيانات مالية مدققة يمكن الاعتماد عليها دون تردد. تقدّم شركتنا مراجعات خارجية متوافقة مع معايير الهيئة السعودية للمراجعين والمحاسبين القانونيين (SOCPA)، بعمق تقني مماثل للشركات العالمية، يراجعها ويوقّع عليها شريك مرخّص منذ اليوم الأول، لا فريق مبتدئين متغيّر.', 'Banks, boards and regulators need audited financial statements they can rely on without hesitation. Our external audits follow SOCPA standards with the technical depth of the global firms, reviewed and signed by a licensed partner from day one.'),
        audience: t('الشركات المطالبة بتقديم بيانات مالية مدققة للبنوك أو الوزارات أو مجالس الإدارة · المنشآت العائلية التي تستعد للتوريث أو البيع أو إعادة الهيكلة · أي منشأة تخضع لرقابة SOCPA وحان وقت مراجعتها السنوية النظامية.', 'Companies that must give audited statements to banks, ministries or boards · Family businesses preparing for succession, sale or restructuring · Any entity under SOCPA oversight whose statutory annual audit is due.'),
        whyUs: t('المراجعة النظامية تبدو خدمة نمطية على الورق، وهي ليست كذلك في الواقع — الفارق هو من يقرأ أرقامك، وهل يناقشها فعلًا. شركاؤنا يراجعون كل ملف شخصيًا، وأدوات التحليل لدينا تعمل على كامل السجلات لا على عينة، ولهذا تظهر الملاحظات في الأسبوع الثاني لا الثامن.', 'On paper a statutory audit looks routine; in practice it is not. What differs is who reads your figures and whether they really discuss them. Our partners review every file personally and our analytics run across all records rather than a sample, so findings appear in week two, not week eight.'),
        methodology: [
            block('التخطيط وتقييم المخاطر', 'Planning and risk assessment', 'نحدد نطاق المراجعة بناءً على مخاطرك الفعلية، لا قائمة عامة جامدة.', 'We scope the audit around your actual risks, not a fixed generic checklist.'),
            block('الفحص الميداني والاختبارات', 'Fieldwork and testing', 'اختبارات جوهرية للأرصدة والمعاملات والضوابط الداخلية، مدعومة بأدوات تحليل ذكية تكشف الانحرافات أسرع من العينات اليدوية.', 'Substantive testing of balances, transactions and internal controls, supported by analytics that surface anomalies faster than manual sampling.'),
            block('مراجعة الشريك', 'Partner review', 'تتم مراجعة كل ملاحظة وتحديها من قِبل شريك مرخّص قبل أن تصلك.', 'A licensed partner reviews and challenges every finding before it reaches you.'),
            block('الرأي الموقّع والإحاطة', 'Signed opinion and briefing', 'تحصل على رأي المراجعة الموقّع، إلى جانب إحاطة بلغة واضحة عن دلالته لأعمالك، لا مجرد ملف من الأوراق.', 'You receive the signed audit opinion with a plain-language briefing on what it means for your business, not just a file of paper.'),
        ],
        deliverables: [
            { title: t('رأي مراجعة موقّع وقوائم مالية مدققة وفق معايير SOCPA', 'Signed audit opinion and statements audited to SOCPA standards') },
            { title: t('خطاب إداري يحدد أوجه القصور في الضوابط مع معالجات عملية', 'Management letter on control weaknesses with practical remedies') },
            { title: t('جلسة إحاطة مع الشريك', 'Briefing session with the partner') },
            { title: t('صياغة جاهزة للبنوك ومجالس الإدارة من المرة الأولى', 'Wording ready for banks and boards the first time') },
        ],
    },
    service('tax-zakat-advisory', 3, t('الاستشارات الضريبية والزكوية', 'Tax and zakat advisory'), t('استبق مواعيد هيئة الزكاة والضريبة والجمارك عبر تتبّع لحظي للامتثال، وشريك زكاة مخصص لمنشأتك.', 'Stay ahead of ZATCA deadlines with live compliance tracking and a zakat partner dedicated to your business.'), 'service-tax.webp'),
    service('accounting-bookkeeping', 4, t('المحاسبة والسجلات المالية', 'Accounting and bookkeeping'), t('سجلات محاسبية دقيقة ومحدثة باستمرار يثق بها بنكك ومجلس إدارتك ومراجعوك، بدعم أدوات تسوية ذكية.', 'Accurate, continuously updated books your bank, board and auditors can trust, backed by smart reconciliation tools.'), 'service-accounting.webp'),
    service('financial-advisory', 5, t('الفحص النافي للجهالة والاستشارات', 'Due diligence and advisory'), t('تحليل مالي دقيق يدعم قرارات الاستحواذ وإعادة الهيكلة والتوسع، مستند إلى معطيات موثوقة ومنهجية صارمة.', 'Precise financial analysis for acquisition, restructuring and expansion decisions, built on reliable data and a strict method.'), 'service-advisory.webp'),
];

const sector = (slug, order, title, summary, extra = {}) => ({ slug, order, title, summary, featured: false, ...extra });

export const sectors = [
    sector('contracting-construction', 1, t('المقاولات والإنشاءات', 'Contracting and construction'), t('عقود طويلة الأجل ومستخلصات ومحتجزات، وإجراءات تصنيف المقاولين.', 'Long-term contracts, progress billings, retentions and contractor classification.'), {
        featured: true,
        bandTitle: t('المقاولات والإنشاءات:\nأرقام تفهمها البنوك', 'Contracting and construction:\nfigures banks understand'),
        bandBody: t('نعكس دورة المشروع من الترسية إلى التسليم في قوائم مالية تقبلها البنوك وجهات تصنيف المقاولين.', 'We carry the project cycle from award to handover into statements that banks and contractor classification bodies accept.'),
        bandCtaLabel: t('تعرف على القطاع', 'Explore the sector'),
        bandImage: img('sector-contracting.webp'),
    }),
    sector('real-estate-construction', 2, t('العقار والتطوير', 'Real estate and development'), t('مشاريع التطوير والبيع على الخارطة (وافي) والصناديق العقارية.', 'Development projects, off-plan sales (Wafi) and real estate funds.')),
    sector('manufacturing-industrial', 3, t('الصناعة والتصنيع', 'Industry and manufacturing'), t('تكلفة الإنتاج والمخزون وقياس نسبة المحتوى المحلي.', 'Production costing, inventory and local content measurement.')),
    sector('retail-ecommerce', 4, t('التجزئة والتجارة', 'Retail and trade'), t('فروع متعددة ومخزون متحرك وضريبة قيمة مضافة.', 'Multiple branches, moving stock and VAT.')),
    sector('healthcare-pharma', 5, t('الرعاية الصحية', 'Healthcare'), t('قوائم مالية للمستشفيات والمراكز الطبية ومتطلبات الجهات المنظمة.', 'Financial statements for hospitals and medical centres, and regulator requirements.')),
    sector('technology-telecom', 6, t('التقنية والشركات الناشئة', 'Technology and startups'), t('قوائم جاهزة للمستثمرين وجولات التمويل ودراسات الجدوى.', 'Investor-ready statements, funding rounds and feasibility studies.')),
    sector('family-businesses', 7, t('الشركات العائلية', 'Family businesses'), t('الحوكمة وانتقال الملكية بين الأجيال، وأعمال التركات والتصفيات.', 'Governance, succession between generations, estates and liquidations.')),
    sector('non-profit', 8, t('القطاع غير الربحي', 'Non-profit sector'), t('تقارير للجمعيات والمؤسسات الخيرية وفق المتطلبات النظامية.', 'Statutory reporting for associations and charitable foundations.')),
];

// ---------------------------------------------------------------------------
// Questions
// ---------------------------------------------------------------------------
// Answers are plain text: the website prints them as written, so HTML tags would be visible to visitors.
const faq = (scope, order, qAr, qEn, aAr, aEn, serviceSlug) => ({ scope, order, serviceSlug, question: t(qAr, qEn), answer: t(aAr, aEn) });

export const faqs = [
    faq('service', 1, 'كم تستغرق المراجعة الخارجية؟', 'How long does an external audit take?', 'في المتوسط أربعة أسابيع من استلام الملف كاملًا، ونحدد الجدول الزمني كتابةً من أول اتصال.', 'Four weeks on average from receiving the complete file; we put the timeline in writing from the first call.', 'external-audit'),
    faq('service', 2, 'من يوقّع على تقرير المراجعة؟', 'Who signs the audit report?', 'شريك مرخّص من الهيئة السعودية للمراجعين والمحاسبين، يشرف على الملف من بدايته إلى توقيعه.', 'A SOCPA-licensed partner who oversees the file from start to signature.', 'external-audit'),
    faq('service', 3, 'هل تقبل البنوك تقاريركم؟', 'Do banks accept your reports?', 'نعم، فنحن نعمل بترخيص رسمي وبمنهجية شبكة دولية مستقلة، وتقاريرنا مقبولة لدى البنوك والجهات الرقابية.', 'Yes. We are officially licensed and follow the method of an independent international network; banks and regulators accept our reports.', 'external-audit'),
    faq('service', 4, 'ما الذي نجهّزه قبل بدء العمل؟', 'What should we prepare before work starts?', 'نرسل لك قائمة محددة بالمستندات بعد المكالمة التعريفية، فلا تضيع الوقت في مراسلات متكررة.', 'We send a precise document list after the introductory call, so no time is lost in back-and-forth.', 'external-audit'),
    faq('service', 5, 'كيف أحصل على عرض سعر؟', 'How do I get a quote?', 'تواصل معنا أو أجب عن أسئلة التقدير القصيرة، وتصلك مسودة العرض خلال 7 أيام عمل.', 'Contact us or answer the short estimate questions, and a draft proposal reaches you within 7 business days.', 'external-audit'),
    faq('contact', 6, 'متى أتوقع الرد على رسالتي؟', 'When should I expect a reply?', 'نرد على جميع الرسائل خلال يوم عمل واحد، ويتواصل معك شريك مرخّص مباشرة.', 'We reply to every message within one business day, and a licensed partner contacts you directly.'),
    faq('contact', 7, 'هل الاستشارة الأولى مجانية؟', 'Is the first consultation free?', 'نعم، المكالمة التعريفية الأولى مجانية وتهدف لفهم احتياجك ونطاق العمل.', 'Yes. The first introductory call is free and aims to understand your need and the scope of work.'),
    faq('contact', 8, 'هل يمكنني زيارة المكتب دون موعد؟', 'Can I visit the office without an appointment?', 'نفضّل حجز موعد مسبق لضمان وجود الشريك المسؤول عن ملفك.', 'We prefer a booked appointment so the partner responsible for your file is there.'),
];

// ---------------------------------------------------------------------------
// Articles. Figma gives a body for one article only; the others get a draft. The newest four fill the home page, as in Figma.
// `body` may use `{{image:file}}`, which the loader replaces with the uploaded address.
// ---------------------------------------------------------------------------
const article = (slug, date, category, file, title, extra = {}) => ({ slug, publishedAt: `${date}T09:00:00.000Z`, category, thumbnail: img(file, title.ar, title.en), title, excerpt: t('', ''), body: t('', ''), isFeatured: false, ...articleDrafts[slug], ...extra });

const auditBodyAr = `<p>المراجعة السنوية لا تبدأ عند وصول المراجع، بل قبلها بأسابيع. المنشآت التي تجهّز ملفاتها مسبقًا تنهي المراجعة أسرع، وتتجنّب مراسلات متكررة وتأخّرًا غير ضروري في تسليم التقرير.</p>
<h2>1. رتّب سجلاتك المحاسبية</h2>
<p>تأكد من إقفال الحسابات الشهرية وتسوية الحسابات البنكية. أي فروق غير مفسَّرة ستتحول إلى أسئلة إضافية أثناء العمل الميداني، وكلما كانت التسويات موثّقة قلّ وقت المراجعة.</p>
<blockquote><p>«كل مستند جاهز قبل البدء يوفّر على فريقك يومًا من الانتظار.»</p><p>شريك مرخّص · الشبيبشيري</p></blockquote>
<h2>2. جهّز المستندات الداعمة</h2>
<ul><li>كشوف الحسابات البنكية لكامل السنة المالية</li><li>عقود العملاء والموردين والالتزامات الجوهرية</li><li>سجل الأصول الثابتة وجداول الإهلاك</li><li>إقرارات الزكاة وضريبة القيمة المضافة المقدّمة</li></ul>
<figure class="image"><img src="{{image:home-reasons.webp}}" alt="اجتماع تحضيري مع فريق المراجعة" width="656" height="340"><figcaption>اجتماع تحضيري مع فريق المراجعة قبل بدء العمل الميداني</figcaption></figure>
<h2>3. حدّد شخصًا واحدًا للتواصل</h2>
<p>وجود نقطة اتصال واحدة داخل المنشأة يختصر الوقت ويمنع تضارب الإجابات. عيّن مسؤولًا يملك صلاحية الوصول إلى الملفات ويستطيع الرد خلال يوم عمل.</p>
<h2>الخلاصة</h2>
<p>بهذه الخطوات الثلاث تتحول المراجعة من عبء موسمي إلى عملية منظّمة، وتصلك القوائم المالية الموقّعة في موعدها، جاهزة للبنوك ومجالس الإدارة.</p>`;

const auditBodyEn = `<p>The annual audit does not start when the auditor arrives but weeks earlier. Businesses that prepare their files in advance finish sooner and avoid repeated messages and needless delay.</p>
<h2>1. Put your accounting records in order</h2>
<p>Close the monthly accounts and reconcile the bank accounts. Any unexplained difference becomes extra questions during fieldwork; the better documented the reconciliations, the shorter the audit.</p>
<blockquote><p>“Every document ready before the start saves your team a day of waiting.”</p><p>Licensed partner · Al-Shabibshiri</p></blockquote>
<h2>2. Prepare the supporting documents</h2>
<ul><li>Bank statements for the full financial year</li><li>Customer and supplier contracts and material commitments</li><li>Fixed asset register and depreciation schedules</li><li>Filed zakat and VAT returns</li></ul>
<figure class="image"><img src="{{image:home-reasons.webp}}" alt="Preparation meeting with the audit team" width="656" height="340"><figcaption>Preparation meeting with the audit team before fieldwork</figcaption></figure>
<h2>3. Name one point of contact</h2>
<p>A single contact inside the business saves time and avoids conflicting answers. Appoint someone with access to the files who can reply within a business day.</p>
<h2>Summary</h2>
<p>With these three steps the audit turns from a seasonal burden into an organised process, and your signed statements arrive on time, ready for banks and boards.</p>`;

export const articles = [
    article('weekly-compliance-reporting', '2026-11-28', 'company-news', 'article-featured.webp', t('أحدث ما نشرناه هذا الأسبوع عن الامتثال والتقارير المالية', 'This week on compliance and financial reporting'), { isFeatured: true, readingMinutes: 6 }),
    article('annual-audit-preparation', '2026-11-18', 'audit', 'article-annual-audit.webp', t('ما الذي تجهّزه منشأتك قبل المراجعة السنوية؟', 'What should your business prepare before the annual audit?'), {
        excerpt: t('ثلاث خطوات تجعل المراجعة السنوية أسرع وأهدأ.', 'Three steps that make the annual audit quicker and calmer.'),
        isFeatured: true,
        readingMinutes: 6,
        body: t(auditBodyAr, auditBodyEn),
        tags: [t('المراجعة', 'Audit'), t('القوائم المالية', 'Financial statements'), t('الامتثال', 'Compliance')],
    }),
    article('ai-and-the-auditor', '2026-11-26', 'audit', 'home-reasons.webp', t('كيف يغيّر الذكاء الاصطناعي عمل مراجع الحسابات؟', 'How is AI changing the auditor’s work?')),
    article('zakat-rules-update', '2026-11-15', 'tax-zakat', 'article-zakat.webp', t('تحديث جديد في أحكام الزكاة للمنشآت', 'A new update to zakat rules for businesses'), { isFeatured: true }),
    article('joins-3e-network', '2026-11-22', 'company-news', 'article-3e.webp', t('الشبيبشيري تنضم إلى شبكة 3E الدولية', 'Al-Shabibshiri joins the 3E international network'), { isFeatured: true }),
    article('local-content-mid-size', '2026-11-24', 'regulations', 'home-gap.webp', t('ما الجديد في المحتوى المحلي للمنشآت المتوسطة', 'What is new in local content for mid-sized businesses')),
    article('quarterly-tax-return-guide', '2026-11-10', 'regulations', 'article-quarterly.webp', t('دليل الإقرار الضريبي الربع سنوي', 'A guide to the quarterly tax return'), { isFeatured: true }),
    article('audit-vs-review', '2026-11-05', 'audit', 'article-audit-vs-review.webp', t('الفروق بين المراجعة والفحص', 'The difference between an audit and a review')),
    article('raising-local-content', '2026-10-28', 'tax-zakat', 'article-raise-local-content.webp', t('كيف ترفع نسبة المحتوى المحلي', 'How to raise your local content score')),
    article('new-qassim-office', '2026-10-20', 'company-news', 'article-qassim-office.webp', t('افتتاح مكتب جديد في القصيم', 'A new office opens in Al Qassim')),
    article('financial-reporting-mistakes', '2026-10-12', 'audit', 'article-mistakes.webp', t('أخطاء شائعة في التقارير المالية', 'Common mistakes in financial reports')),
    // Sector stories carry no date in Figma; these are old enough not to displace the news.
    article('story-contractor-classification', '2026-09-04', 'case-stories', 'sector-contracting.webp', t('قوائم مالية دعمت ترقية تصنيف شركة مقاولات', 'Statements that supported a contractor’s classification upgrade'), { excerpt: t('مراجعة القوائم المالية', 'Financial statement audit'), sectorSlugs: ['contracting-construction'] }),
    article('story-factory-local-content', '2026-09-03', 'case-stories', 'story-factory.webp', t('رفع نسبة المحتوى المحلي لمصنع إلى مستوى المنافسة', 'Raising a factory’s local content score to a competitive level'), { excerpt: t('قياس المحتوى المحلي', 'Local content measurement'), sectorSlugs: ['manufacturing-industrial'] }),
    article('story-retail-vat', '2026-09-02', 'case-stories', 'story-retail.webp', t('ضبط ضريبة القيمة المضافة لسلسلة متاجر بـ 12 فرعًا', 'Getting VAT right for a 12-branch store chain'), { excerpt: t('الزكاة والضريبة', 'Zakat and tax'), sectorSlugs: ['retail-ecommerce'] }),
    article('story-off-plan-reports', '2026-09-01', 'case-stories', 'story-real-estate.webp', t('تقارير وافي لمشروع بيع على الخارطة في الرياض', 'Wafi reports for an off-plan project in Riyadh'), { excerpt: t('البيع على الخارطة', 'Off-plan sales'), sectorSlugs: ['real-estate-construction'] }),
];

// ---------------------------------------------------------------------------
// Jobs. Figma details one job only; the others get drafts.
// ---------------------------------------------------------------------------
const job = (slug, order, department, office, title, employmentType, extra = {}) => ({
    slug, order, department, office, title, employmentType,
    summary: t('', ''), body: t('', ''), experienceMin: null, experienceMax: null, closesAt: null,
    publishedAt: '2026-11-15T09:00:00.000Z', responsibilities: [], requirements: [], benefits: [], ...jobDrafts[slug], ...extra,
});

export const jobs = [
    job('senior-auditor', 1, 'audit-assurance', 'Riyadh', t('مراجع حسابات أول', 'Senior Auditor'), 'full_time', {
        experienceMin: 4,
        // Figma's date has passed by launch, so mock dates are used (Riyadh end of day).
        closesAt: '2027-02-28T20:59:59.000Z',
        // No summary: the page would print it under the title and again in "About the role" below.
        body: t('<h2>نبذة عن الدور</h2><p>نبحث عن مراجع حسابات أول يقود ملفات المراجعة الخارجية من التخطيط حتى إصدار التقرير، ويعمل مباشرة مع الشريك المرخّص ويشرف على فريق صغير من المراجعين.</p>', '<h2>About the role</h2><p>We are looking for a senior auditor to lead external audit files from planning to report, working directly with the licensed partner and supervising a small team.</p>'),
        responsibilities: [
            t('تخطيط أعمال المراجعة وتقدير المخاطر لكل ملف', 'Plan the audit and assess risk for each file'),
            t('قيادة العمل الميداني والإشراف على فريق من 2–4 مراجعين', 'Lead fieldwork and supervise a team of 2–4 auditors'),
            t('مراجعة أوراق العمل وإعداد مسودات التقارير للشريك', 'Review working papers and draft reports for the partner'),
            t('التواصل المباشر مع الإدارة المالية للعملاء', 'Deal directly with clients’ finance management'),
            t('متابعة الملاحظات بعد التسليم ودعم ملفات التمويل', 'Follow up findings after delivery and support financing files'),
        ],
        requirements: [
            t('بكالوريوس محاسبة أو ما يعادله', 'Bachelor’s degree in accounting or equivalent'),
            t('خبرة 4 سنوات أو أكثر في المراجعة الخارجية', '4 or more years in external audit'),
            t('زمالة SOCPA أو CPA، أو التقدّم لها', 'SOCPA or CPA fellowship, or working towards it'),
            t('إلمام بمعايير IFRS المعتمدة في المملكة', 'Knowledge of IFRS as endorsed in Saudi Arabia'),
            t('إجادة العربية والإنجليزية كتابةً وتحدثًا', 'Fluent written and spoken Arabic and English'),
        ],
        benefits: [
            block('راتب تنافسي', 'Competitive salary', 'ومكافأة سنوية مرتبطة بالأداء', 'With a performance-linked annual bonus'),
            block('تأمين طبي', 'Medical insurance', 'لك ولأسرتك من الدرجة الأولى', 'First class, for you and your family'),
            block('دعم الشهادات', 'Certification support', 'رسوم الاختبارات وإجازة مدفوعة للدراسة', 'Exam fees and paid study leave'),
            block('مسار ترقية', 'Promotion path', 'تقييم نصف سنوي بمعايير معلنة', 'Half-yearly reviews against published criteria'),
        ],
    }),
    job('auditor', 2, 'audit-assurance', 'Riyadh', t('مراجع حسابات', 'Auditor'), 'full_time', { experienceMin: 2, experienceMax: 4, closesAt: '2027-03-31T20:59:59.000Z' }),
    job('tax-zakat-specialist', 3, 'tax-zakat', 'Riyadh', t('أخصائي ضرائب وزكاة', 'Tax and Zakat Specialist'), 'full_time', { closesAt: '2027-03-31T20:59:59.000Z' }),
    job('financial-consultant', 4, 'advisory', 'Khobar', t('مستشار مالي', 'Financial Consultant'), 'full_time', { closesAt: '2027-03-31T20:59:59.000Z' }),
    job('accounting-coop-trainee', 5, 'training', 'Qassim', t('متدرب تعاوني – محاسبة', 'Co-op Trainee, Accounting'), 'cooperative_training', { duration: t('6 أشهر', '6 months'), closesAt: '2027-01-31T20:59:59.000Z' }),
];

/** The first question of Figma's fee estimator (411:3854). */
export const revenueQuestion = t('الإيرادات السنوية التقريبية (ريال)', 'Approximate annual revenue (SAR)');

// ---------------------------------------------------------------------------
// Page sections. Only the keys given here are replaced; anything else already saved stays.
// ---------------------------------------------------------------------------
const nav = [
    ['الرئيسية', 'Home', '/'], ['من نحن', 'About', '/about'], ['خدماتنا', 'Services', '/services'], ['القطاعات', 'Sectors', '/sectors'], ['المقالات', 'Articles', '/articles'], ['الوظائف', 'Careers', '/careers'], ['تواصل معنا', 'Contact', '/contact'],
].map(([ar, en, href]) => ({ label: t(ar, en), href }));

const legal = (file, title, subtitle, summary, sections) => ({
    version: '1.0',
    updatedAt: '2026-11-29',
    pdfUrl: { ar: pdf(`${file}-ar.pdf`), en: pdf(`${file}-en.pdf`) },
    hero: pageHeader(title, subtitle),
    summary,
    sections,
    questionCard: { title: t('لديك سؤال؟', 'Have a question?'), body: t(`راسلنا على ${EMAIL} وسنرد خلال يومي عمل.`, `Write to ${EMAIL} and we will reply within two business days.`), action: action('تواصل معنا', 'Contact us', '/contact') },
});
// No numbers in the titles: the website adds them.
const part = (id, titleAr, titleEn, bodyAr, bodyEn) => ({ id, title: t(titleAr, titleEn), body: t(bodyAr, bodyEn) });
const p = (text) => `<p>${text}</p>`;
const ul = (items) => `<ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul>`;

export const sections = {
    'site-chrome': {
        utility: {
            license: t('ترخيص الهيئة السعودية للمراجعين والمحاسبين SOCPA رقم ٥٢٢', 'SOCPA licence No. 522'),
            network: t('عضو مستقل في شبكة 3E Accounting العالمية (٨٠+ دولة)', 'Independent member of 3E Accounting International (80+ countries)'),
            city: t('الرياض · القصيم', 'Riyadh · Al Qassim'),
            phone: { label: t('الهاتف', 'Phone'), value: PHONE },
        },
        nav,
        headerCta: { label: t('اطلب عرض سعر', 'Request a quote'), href: '#quote' },
        footer: {
            description: t('مراجعة يقودها الشركاء، بدقة يدعمها الذكاء الاصطناعي. ترخيص SOCPA رقم 522، وعضو في شبكة 3E Accounting العالمية.', 'Partner-led audit, with AI-supported precision. SOCPA licence No. 522, member of 3E Accounting International.'),
            wordmark: FIRM_SHORT,
            copyright: t('© 2026 مكتب عبدالرحمن الشبيبشيري للاستشارات المهنية. ترخيص رقم 522. عضو شبكة 3E Accounting.', '© 2026 Abdulrahman Al-Shabibshiri Professional Consulting. Licence No. 522. Member of 3E Accounting.'),
            registry: [t('السجل التجاري: 1010469357', 'CR 1010469357'), t('الرقم الضريبي: 310456789200003', 'VAT 310456789200003')],
            socials: [
                { network: 'linkedin', href: 'https://linkedin.com', label: t('لينكدإن', 'LinkedIn') },
                { network: 'x', href: 'https://x.com', label: t('إكس', 'X') },
                { network: 'instagram', href: 'https://instagram.com', label: t('إنستغرام', 'Instagram') },
            ],
            contacts: [
                { type: 'phone', label: t('الهاتف', 'Phone'), value: PHONE },
                { type: 'email', label: t('البريد الإلكتروني', 'Email'), value: EMAIL },
                { type: 'whatsapp', label: t('واتساب', 'WhatsApp'), value: PHONE },
                { type: 'hours', label: t('ساعات العمل', 'Working hours'), value: t('الأحد – الخميس · 8 ص – 5 م', 'Sunday to Thursday · 8 am – 5 pm') },
            ],
        },
    },
    'page-home': {
        hero: {
            title: t('مراجعة يقودها الشركاء، بدقة يدعمها الذكاء الاصطناعي.', 'Partner-led audit, with AI-supported precision.'),
            body: t('تجمع شركة عبدالرحمن الشبيبشيري للاستشارات المهنية بين خبرة شركاء مرخّصين من الهيئة السعودية للمراجعين والمحاسبين القانونيين (SOCPA) وتقنيات مراجعة ذكية، لتقدّم لك دقة الشركات العالمية الكبرى، بسرعة شريك محلي مباشر نتائج حقيقية في أسابيع، لا أشهر.', 'Abdulrahman Al-Shabibshiri Professional Consulting combines SOCPA-licensed partners with smart audit technology to give you global-firm rigour at the speed of a local partner: real results in weeks, not months.'),
            actions: [action('اعرف المزيد', 'Learn more', '/about'), action('خدماتنا', 'Our services', '/services', 'secondary')],
            image: img('home-hero.webp', 'شريك في الشركة', 'A partner of the firm'),
        },
        gap: {
            eyebrow: t('الفجوة التي نملؤها', 'The gap we fill'),
            statement: t('الشركات المتوسطة تستحق ما تحصل عليه الشركات الكبرى: شريكًا يعرف اسمك، ورأيًا موقّعًا في موعده، ومعايير لا تتنازل.', 'Mid-sized companies deserve what large ones get: a partner who knows your name, a signed opinion on time and standards that do not bend.'),
            body: t('تصل معظم المنشآت إلى مرحلة لم يعد فيها المحاسب المحلي قادرًا على اعتماد ما يطلبه البنك ويأتي عرض الشركات العالمية الكبرى بتكلفة مرتفعة، وقائمة انتظار تمتد لأشهر، وفريق مبتدئين لم يلتقِ بك يومًا. تأسست شركتنا لتغطية هذه الفجوة تحديدًا: اعتماد شريك مرخّص، وتواصل مباشر، وتقنية تجعل العمل أسرع بدلًا من أن تجعلك تنتظر في الطابور.', 'Most businesses reach a point where the local accountant can no longer certify what the bank asks for, while the global firms offer high fees, months of waiting and juniors who have never met you. Our firm exists to fill exactly this gap: a licensed partner’s sign-off, direct contact and technology that speeds the work instead of keeping you in a queue.'),
            images: [img('home-gap.webp')],
        },
        services: {
            eyebrow: t('لماذا شركة عبدالرحمن الشبيبشيري', 'Why Abdulrahman Al-Shabibshiri'),
            title: t('مراجعة وامتثال يواكبان اقتصادًا سعوديًا أكثر ذكاءً', 'Audit and compliance that keep pace with a smarter Saudi economy'),
            intro: t('دقة الشركات العالمية الكبرى', 'Global-firm rigour'),
            accent: t('بسرعة شريك محلي مباشر', 'at the speed of a local partner'),
            ctaLabel: t('الحصول على عرض سعر', 'Get a quote'),
            ctaTarget: 'quote',
            highlight: { label: t('متوسط زمن الرد على استفسارك', 'Average reply time'), value: t('يوم عمل واحد', 'One business day'), note: t('من شريك مرخّص مباشرةً، لا من موظف استقبال.', 'From a licensed partner directly, not a receptionist.') },
        },
        reasons: {
            title: t('لماذا تنتقل\nالمنشآت إلينا؟', 'Why do businesses\nmove to us?'),
            description: t('الشخص الذي يراجع عملك هو نفسه من يجيبك عند أي استفسار. بلا طبقات وسيطة.', 'The person who reviews your work is the one who answers your questions. No layers in between.'),
            action: quoteRequest(),
            image: img('home-reasons.webp'),
            pillars: [
                { icon: 'globe-check', ...block('مرخّصون، وموصولون عالميًا.', 'Licensed and globally connected.', 'رخصة SOCPA رقم 522، مع امتداد شبكة 3E Accounting العالمية حين تتجاوز أعمالك حدود المملكة.', 'SOCPA licence No. 522, with the reach of 3E Accounting International when your business goes beyond the Kingdom.') },
                { icon: 'scan', ...block('تقنية تختصر العمل، لا الحكم المهني.', 'Technology that shortens the work, not the judgement.', 'أدوات التحليل لدينا تكشف الانحرافات أسرع من العينات اليدوية، ليذهب وقت الشريك إلى التفكير لا إلى العدّ.', 'Our analytics find anomalies faster than manual sampling, so partner time goes to thinking, not counting.') },
                { icon: 'hexagon-dot', ...block('عمق نادر في المحتوى المحلي.', 'Rare depth in local content.', 'نحن من الشركات القليلة المرخصة من SOCPA التي تمتلك خبرة متخصصة في تصديق المحتوى المحلي.', 'We are among the few SOCPA-licensed firms with specialist experience in local content certification.') },
            ],
            stats: [
                { value: '522', label: t('رقم رخصتنا لدى SOCPA', 'Our SOCPA licence number') },
                { value: 4, suffix: t('أسابيع', 'weeks'), label: t('متوسط إنجاز المراجعة', 'Average audit turnaround') },
                { value: 120, prefix: '+', label: t('عميلًا في 8 قطاعات', 'clients in 8 sectors') },
                { value: 10, suffix: t('سنوات', 'years'), label: t('من الممارسة المهنية', 'Of professional practice') },
            ],
        },
        credentials: {
            title: t('موثقون لدى', 'Accredited by'),
            description: t('نعمل وفق تراخيص واعتمادات الجهات الرسمية، وعضوية شبكات مهنية دولية.', 'We work under official licences and accreditations and belong to international professional networks.'),
        },
        process: {
            eyebrow: t('كيف نعمل', 'How we work'),
            title: t('من أول اتصال', 'From the first call'),
            accent: t('إلى تقرير يحمل توقيع شريك', 'to a partner-signed report'),
            description: t('مسار واضح من أربع خطوات، بمواعيد معلنة من البداية، دون أن تضطر إلى ملاحقة أحد لمعرفة أين وصل ملفك.', 'A clear four-step path with dates set from the start, so you never have to chase anyone about your file.'),
            steps: [
                block('مكالمة تعريفية', 'Introductory call', 'نفهم نشاطك ونطاق العمل والمواعيد التي تلتزم بها أمام البنك أو الجهة الرقابية.', 'We learn your business, the scope and the dates you owe your bank or regulator.'),
                block('عرض سعر خلال 7 أيام عمل', 'Proposal within 7 business days', 'عرض مكتوب بالنطاق والأتعاب والجدول الزمني، دون بنود مخفية.', 'A written proposal with scope, fees and timeline, with nothing hidden.'),
                block('عمل ميداني يقوده شريك', 'Partner-led fieldwork', 'يشرف شريك مرخّص على الفريق، وتكشف أدوات التحليل الانحرافات مبكرًا.', 'A licensed partner leads the team and analytics surface anomalies early.'),
                block('تقرير موقّع وتسليم', 'Signed report and delivery', 'تقرير جاهز للبنوك ومجالس الإدارة، ومتابعة بعد التسليم لأي استفسار.', 'A report ready for banks and boards, with follow-up after delivery.'),
            ],
        },
        partnerQuote,
        newsBlock: { eyebrow: t('الأخبار', 'News'), title: t('أخبار ومقالات تهمّ منشأتك', 'News and articles that matter to your business'), action: action('عرض كل الأخبار', 'View all news', '/articles', 'link') },
        estimatorBlock: { title: t('لست مستعدًا للحديث بعد؟ احصل على رقم خلال 60 ثانية', 'Not ready to talk yet? Get a figure in 60 seconds'), body: t('أجب عن أربعة أسئلة لتحصل على تقدير استرشادي، دون أي التزام.', 'Answer four questions for an indicative estimate, with no commitment.') },
    },
    'page-about': {
        hero: pageHeader(t('مرخّصون، محليّون، ومسؤولون بالاسم', 'Licensed, local and accountable by name'), t('الشركة التي تلجأ إليها المنشآت السعودية حين تتجاوز قدرة المحاسب الفردي، وترفض أن تكون رقمًا في هيكل تنظيمي.', 'The firm Saudi businesses turn to when they outgrow a sole accountant and refuse to be a number in an organisation chart.')),
        statement: t('منذ 10 سنوات، تُعد شركتنا الشريك الذي تلجأ إليه المنشآت السعودية متوسطة الحجم عندما تتجاوز أعمالها قدرة المحاسب المحلي، دون أن ترغب في أن تصبح رقمًا في هيكل أحد مكاتب المراجعة العالمية الكبرى.', 'For 10 years our firm has been the partner mid-sized Saudi businesses turn to when they outgrow a local accountant without wanting to become a number inside a global audit firm.'),
        licenceBody: t('نحن مرخّصون من الهيئة السعودية للمراجعين والمحاسبين القانونيين برخصة رقم 522، وعضو في شبكة 3E Accounting العالمية، نجمع بين الصرامة التقنية التي يتوقعها العملاء الدوليون، والاهتمام المباشر الذي يقوده الشركاء ولا تقدّمه إلا شركة تُدار مباشرة من مؤسسيها.\n\nكل عملية مراجعة، وكل إقرار زكوي، وكل شهادة محتوى محلي، يُصادق عليها شريك يعرف أعمالك عن قرب تدعمه، لا تحلّ محله، أدوات المراجعة الذكية التي طوّرناها للعمل بسرعة أكبر ودقة أعلى.', 'We are licensed by SOCPA (licence No. 522) and belong to 3E Accounting International, combining the technical rigour international clients expect with the direct partner attention only a founder-run firm gives.\n\nEvery audit, zakat return and local content certificate is approved by a partner who knows your business closely, supported, not replaced, by the smart audit tools we built to work faster and more accurately.'),
        action: { label: t('تحميل ملف الشركة التعريفي', 'Download the company profile'), href: pdf('company-profile.pdf'), variant: 'primary' },
        signatoryBlock: {
            eyebrow: t('من يوقّع ملفك', 'Who signs your file'),
            title: t('عبدالرحمن الشبيبشيري للاستشارات المهنية، مرخّص من الهيئة السعودية للمراجعين والمحاسبين القانونيين.', 'Abdulrahman Al-Shabibshiri Professional Consulting, licensed by SOCPA.'),
            accent: t('120+ عميل في 8 قطاعات', '120+ clients in 8 sectors'),
            paragraphs: [
                t('بدأنا من ملاحظة بسيطة: معظم المنشآت المتوسطة تقع بين مكتب محاسبة محلي لا يكفي لطلبات البنوك، وشركة عالمية كبرى لا تعرف اسمها. أسّسنا الشبيبشيري لسدّ هذه الفجوة.', 'We started from a simple observation: most mid-sized businesses sit between a local accountant who cannot meet bank requirements and a global firm that does not know their name. We founded Al-Shabibshiri to close that gap.'),
                t('يشرف على كل ملف شريك مرخّص من الهيئة السعودية للمراجعين والمحاسبين (SOCPA)، وتكشف أدوات التحليل الانحرافات مبكرًا، فيصل إليك تقرير موقّع في موعده.', 'A SOCPA-licensed partner oversees every file and analytics surface anomalies early, so your signed report arrives on time.'),
            ],
            action: quoteRequest(),
            image: img('palms.webp'),
            caption: t('ترخيص الهيئة السعودية للمراجعين والمحاسبين القانونيين رقم 522\nعضو مستقل في شبكة 3E Accounting العالمية ، الرياض والقصيم', 'SOCPA licence No. 522\nIndependent member of 3E Accounting International, Riyadh and Al Qassim'),
        },
        commitments: {
            title: t('ماذا يعني «بقيادة الشركاء» عمليًا', 'What “partner-led” means in practice'),
            subtitle: t('عبارة سهلة الصياغة، صعبة التطبيق. عندنا تعني ثلاثة التزامات محددة.', 'Easy to say, hard to do. For us it means three specific commitments.'),
            // Figma writes each commitment as one passage; the form needs a title and a text, so each is split at its first clause.
            items: [
                block('الشريك الذي يحدد نطاق عملك هو الشريك الذي يراجعه؛', 'The partner who scopes your work is the one who reviews it,', 'ولديك رقم مباشر باسم الشخص.', 'and you have a direct number with that person’s name.'),
                block('لا قائمة انتظار؛', 'No waiting list:', 'وإذا رأينا أن ما تحتاجه أقل مما طلبت، نخبرك قبل توقيع خطاب الارتباط لا بعده.', 'And if you need less than you asked for, we tell you before the engagement letter is signed, not after.'),
                block('التقنية عندنا في خدمة هذا الالتزام لا بديلًا عنه.', 'Technology serves this commitment; it does not replace it.', 'أدوات التحليل تتكفل بالحجم — العينات، والتسويات، وكشف الانحرافات — وهي تحديدًا الأعمال التي كانت تستهلك أسبوعًا من وقت الشريك. وما تكسبه أنت هو حكم مهني أعلى مقابل كل ريال، لا أقل.', 'Analytics handle the volume (sampling, reconciliations, anomaly detection), exactly the work that used to take a week of partner time. You gain more professional judgement per riyal, not less.'),
            ],
        },
        officesTitle: t('ثلاثة مكاتب قريبة منك', 'Three offices close to you'),
        partnerQuote,
    },
    'page-services': {
        hero: pageHeader(t('خمس خدمات، ومعيار واحد', 'Five services, one standard'), t('كل مُخرَج يراجعه ويوقّعه شريك مرخّص من الهيئة السعودية للمراجعين والمحاسبين القانونيين — أيًّا كان الباب الذي دخلت منه.', 'Every deliverable is reviewed and signed by a SOCPA-licensed partner, whichever door you came in through.')),
        statement: t('تسعى معظم الشركات لبيعك أكبر ارتباط توافق عليه. نحن نفضّل تحديد أصغر نطاق يحلّ مشكلتك فعلًا، لأن الارتباط الثاني أثمن بكثير من بيع خدمة إضافية.', 'Most firms try to sell you the largest engagement you will accept. We prefer the smallest scope that really solves your problem, because the second engagement is worth far more than an upsell.'),
        partnerQuote,
    },
    'service-shared': {
        notSureTitle: t('لست متأكدًا إذا كانت الخدمة لك أو لا؟', 'Not sure whether this service is for you?'),
        faqTitle: t('الأسئلة الشائعة', 'Frequently asked questions'),
        ctaCards: {
            expert: { title: t('تحدّث مع خبير', 'Talk to an expert'), body: t('شاركنا بعض التفاصيل عن منشأتك، وسيساعدك فريقنا على اختيار الباقة الأنسب لاحتياجاتك.', 'Tell us a little about your business and our team will help you choose what fits.'), action: action('تواصل معنا', 'Contact us', '/contact') },
            faq: { title: t('استكشف الأسئلة الشائعة', 'Explore the FAQs'), body: t('مرّر للأسفل لتجد إجابات عن أكثر الأسئلة شيوعًا.', 'Scroll down for answers to the most common questions.'), action: action('الأسئلة الشائعة', 'FAQs', '#faq') },
        },
    },
    'page-sectors': {
        hero: pageHeader(t('القطاعات التي نخدمها', 'The sectors we serve'), t('نعرف أنظمة قطاعك ومخاطره قبل أن نراجع أرقامه، ويوقّع كل تقرير شريك مرخّص.', 'We know your sector’s rules and risks before we audit its figures, and a licensed partner signs every report.')),
        statement: t('لكل قطاع لغته وأنظمته ومخاطره. نتحدّثها جميعًا قبل أن نراجع رقمًا واحدًا.', 'Every sector has its own language, rules and risks. We speak them all before auditing a single figure.'),
        indexTitle: t('دليل القطاعات', 'Sector index'),
        indexDescription: t('اختر قطاعك لتعرف كيف نعمل مع منشآت تشبه منشأتك.', 'Choose your sector to see how we work with businesses like yours.'),
        caseStories: { eyebrow: t('من واقع عملنا', 'From our work'), title: t('قصص من القطاعات التي نخدمها', 'Stories from the sectors we serve'), action: action('عرض كل القصص', 'View all stories', '/articles?category=case-stories') },
    },
    'page-articles': {
        hero: pageHeader(t('المقالات', 'Articles'), t('تابع آخر الأخبار والإعلانات والمستجدات', 'Follow the latest news, announcements and updates')),
        featuredTitle: t('قسم الأخبار المميزة', 'Featured news'),
        listEyebrow: t('الأخبار', 'News'),
        listTitle: t('آخر الأخبار', 'Latest news'),
    },
    'page-careers': {
        hero: pageHeader(t('الوظائف', 'Careers'), t('انضم إلى فريق يعرف اسمك، ويقدّر عملك، ويستثمر في نموّك المهني.', 'Join a team that knows your name, values your work and invests in your growth.')),
        perks: {
            eyebrow: t('لماذا الشبيبشيري', 'Why Al-Shabibshiri'),
            title: t('بيئة عمل تصنع منك مهنيًا أفضل', 'A workplace that makes you a better professional'),
            items: [
                { icon: 'graduation', ...block('تعلّم بجوار شريك', 'Learn beside a partner', 'إشراف يومي من شريك مرخّص وملفات حقيقية من الشهر الأول.', 'Daily supervision from a licensed partner and real files from the first month.') },
                { icon: 'trend', ...block('مسار مهني واضح', 'A clear career path', 'ترقيات معلنة ودعم كامل لاجتياز SOCPA والشهادات المهنية.', 'Published promotion criteria and full support for SOCPA and professional certificates.') },
                { icon: 'people', ...block('فريق كبير متعاون', 'A large, collaborative team', 'تعرف زملاءك ويعرفونك، ويُسمع رأيك في كل ملف.', 'You know your colleagues, they know you, and your view is heard on every file.') },
                { icon: 'clock', ...block('توازن صحي', 'A healthy balance', 'دوام منظّم ومواسم ذروة مخطّط لها مسبقًا دون مفاجآت.', 'Organised hours and peak seasons planned ahead, with no surprises.') },
            ],
        },
        team: {
            eyebrow: t('حياتنا في الشبيبشيري', 'Life at Al-Shabibshiri'),
            title: t('فريق كبير،', 'A large team,'),
            accent: t('أثر كبير', 'a large impact'),
            body: t('نعمل مع منشآت من قطاعات مختلفة، ويشارك كل عضو في الفريق في ملفات حقيقية منذ يومه الأول، بإشراف مباشر من الشريك المرخّص.', 'We work with businesses across sectors, and everyone works on real files from day one under a licensed partner’s direct supervision.'),
            image: img('author.webp'),
            quote: {
                text: t('«تعلّمت هنا في سنة ما لم أتعلمه في ثلاث، لأنني أعمل على ملفات حقيقية بجوار الشريك.»', '“I learned in one year here what I had not learned in three, because I work on real files beside the partner.”'),
                name: t('سارة القحطاني', 'Sarah Al-Qahtani'),
                role: t('مراجعة حسابات · منذ 2023', 'Auditor · since 2023'),
                avatar: img('author.webp'),
            },
            stats: [
                { value: '+120', label: t('عميلًا نخدمهم', 'clients served') },
                { value: '8', label: t('قطاعات', 'sectors') },
                { value: '92%', label: t('نسبة البقاء', 'retention rate') },
            ],
            photos: [img('boardroom.webp'), img('home-hero.webp'), img('service-local-content.webp'), img('service-advisory.webp')],
        },
        jobsEyebrow: t('الوظائف المتاحة', 'Open positions'),
        jobsTitle: t('ابحث عن دورك القادم', 'Find your next role'),
        hiringSteps: {
            eyebrow: t('مراحل التوظيف', 'Hiring stages'),
            title: t('من طلبك إلى أول يوم عمل', 'From application to first day'),
            steps: [
                block('قدّم طلبك', 'Apply', 'أرسل سيرتك الذاتية عبر النموذج في صفحة الوظيفة.', 'Send your CV through the form on the job page.'),
                block('مكالمة تعريفية', 'Introductory call', 'حديث قصير مع فريق الموارد البشرية خلال أسبوع.', 'A short talk with our HR team within a week.'),
                block('مقابلة مع الشريك', 'Partner interview', 'نناقش خبرتك وحالة عملية من واقع ملفاتنا.', 'We discuss your experience and a practical case from our files.'),
                block('العرض والانضمام', 'Offer and onboarding', 'عرض مكتوب وخطة واضحة لأول 90 يومًا.', 'A written offer and a clear plan for your first 90 days.'),
            ],
        },
        jobSidebarQuestionCard: { title: t('لديك سؤال عن الوظيفة؟', 'A question about the job?'), body: t(`راسلنا على ${EMAIL} وسنرد خلال يومي عمل.`, `Write to ${EMAIL} and we will reply within two business days.`), action: action('تواصل معنا', 'Contact us', '/contact') },
    },
    'page-contact': {
        hero: pageHeader(t('تواصل معنا', 'Contact us'), t('أخبرنا باحتياجك، وسيردّ عليك شريك مرخّص خلال يوم عمل واحد.', 'Tell us what you need and a licensed partner will reply within one business day.')),
        intro: { eyebrow: t('نحن هنا لمساعدتك', 'We are here to help'), title: t('لنتحدث عن منشأتك', 'Let’s talk about your business'), body: t('اختر الطريقة الأنسب لك، أو املأ النموذج وسنعود إليك بعرض واضح للنطاق والأتعاب.', 'Choose the way that suits you, or fill in the form and we will come back with a clear scope and fee proposal.') },
        form: { title: t('أرسل لنا رسالة', 'Send us a message'), subtitle: t('نرد على جميع الرسائل خلال يوم عمل واحد.', 'We reply to every message within one business day.'), successTitle: t('وصلتنا رسالتك', 'We have your message'), successBody: t('سيتواصل معك شريك مرخّص خلال يوم عمل واحد.', 'A licensed partner will contact you within one business day.') },
        offices: { eyebrow: t('مكاتبنا', 'Our offices'), title: t('ثلاثة مكاتب لخدمتك في المملكة', 'Three offices serving you across the Kingdom'), mapImage: img('contact-map.webp', 'خريطة مكاتبنا', 'Map of our offices') },
        faq: { eyebrow: t('أسئلة سريعة', 'Quick questions'), title: t('قبل أن تتواصل معنا', 'Before you contact us') },
    },
    'legal-privacy': legal(
        'privacy',
        t('سياسة الخصوصية', 'Privacy Policy'),
        t('كيف نجمع بياناتك ونستخدمها ونحميها، بلغة واضحة.', 'How we collect, use and protect your data, in plain language.'),
        [
            t('نجمع الحد الأدنى من البيانات اللازمة لتقديم خدماتنا والرد على طلباتك.', 'We collect only the data needed to provide our services and answer your requests.'),
            t('لا نبيع بياناتك ولا نشاركها لأغراض تسويقية مع أي طرف.', 'We never sell your data or share it with anyone for marketing.'),
            t('يمكنك طلب الاطلاع على بياناتك أو تصحيحها أو حذفها في أي وقت.', 'You may ask to see, correct or delete your data at any time.'),
        ],
        [
            part('data-we-collect', 'البيانات التي نجمعها', 'Data we collect', p('نجمع البيانات التي تقدّمها لنا مباشرة عند التواصل معنا أو طلب خدمة أو التقديم على وظيفة، إضافة إلى بيانات تقنية محدودة عند تصفّح الموقع.') + ul(['بيانات التعريف: الاسم، المنشأة، المسمى الوظيفي', 'بيانات التواصل: البريد الإلكتروني ورقم الجوال', 'البيانات التقنية: نوع المتصفح وعنوان IP وملفات تعريف الارتباط']), p('We collect what you give us when you contact us, request a service or apply for a job, plus limited technical data while you browse.') + ul(['Identity: name, business, job title', 'Contact: email address and mobile number', 'Technical: browser type, IP address and cookies'])),
            part('how-we-use', 'كيف نستخدم بياناتك', 'How we use your data', p('نستخدم بياناتك للرد على استفساراتك، وتقديم الخدمات المتعاقد عليها، والامتثال للمتطلبات النظامية والمهنية، وتحسين تجربة استخدام الموقع.'), p('We use your data to answer you, deliver contracted services, meet legal and professional requirements and improve the website.')),
            part('legal-basis', 'الأساس النظامي للمعالجة', 'Legal basis', p('نعالج البيانات وفق نظام حماية البيانات الشخصية في المملكة العربية السعودية، بناءً على موافقتك أو تنفيذ عقد أو التزام نظامي.'), p('We process data under the Saudi Personal Data Protection Law, based on your consent, a contract or a legal duty.')),
            part('sharing', 'مشاركة البيانات', 'Sharing', p('لا نشارك بياناتك إلا مع مقدّمي خدمات موثوقين يعملون نيابةً عنا وبموجب التزامات سرية، أو مع الجهات الرسمية عند وجود متطلب نظامي.'), p('We share data only with trusted providers working for us under confidentiality, or with authorities when the law requires it.')),
            part('cookies', 'ملفات تعريف الارتباط', 'Cookies', p('نستخدم ملفات ضرورية لتشغيل الموقع، وملفات تحليلية يمكنك رفضها من إعدادات ملفات تعريف الارتباط.'), p('We use essential cookies to run the site and analytics cookies you can refuse in cookie settings.')),
            part('protection', 'حماية البيانات والاحتفاظ بها', 'Protection and retention', p('نطبّق ضوابط تقنية وإدارية لحماية البيانات، ونحتفظ بها للمدة اللازمة للغرض الذي جُمعت من أجله أو وفق ما تتطلبه الأنظمة المهنية.'), p('We apply technical and organisational safeguards and keep data only as long as its purpose or professional rules require.')),
            part('your-rights', 'حقوقك', 'Your rights', p('يحق لك الاطلاع على بياناتك وتصحيحها وطلب حذفها، وسحب موافقتك في أي وقت، وتقديم شكوى إلى الجهة المختصة.'), p('You may access, correct or delete your data, withdraw consent at any time and complain to the competent authority.')),
            part('contact', 'تواصل معنا', 'Contact us', p(`لأي استفسار يخص هذه السياسة، راسلنا على ${EMAIL}.`), p(`For any question about this policy, write to ${EMAIL}.`)),
        ],
    ),
    'legal-terms': legal(
        'terms',
        t('الشروط والأحكام', 'Terms and Conditions'),
        t('الشروط التي تحكم استخدامك لموقعنا وخدماتنا.', 'The terms that govern your use of our website and services.'),
        [
            t('استخدامك للموقع يعني موافقتك على هذه الشروط.', 'Using the website means you accept these terms.'),
            t('المحتوى المنشور للمعلومات العامة ولا يُعد استشارة مهنية.', 'Published content is general information, not professional advice.'),
            t('تحكم هذه الشروط أنظمة المملكة العربية السعودية.', 'The laws of Saudi Arabia govern these terms.'),
        ],
        [
            part('acceptance', 'القبول بالشروط', 'Acceptance', p('باستخدامك لهذا الموقع فإنك توافق على الالتزام بهذه الشروط والأحكام. إذا كنت لا توافق عليها، يُرجى عدم استخدام الموقع.'), p('By using this website you agree to these terms. If you do not agree, please do not use it.')),
            part('content', 'طبيعة المحتوى', 'Nature of the content', p('المقالات والأدوات المنشورة على الموقع لأغراض معلوماتية عامة، ولا تمثّل استشارة مهنية أو رأيًا مراجعًا لحالة بعينها.'), p('Articles and tools here are general information, not professional advice or an audit opinion on any case.')),
            part('services', 'الخدمات المهنية', 'Professional services', p('تُقدَّم خدماتنا المهنية بموجب خطاب ارتباط مستقل يحدد النطاق والأتعاب والمسؤوليات، وتسري شروطه على أي تعارض مع هذه الصفحة.'), p('Professional services are provided under a separate engagement letter setting scope, fees and responsibilities, which prevails over this page.')),
            part('estimator', 'حاسبة التقدير', 'Fee estimator', p('النتائج التي تقدمها أداة التقدير استرشادية فقط، ولا تُعد عرض سعر ملزمًا.'), p('Estimator results are indicative only and are not a binding quotation.')),
            part('intellectual-property', 'الملكية الفكرية', 'Intellectual property', p('جميع المحتويات والشعارات والتصاميم مملوكة للشركة، ولا يجوز نسخها أو إعادة نشرها دون إذن كتابي مسبق.'), p('All content, logos and designs belong to the firm and may not be copied or republished without prior written permission.')),
            part('acceptable-use', 'الاستخدام المقبول', 'Acceptable use', p('يُحظر استخدام الموقع بأي طريقة قد تضر به أو بمستخدميه، بما في ذلك:') + ul(['محاولة الوصول غير المصرّح به إلى الأنظمة', 'إرسال محتوى مضلل أو ضار عبر النماذج', 'جمع بيانات المستخدمين بوسائل آلية']), p('You may not use the website in any way that harms it or its users, including:') + ul(['Attempting unauthorised access to systems', 'Sending misleading or harmful content through forms', 'Collecting user data by automated means'])),
            part('liability', 'حدود المسؤولية', 'Limitation of liability', p('لا نتحمل المسؤولية عن أي أضرار ناتجة عن الاعتماد على المحتوى العام للموقع دون التعاقد معنا على خدمة مهنية.'), p('We are not liable for damage from relying on general website content without engaging us for a professional service.')),
            part('changes', 'التعديلات', 'Changes', p('قد نحدّث هذه الشروط من وقت لآخر، ويسري التحديث من تاريخ نشره على هذه الصفحة.'), p('We may update these terms; an update applies from the date it is published here.')),
            part('governing-law', 'القانون الحاكم', 'Governing law', p('تخضع هذه الشروط لأنظمة المملكة العربية السعودية، وتختص محاكم مدينة الرياض بالنظر في أي نزاع.'), p('These terms are governed by the laws of Saudi Arabia, and the courts of Riyadh have jurisdiction.')),
        ],
    ),
};

export const seoPages = {
    home: {
        title: t(FIRM_AR, FIRM_EN),
        description: t(
            'مكتب مراجعة واستشارات زكوية وضريبية مرخّص من الهيئة السعودية للمراجعين والمحاسبين في الرياض والخبر والقصيم، بدعم واضح وعملي للأعمال السعودية النامية.',
            'SOCPA-licensed audit, zakat and tax advisory firm in Riyadh, Al-Khobar and Al-Qassim. Clear, practical support for growing Saudi businesses.',
        ),
    },
    about: {
        title: t(`من نحن | ${FIRM_AR}`, `About Us | ${FIRM_EN}`),
        description: t(
            `تعرّف على ${FIRM_AR}: شركاء مرخّصون وعضو في شبكة 3E للمحاسبة، نخدم الأعمال السعودية من مكاتبنا في الرياض والخبر والقصيم.`,
            `Meet ${FIRM_EN}: SOCPA-licensed partners and a member of 3E Accounting, serving Saudi businesses from our offices in Riyadh, Al-Khobar and Al-Qassim.`,
        ),
    },
    services: {
        title: t(`خدماتنا | ${FIRM_AR}`, `Our Services | ${FIRM_EN}`),
        description: t(
            'خدمات المراجعة الخارجية، والزكاة والضريبة، والمحتوى المحلي، والمحاسبة، والاستشارات المالية من شركاء مرخّصين في الرياض والخبر والقصيم.',
            'External audit, zakat and tax, local content, accounting and financial advisory from SOCPA-licensed partners in Riyadh, Al-Khobar and Al-Qassim.',
        ),
    },
    sectors: {
        title: t(`القطاعات | ${FIRM_AR}`, `Sectors | ${FIRM_EN}`),
        description: t(
            'خبرة قطاعية عبر القطاعات الاقتصادية في المملكة العربية السعودية: المقاولات، العقار، الصناعة، التجزئة، الرعاية الصحية، التقنية، والشركات العائلية.',
            'Sector expertise across Saudi industries: contracting, real estate, manufacturing, retail, healthcare, technology and family businesses.',
        ),
    },
    articles: {
        title: t(`المقالات | ${FIRM_AR}`, `Articles | ${FIRM_EN}`),
        description: t(
            'مقالات وتحديثات عن المراجعة والزكاة والضريبة والمحتوى المحلي في المملكة العربية السعودية، يكتبها شركاؤنا المرخّصون بلغة واضحة.',
            'Articles and updates on audit, zakat, tax and local content in Saudi Arabia, written plainly by our licensed partners.',
        ),
    },
    careers: {
        title: t(`الوظائف | ${FIRM_AR}`, `Careers | ${FIRM_EN}`),
        description: t(
            `انضم إلى فريق ${FIRM_AR}. اطّلع على الوظائف المتاحة في مكاتبنا في الرياض والخبر والقصيم وقدّم طلبك إلكترونيًا.`,
            `Join ${FIRM_EN}. Explore open roles across our offices in Riyadh, Al-Khobar and Al-Qassim and apply online.`,
        ),
    },
    contact: {
        title: t(`تواصل معنا | ${FIRM_AR}`, `Contact Us | ${FIRM_EN}`),
        description: t(
            'تواصل مع مكاتبنا في الرياض والخبر والقصيم. أرسل استفسارك أو اطلب عرض سعر لخدمات المراجعة والزكاة والضريبة والمحتوى المحلي.',
            'Get in touch with our offices in Riyadh, Al-Khobar and Al-Qassim. Send an inquiry or request a quote for audit, zakat, tax and local content services.',
        ),
    },
    privacy: {
        title: t(`سياسة الخصوصية | ${FIRM_AR}`, `Privacy Policy | ${FIRM_EN}`),
        description: t(
            `كيف تجمع ${FIRM_AR} بياناتك الشخصية وتستخدمها وتحميها وفق نظام حماية البيانات الشخصية السعودي، وما هي حقوقك.`,
            `How ${FIRM_EN} collects, uses and protects personal data under the Saudi Personal Data Protection Law, and your rights.`,
        ),
    },
    terms: {
        title: t(`الشروط والأحكام | ${FIRM_AR}`, `Terms and Conditions | ${FIRM_EN}`),
        description: t(
            `الشروط والأحكام التي تنطبق على استخدام موقع وخدمات ${FIRM_AR}.`,
            `The terms and conditions that apply to using the ${FIRM_EN} website and services.`,
        ),
    },
    accessibility: {
        title: t(`إمكانية الوصول | ${FIRM_AR}`, `Accessibility | ${FIRM_EN}`),
        description: t(
            `التزام ${FIRM_AR} بموقع يمكن للجميع الوصول إليه، والمعايير التي نتبعها، وكيف تخبرنا عن أي عائق.`,
            `${FIRM_EN}’s commitment to an accessible website, the standards we follow and how to report any barrier.`,
        ),
    },
};
