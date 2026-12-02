/**
 * Draft text for what Figma shows without any: article bodies, job descriptions and service details. Dummy content written
 * for testing, in both languages; none of it has been reviewed by the firm.
 */
const t = (ar, en) => ({ ar, en });
const block = (ar, en, bodyAr, bodyEn) => ({ title: t(ar, en), body: t(bodyAr, bodyEn) });

/** `parts`: [heading ar, heading en, paragraph ar, paragraph en]. */
const body = (introAr, introEn, parts) => {
    const html = (lang) =>
        [`<p>${lang === 'ar' ? introAr : introEn}</p>`, ...parts.map(([ha, he, pa, pe]) => `<h2>${lang === 'ar' ? ha : he}</h2><p>${lang === 'ar' ? pa : pe}</p>`)].join('\n');
    return { excerpt: t(introAr, introEn), body: t(html('ar'), html('en')) };
};

export const articleDrafts = {
    'weekly-compliance-reporting': body('ملخص هذا الأسبوع لأبرز ما يهم المنشآت في الامتثال وإعداد التقارير المالية.', 'This week’s summary of what matters to businesses in compliance and financial reporting.', [
        ['مواعيد قريبة', 'Dates coming up', 'راجع تقويم الإقرارات الضريبية والزكوية، وحدد مسؤولًا عن كل موعد قبل أسبوعين على الأقل من حلوله.', 'Check the tax and zakat filing calendar and give each date an owner at least two weeks ahead.'],
        ['جودة التقارير', 'Report quality', 'التسويات الشهرية الموثقة تقلل أسئلة المراجعة وتمنح الإدارة صورة أدق عن وضع المنشأة.', 'Documented monthly reconciliations mean fewer audit questions and a clearer picture for management.'],
        ['ما نقترحه', 'What we suggest', 'ابدأ بإقفال الشهر الحالي خلال عشرة أيام، ثم قصّر المدة تدريجيًا.', 'Close the current month within ten days, then shorten the period step by step.'],
    ]),
    'ai-and-the-auditor': body('أدوات التحليل الذكية تغيّر طريقة عمل المراجع، ولا تغيّر مسؤوليته عن الرأي الذي يوقّعه.', 'Smart analytics are changing how auditors work, not their responsibility for the opinion they sign.', [
        ['من العينة إلى السجل الكامل', 'From samples to full records', 'يمكن فحص جميع القيود بدل عينة محدودة، فتظهر الانحرافات في وقت أبكر من العمل الميداني.', 'Every entry can be examined instead of a limited sample, so anomalies appear earlier in fieldwork.'],
        ['حدود الأداة', 'The limits of the tool', 'الأداة تشير إلى ما يستحق السؤال، أما تفسيره والحكم عليه فيبقى للشريك المرخّص.', 'The tool points to what deserves a question; explaining and judging it stays with the licensed partner.'],
        ['ما يعنيه ذلك لمنشأتك', 'What it means for you', 'سجلات رقمية منظمة تختصر وقت المراجعة وتقلل طلبات المستندات المتكررة.', 'Well-kept digital records shorten the audit and cut repeated document requests.'],
    ]),
    'local-content-mid-size': body('المنشآت المتوسطة مطالبة بقياس المحتوى المحلي بدقة متى أرادت المنافسة على العقود الحكومية.', 'Mid-sized businesses need an accurate local content score to compete for government contracts.', [
        ['ما الذي يُقاس', 'What is measured', 'يشمل القياس القوى العاملة، والسلع والخدمات، وتدريب الكوادر، والإنفاق على الموردين المحليين.', 'The score covers workforce, goods and services, training and spending with local suppliers.'],
        ['البيانات المطلوبة', 'The data you need', 'قوائم مالية مدققة، وسجل الرواتب، وتصنيف المشتريات حسب منشأ المورد.', 'Audited statements, payroll records and purchases classified by supplier origin.'],
        ['البداية الصحيحة', 'Where to start', 'صنّف مشتريات السنة الحالية من الآن، فإعادة تصنيفها لاحقًا تستهلك أسابيع.', 'Classify this year’s purchases now; doing it afterwards takes weeks.'],
    ]),
    'joins-3e-network': body('انضمت الشركة إلى شبكة 3E Accounting الدولية بصفتها عضوًا مستقلًا.', 'The firm has joined the 3E Accounting international network as an independent member.', [
        ['ماذا تضيف العضوية', 'What membership adds', 'وصول إلى مكاتب أعضاء في أكثر من 80 دولة لدعم العملاء الذين تمتد أعمالهم خارج المملكة.', 'Access to member firms in more than 80 countries for clients whose business reaches beyond the Kingdom.'],
        ['ما الذي لا يتغير', 'What stays the same', 'يبقى الشريك المرخّص هو من يشرف على ملفك ويوقّع تقريرك.', 'A licensed partner still leads your file and signs your report.'],
    ]),
    'zakat-rules-update': body('تحديثات أحكام الزكاة تستدعي مراجعة طريقة احتساب الوعاء قبل إعداد الإقرار القادم.', 'Changes to the zakat rules call for a review of the base calculation before the next return.', [
        ['راجع مكونات الوعاء', 'Review the base', 'تأكد من تصنيف مصادر التمويل والأصول غير المتداولة وفق ما تسمح به اللائحة.', 'Check that funding sources and non-current assets are classified as the regulation allows.'],
        ['وثّق التقديرات', 'Document your estimates', 'احتفظ بأساس كل تقدير ومستنداته، فهي أول ما يُطلب عند الفحص.', 'Keep the basis and evidence of each estimate; they are the first thing an examination asks for.'],
        ['استشر مبكرًا', 'Ask early', 'مراجعة أولية قبل نهاية السنة تمنحك وقتًا للتصحيح دون غرامات.', 'A review before year end leaves time to correct without penalties.'],
    ]),
    'quarterly-tax-return-guide': body('خطوات مختصرة لإعداد الإقرار الضريبي الربع سنوي دون مفاجآت في اللحظة الأخيرة.', 'A short guide to preparing the quarterly tax return without last-minute surprises.', [
        ['طابق المبيعات', 'Match your sales', 'قارن إجمالي الفواتير بالإيرادات المسجلة وفسّر كل فرق.', 'Compare total invoices with recorded revenue and explain every difference.'],
        ['تحقق من المدخلات', 'Check input tax', 'لا تُدرج إلا الضريبة المؤيدة بفاتورة ضريبية مستوفية للمتطلبات.', 'Claim only tax supported by a compliant tax invoice.'],
        ['قدّم مبكرًا', 'File early', 'التقديم قبل الموعد بأيام يترك وقتًا لمعالجة أي رفض.', 'Filing a few days early leaves time to deal with a rejection.'],
    ]),
    'audit-vs-review': body('المراجعة والفحص خدمتان مختلفتان في العمق ومستوى التأكيد الذي تقدمانه.', 'An audit and a review differ in depth and in the assurance they give.', [
        ['المراجعة', 'The audit', 'تقدم تأكيدًا معقولًا يستند إلى اختبارات للأرصدة والضوابط، وتنتهي برأي موقّع.', 'It gives reasonable assurance from testing balances and controls, and ends in a signed opinion.'],
        ['الفحص', 'The review', 'يقدم تأكيدًا محدودًا يعتمد على الاستفسارات والإجراءات التحليلية.', 'It gives limited assurance based on enquiries and analytical procedures.'],
        ['أيهما تحتاج', 'Which one you need', 'البنوك والمتطلبات النظامية السنوية تطلب المراجعة غالبًا، والفحص يناسب التقارير المرحلية.', 'Banks and annual statutory requirements usually ask for an audit; a review suits interim reports.'],
    ]),
    'raising-local-content': body('رفع نسبة المحتوى المحلي يبدأ بقرارات شراء وتوظيف تُتابع على مدار السنة.', 'Raising your local content score starts with buying and hiring decisions tracked all year.', [
        ['الموردون', 'Suppliers', 'قارن موردينك بدرجاتهم في المحتوى المحلي، وابدأ بأكبر بنود الإنفاق.', 'Compare suppliers by their local content scores, starting with your largest spend.'],
        ['الكوادر', 'People', 'رواتب السعوديين وتدريبهم تؤثر مباشرة في النتيجة.', 'Saudi salaries and training count directly towards the score.'],
        ['المتابعة', 'Follow-up', 'قِس النسبة كل ربع سنة لتصحح المسار قبل التقرير السنوي.', 'Measure quarterly so you can correct course before the annual report.'],
    ]),
    'new-qassim-office': body('افتتحنا مكتبًا في القصيم لنكون أقرب إلى عملائنا في المنطقة.', 'We have opened an office in Al Qassim to be closer to our clients in the region.', [
        ['خدمات المكتب', 'What the office offers', 'المراجعة الخارجية، والاستشارات الزكوية والضريبية، والمحاسبة ومسك السجلات.', 'External audit, zakat and tax advisory, and bookkeeping.'],
        ['زيارتنا', 'Visiting us', 'نستقبلكم من الأحد إلى الخميس، ونفضّل حجز موعد مسبق.', 'We welcome you Sunday to Thursday; please book ahead.'],
    ]),
    'financial-reporting-mistakes': body('أخطاء متكررة تؤخر التقارير المالية وتضعف ثقة البنوك بها.', 'Common mistakes that delay financial reports and weaken a bank’s confidence in them.', [
        ['تسويات مؤجلة', 'Late reconciliations', 'ترك التسويات إلى نهاية السنة يراكم الفروق ويصعّب تتبعها.', 'Leaving reconciliations to year end piles up differences that are hard to trace.'],
        ['إيرادات في غير فترتها', 'Revenue in the wrong period', 'سجّل الإيراد عند استحقاقه لا عند تحصيله.', 'Record revenue when it is earned, not when it is collected.'],
        ['إفصاحات ناقصة', 'Missing disclosures', 'الالتزامات المحتملة ومعاملات الأطراف ذات العلاقة أكثر ما يُغفل.', 'Contingent liabilities and related-party transactions are the ones most often left out.'],
    ]),
    'story-contractor-classification': { body: caseStory('شركة مقاولات احتاجت قوائم مالية مدققة لترقية تصنيفها.', 'A contractor needed audited statements to upgrade its classification.', 'أعدنا عرض إيرادات العقود طويلة الأجل وفق نسبة الإنجاز، ووثقنا المحتجزات والمستخلصات.', 'We restated long-term contract revenue by stage of completion and documented retentions and billings.', 'قُبلت القوائم وارتقى تصنيف الشركة.', 'The statements were accepted and the classification was upgraded.') },
    'story-factory-local-content': { body: caseStory('مصنع أراد المنافسة على عقود حكومية بنسبة محتوى محلي أعلى.', 'A factory wanted a higher local content score to compete for government contracts.', 'صنفنا المشتريات حسب المورد، وحددنا البنود ذات الأثر الأكبر.', 'We classified purchases by supplier and identified the lines with the largest effect.', 'بلغت النسبة مستوى يسمح بالمنافسة.', 'The score reached a competitive level.') },
    'story-retail-vat': { body: caseStory('سلسلة من 12 فرعًا واجهت فروقًا متكررة في إقرارات ضريبة القيمة المضافة.', 'A 12-branch chain kept finding differences in its VAT returns.', 'وحّدنا إعدادات نقاط البيع، وأنشأنا مطابقة شهرية لكل فرع.', 'We standardised the point-of-sale settings and set up a monthly match for every branch.', 'أصبحت الإقرارات تُقدم في موعدها دون تعديلات لاحقة.', 'Returns now go in on time without later corrections.') },
    'story-off-plan-reports': { body: caseStory('مشروع بيع على الخارطة في الرياض احتاج تقارير دورية وفق متطلبات وافي.', 'An off-plan project in Riyadh needed periodic reports under Wafi requirements.', 'راجعنا حساب الضمان وربطنا الصرف بنسب الإنجاز المعتمدة.', 'We reviewed the escrow account and tied payments to certified progress.', 'صدرت التقارير في مواعيدها طوال المشروع.', 'Reports were issued on schedule throughout the project.') },
};

