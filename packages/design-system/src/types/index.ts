/**
 * UI view models for `@repo/design-system`
 * Derived from specs/001-design-system/data-model.md
 */

import type * as React from 'react';

export type Href = string;
export type Locale = 'ar' | 'en';
export type Direction = 'rtl' | 'ltr';
/** The language of content that differs from the page's: Arabic shown on an English page because no translation exists. */
export type TextLang = 'ar';

/** Content that may be shown in Arabic on an English page. */
export interface Translatable {
  textLang?: TextLang;
}
export type IsoDate = string; // e.g. '2026-10-12'

export interface ImageRef {
  src: string;
  alt: string;
  width: number;
  height: number;
  decorative?: boolean;
  blurDataURL?: string;
}

export interface LinkRef {
  label: string;
  href: Href;
  external?: boolean;
}

export interface ActionRef extends LinkRef {
  variant?: 'primary' | 'secondary' | 'paper' | 'link';
}

export interface NavItem {
  label: string;
  href: Href;
  active?: boolean;
  children?: NavItem[];
}

export type SocialNetwork = 'linkedin' | 'x' | 'instagram' | 'whatsapp';

export interface SocialLink {
  network: SocialNetwork;
  href: Href;
  label: string;
}

export interface FooterColumn {
  title: string;
  links: LinkRef[];
}

export interface ContactChannel {
  type: 'phone' | 'email' | 'whatsapp' | 'hours';
  label: string;
  value: string;
  href?: Href;
}

export interface Office {
  city: string;
  address: string;
  mapHref?: Href;
  mapLabel?: string;
  image?: ImageRef;
  isHeadquarters?: boolean;
  coordinates?: { x: number; y: number };
  latitude?: number;
  longitude?: number;
}

export interface Stat {
  value: number | string;
  prefix?: string;
  suffix?: string;
  label: string;
}

export interface ServiceSummary extends Translatable {
  id: string;
  title: string;
  summary: string;
  image?: ImageRef;
  href?: Href;
  ctaLabel?: string;
  /** The service page, when `href` does something else (opens a quote form): the photo links to it. */
  detailsHref?: Href;
  highlight?: { label: string; value: string; note?: string };
}

export interface Pillar {
  icon: string;
  title: string;
  body: string;
}

export interface ProcessStep {
  index: number;
  title: string;
  body: string;
}

export interface MethodologyRow {
  title: string;
  body: string;
}

export interface SectorSummary extends Translatable {
  id: string;
  /** Optional anchor id (typically the sector slug) so `/sectors#<slug>` links scroll to this row. */
  slug?: string;
  title: string;
  summary: string;
  href?: Href;
}

export interface CaseStory extends Translatable {
  title: string;
  sector: string;
  service?: string;
  image?: ImageRef;
  href: Href;
  ctaLabel: string;
}

export interface Author {
  name: string;
  role?: string;
  avatar?: ImageRef;
  bio?: string;
}

export interface ArticleSummary extends Translatable {
  id: string;
  title: string;
  category: string;
  date: IsoDate;
  readingMinutes?: number;
  image?: ImageRef;
  href: Href;
  excerpt?: string;
  author?: Author;
}

export interface TocItem {
  id: string;
  label: string;
  index?: number;
}

export interface JobSummary extends Translatable {
  id: string;
  title: string;
  department: string;
  city: string;
  contract: string;
  experience?: string;
  /** How long a traineeship or contract lasts. */
  duration?: string;
  postedAt?: IsoDate;
  closesAt?: IsoDate;
  href: Href;
}

export interface Perk {
  icon?: string;
  title: string;
  body: string;
}