function caseStory(challengeAr, challengeEn, workAr, workEn, resultAr, resultEn) {
    const html = (c, w, r, titles) => `<h2>${titles[0]}</h2><p>${c}</p>\n<h2>${titles[1]}</h2><p>${w}</p>\n<h2>${titles[2]}</h2><p>${r}</p>`;
    return t(html(challengeAr, workAr, resultAr, ['التحدي', 'ما قمنا به', 'النتيجة']), html(challengeEn, workEn, resultEn, ['The challenge', 'What we did', 'The result']));
}

const job = (summaryAr, summaryEn, responsibilities, requirements) => ({
    summary: t(summaryAr, summaryEn),
    body: t(`<h2>نبذة عن الدور</h2><p>${summaryAr}</p>`, `<h2>About the role</h2><p>${summaryEn}</p>`),
    responsibilities: responsibilities.map(([ar, en]) => t(ar, en)),
    requirements: requirements.map(([ar, en]) => t(ar, en)),
    benefits: [
        block('تأمين طبي', 'Medical insurance', 'من أول يوم عمل', 'From your first day'),
        block('دعم الشهادات', 'Certification support', 'رسوم الاختبارات وإجازة للدراسة', 'Exam fees and study leave'),
    ],
});

export const jobDrafts = {
    auditor: job('مراجع حسابات يشارك في ملفات المراجعة الخارجية بإشراف مراجع أول وشريك مرخّص.', 'An auditor working on external audit files under a senior auditor and a licensed partner.', [
        ['تنفيذ اختبارات الأرصدة والمعاملات', 'Test balances and transactions'], ['توثيق أوراق العمل', 'Document working papers'], ['متابعة المستندات مع العملاء', 'Follow up documents with clients'],
    ], [['بكالوريوس محاسبة', 'Bachelor’s degree in accounting'], ['خبرة من سنتين إلى 4 سنوات', '2 to 4 years of experience'], ['إجادة برامج الجداول', 'Confident with spreadsheets']]),
    'tax-zakat-specialist': job('أخصائي يعد الإقرارات الزكوية والضريبية ويتابع مراسلات العملاء مع الهيئة.', 'A specialist who prepares zakat and tax returns and follows up clients’ correspondence with the authority.', [
        ['إعداد إقرارات الزكاة وضريبة القيمة المضافة', 'Prepare zakat and VAT returns'], ['الرد على استفسارات الهيئة', 'Answer the authority’s queries'], ['تقديم المشورة للعملاء', 'Advise clients'],
    ], [['بكالوريوس محاسبة أو مالية', 'Bachelor’s degree in accounting or finance'], ['معرفة بأنظمة الزكاة والضريبة السعودية', 'Knowledge of Saudi zakat and tax rules']]),
    'financial-consultant': job('مستشار يقود أعمال الفحص النافي للجهالة ودراسات إعادة الهيكلة.', 'A consultant who leads due diligence and restructuring work.', [
        ['تحليل القوائم المالية والتدفقات النقدية', 'Analyse statements and cash flows'], ['إعداد النماذج المالية', 'Build financial models'], ['عرض النتائج على الإدارة', 'Present findings to management'],
    ], [['بكالوريوس مالية أو محاسبة', 'Bachelor’s degree in finance or accounting'], ['خبرة في التحليل المالي', 'Experience in financial analysis']]),
    'accounting-coop-trainee': job('فرصة تدريب تعاوني لطلاب المحاسبة على ملفات حقيقية بإشراف مباشر.', 'A co-op placement for accounting students on real files with direct supervision.', [
        ['المساعدة في إدخال القيود والتسويات', 'Help with entries and reconciliations'], ['ترتيب مستندات المراجعة', 'Organise audit documents'],
    ], [['طالب محاسبة في مرحلة التدريب التعاوني', 'An accounting student due for co-op training'], ['رغبة في التعلم', 'Eager to learn']]),
};

const service = ([heroAr, heroEn], [statementAr, statementEn], [audienceAr, audienceEn], [whyAr, whyEn], methodology, deliverables) => ({
    heroSubtitle: t(heroAr, heroEn),
    statement: t(statementAr, statementEn),
    audience: t(audienceAr, audienceEn),
    whyUs: t(whyAr, whyEn),
    methodology: methodology.map((m) => block(...m)),
    deliverables: deliverables.map(([ar, en]) => ({ title: t(ar, en) })),
});

export const serviceDrafts = {
    'local-content': service(
        ['شهادة موثوقة تفتح لك باب العقود الحكومية', 'A certificate you can rely on to open government contracts'],
        ['نقيس نسبة المحتوى المحلي لمنشأتك من قوائمها المدققة، ونوضح ما يرفعها قبل إصدار الشهادة.', 'We measure your local content score from audited statements and show what raises it before the certificate is issued.'],
        ['المنشآت المتقدمة للمنافسات الحكومية · الموردون الذين يطلب عملاؤهم شهادة محتوى محلي.', 'Businesses bidding for government work · Suppliers whose customers ask for a local content certificate.'],
        ['نجمع بين خبرة المراجعة ومعرفة آلية القياس، فتُبنى الشهادة على بيانات يمكن الدفاع عنها.', 'We combine audit experience with knowledge of the scoring method, so the certificate rests on figures you can defend.'],
        [['جمع البيانات', 'Data collection', 'نحدد المستندات المطلوبة ونصنف المشتريات.', 'We list the documents needed and classify purchases.'], ['القياس', 'Measurement', 'نحتسب النسبة ونراجعها مع فريقك.', 'We calculate the score and go through it with your team.'], ['الشهادة', 'Certificate', 'يراجعها شريك مرخّص ويوقّعها.', 'A licensed partner reviews and signs it.']],
        [['شهادة المحتوى المحلي', 'Local content certificate'], ['تقرير بفرص رفع النسبة', 'Report on ways to raise the score']],
    ),
    'tax-zakat-advisory': service(
        ['التزام في الموعد دون مفاجآت', 'On-time compliance without surprises'],
        ['نتابع مواعيدك ونعد إقراراتك ونمثلك أمام هيئة الزكاة والضريبة والجمارك.', 'We track your dates, prepare your returns and represent you before ZATCA.'],
        ['المنشآت المسجلة في الزكاة أو ضريبة القيمة المضافة · المنشآت التي لديها ملاحظات أو اعتراضات قائمة.', 'Businesses registered for zakat or VAT · Businesses with open assessments or objections.'],
        ['شريك مخصص يعرف ملفك، ومتابعة للمواعيد قبل حلولها.', 'A dedicated partner who knows your file, with dates followed before they arrive.'],
        [['مراجعة الوضع', 'Health check', 'نفحص إقراراتك السابقة ونحدد المخاطر.', 'We examine past returns and identify risks.'], ['الإعداد والتقديم', 'Prepare and file', 'نعد الإقرارات ونقدمها بعد اعتمادك.', 'We prepare returns and file them once you approve.'], ['المتابعة', 'Follow-up', 'نرد على استفسارات الهيئة.', 'We answer the authority’s queries.']],
        [['الإقرارات الزكوية والضريبية', 'Zakat and tax returns'], ['تقويم بالمواعيد', 'A filing calendar'], ['مذكرة بالمخاطر ومعالجتها', 'A note of risks and remedies']],
    ),
    'accounting-bookkeeping': service(
        ['سجلات يثق بها بنكك ومراجعك', 'Books your bank and auditor trust'],
        ['نمسك دفاترك ونقفل شهرك في موعده، فتصل الأرقام إلى الإدارة وهي ما زالت مفيدة.', 'We keep your books and close each month on time, so figures reach management while they still help.'],
        ['المنشآت التي تحتاج إلى فريق محاسبي دون توظيف كامل · المنشآت المتأخرة في إقفال حساباتها.', 'Businesses that need an accounting team without full hires · Businesses behind on closing their accounts.'],
        ['أدوات تسوية ذكية ومراجعة بشرية لكل إقفال.', 'Smart reconciliation tools with a person reviewing every close.'],
        [['التأسيس', 'Set-up', 'ننظم دليل الحسابات وطريقة استلام المستندات.', 'We organise the chart of accounts and how documents arrive.'], ['التسجيل', 'Recording', 'نسجل القيود ونطابق البنوك.', 'We post entries and reconcile the banks.'], ['الإقفال', 'Close', 'نسلمك تقارير الشهر في موعد متفق عليه.', 'You receive the month’s reports on an agreed date.']],
        [['قوائم مالية شهرية', 'Monthly financial statements'], ['تسويات بنكية', 'Bank reconciliations'], ['ملف جاهز للمراجعة السنوية', 'A file ready for the annual audit']],
    ),
    'financial-advisory': service(
        ['قرار مبني على أرقام فُحصت', 'Decisions built on figures that were checked'],
        ['نفحص الشركة قبل أن تشتريها أو تعيد هيكلتها، ونعرض ما قد يغيّر السعر أو القرار.', 'We examine a business before you buy or restructure it and show what could change the price or the decision.'],
        ['المستثمرون قبل الاستحواذ · الملاك الذين يخططون للتوسع أو إعادة الهيكلة.', 'Investors before an acquisition · Owners planning to expand or restructure.'],
        ['منهجية صارمة وتقرير مباشر يسمي المخاطر بوضوح.', 'A strict method and a direct report that names the risks plainly.'],
        [['تحديد النطاق', 'Scoping', 'نتفق على الأسئلة التي يجب أن يجيب عنها التقرير.', 'We agree the questions the report must answer.'], ['الفحص', 'Examination', 'نحلل جودة الأرباح ورأس المال العامل والالتزامات.', 'We analyse quality of earnings, working capital and liabilities.'], ['التقرير', 'Report', 'نعرض النتائج وأثرها على القرار.', 'We present the findings and their effect on the decision.']],
        [['تقرير الفحص النافي للجهالة', 'Due diligence report'], ['نموذج مالي', 'Financial model'], ['قائمة بالمخاطر والتوصيات', 'Risks and recommendations']],
    ),
};