export interface Testimonial {
  quote: string;
  rating?: 1 | 2 | 3 | 4 | 5;
  name: string;
  role: string;
  company?: string;
  avatar?: ImageRef;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface LogoItem {
  name: string;
  image?: ImageRef;
  href?: Href;
  placeholder?: boolean;
}

/**
 * HTML that has been sanitised on the server (the API stores sanitised HTML). The brand makes a caller say so explicitly: a plain string
 * does not type-check, so unsanitised content cannot reach `dangerouslySetInnerHTML` by accident. Create one with `markSanitizedHtml`.
 */
export type SanitizedHtml = string & { readonly __sanitizedHtml: unique symbol };

export interface LegalSection {
  /** Anchor id of the section. Prefixed inside the page so content ids cannot clash with other ids such as "main". */
  id: string;
  title: string;
  html: SanitizedHtml;
}

export interface LegalDocument {
  updatedAt: IsoDate;
  summary: string[];
  sections: LegalSection[];
  downloadHref?: Href;
}

export interface EstimatorQuestion {
  id: string;
  prompt: string;
  hint?: string;
  kind: 'currency' | 'number' | 'choice';
  options?: { value: string; label: string }[];
  min?: number;
  max?: number;
  placeholder?: string;
}

export interface EstimatorLabels {
  progress: string; // e.g. "السؤال {n} من {total}"
  next: string;
  back: string;
  start: string;
  result: string;
  disclaimer: string;
  restart: string;
  /** Shown (and announced) when the answer is empty or out of range. */
  invalid: string;
  /** Shown (and announced) when the estimate or the quote request fails. */
  error: string;
}

/** Optional failure returned by a form's `onSubmit` so server field errors or rate-limit notices can be shown inline. */
export interface FormSubmitOutcome {
  fieldErrors?: Record<string, string>;
  message?: string;
}

export interface EstimatorQuoteServerState {
  status?: 'idle' | 'sent' | 'failed';
  values?: Partial<{ name: string; mobile: string; email: string; consent: boolean }>;
  errors?: Partial<Record<'name' | 'mobile' | 'email' | 'consent', string>>;
  failureMessage?: string | null;
  answers?: Record<string, string | number>;
  range?: { min: number; max: number };
  startedAt?: number;
}

export interface EstimatorQuoteConfig {
  label: string;
  fields: {
    name: string;
    mobile: string;
    email: string;
    consent: React.ReactNode;
  };
  submitLabel: string;
  successMessage: string;
  /** Human-verification widget; its token arrives with the submitted data. */
  challenge?: ChallengeSlot;
  /** Asks the visitor to finish the widget. */
  verifyMessage?: string;
  /** Shown when a field exceeds its max length (default: `labels.invalid`). */
  tooLongMessage?: string;
  /** Native form action (e.g. from React `useActionState`) for progressive enhancement without JavaScript. */
  action?: (formData: FormData) => void;
  /** Landing path submitted as a hidden input for no-JS submissions. */
  landingPath?: string;
  /** Extra hidden inputs submitted with the native form action (e.g. locale). */
  hiddenFields?: Record<string, string>;
  /** Server-rendered state returned by `action`. */
  serverState?: EstimatorQuoteServerState;
  onSubmit(
    data: { name: string; mobile: string; email: string; consent: boolean; website?: string; turnstileToken?: string },
    answers: Record<string, string | number>,
    range: { min: number; max: number },
  ): Promise<void | FormSubmitOutcome>;
}

export interface EstimatorConfig {
  questions: EstimatorQuestion[];
  labels: EstimatorLabels;
  currency: 'SAR';
  estimate: (answers: Record<string, string | number>) => Promise<{ min: number; max: number }>;
  quote?: EstimatorQuoteConfig;
  /** Give up on `estimate` and the quote submit after this many milliseconds (default 30 000) and show the failure message. */
  timeoutMs?: number;
}

/**
 * A human-verification widget a form shows above its submit button. It reports its token (empty when it expires); `attempt`
 * changes after a failed send, because a token works only once.
 */
export type ChallengeSlot = (props: { onToken: (token: string) => void; attempt: number }) => React.ReactNode;

export interface FormFieldModel {
  name: string;
  label: string;
  required?: boolean;
  help?: string;
  error?: string;
  disabled?: boolean;
}

export interface FileUploadModel extends FormFieldModel {
  accept: string[];
  maxBytes: number;
  value?: File | { name: string; size: number };
}

export interface SiteChrome {
  logo: { href: Href; label: string };
  utility: {
    license: string;
    network: string;
    city: string;
    phone: ContactChannel;
  };
  nav: NavItem[];
  cta: ActionRef;
  localeSwitch: { current: Locale; label: string; href: Href };
  footer: {
    description: string;
    socials: SocialLink[];
    columns: FooterColumn[];
    contacts: ContactChannel[];
    legal: {
      copyright: string;
      registry: string[];
      links: LinkRef[];
    };
    backToTopLabel: string;
    wordmark: string;
  };
}
