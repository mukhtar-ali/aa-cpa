// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { AUDIT_ACTIONS, AUDIT_TARGET_TYPES } from '@repo/shared'
import { DirectionProvider } from '@/context/direction-provider'
import { ar } from '../ar'
import { en } from '../en'
import { LanguageProvider, useLanguage } from '../language-context'
import { translate } from '../translate'
import { useT } from '../use-t'

describe('translate', () => {
  it('returns the English and Arabic text for a key', () => {
    expect(translate('en', 'audit.title')).toBe('Audit log')
    expect(translate('ar', 'audit.title')).toBe('سجل التدقيق')
  })

  it('fills {placeholders}, with Arabic digits in Arabic', () => {
    expect(translate('en', 'audit.summary.fields', { count: 3 })).toBe('3 fields changed')
    expect(translate('ar', 'audit.summary.fields', { count: 3 })).toBe('تغيّرت ٣ حقول')
  })

  it('picks the plural form in both languages', () => {
    expect(translate('en', 'audit.summary.fields', { count: 1 })).toBe('1 field changed')
    expect(translate('ar', 'audit.summary.fields', { count: 1 })).toBe('تغيّر حقل واحد')
    expect(translate('ar', 'audit.summary.fields', { count: 2 })).toBe('تغيّر حقلان')
    expect(translate('ar', 'audit.summary.fields', { count: 11 })).toBe('تغيّر ١١ حقلاً')
    expect(translate('ar', 'audit.summary.fields', { count: 100 })).toBe('تغيّر ١٠٠ حقل')
  })

  it('falls back to the key when nothing matches, never to an empty string', () => {
    expect(translate('ar', 'audit.nothing.here')).toBe('audit.nothing.here')
  })

  it('names every audit action and item type in both languages', () => {
    for (const action of AUDIT_ACTIONS) {
      expect(en.audit.actions[action], action).toBeTruthy()
      expect(ar.audit.actions[action], action).toBeTruthy()
    }
    for (const type of AUDIT_TARGET_TYPES) {
      expect(en.audit.targetTypes[type], type).toBeTruthy()
      expect(ar.audit.targetTypes[type], type).toBeTruthy()
    }
  })
})

describe('useT and the language', () => {
  function Probe() {
    const t = useT()
    return <span data-lang={useLanguage()}>{t('nav.auditLog')}</span>
  }

  it('follows the remembered language, and the direction follows it', () => {
    document.cookie = 'admin_lang=ar; path=/'
    expect(renderToStaticMarkup(<DirectionProvider><Probe /></DirectionProvider>)).toContain('data-lang="ar"')
    document.cookie = 'admin_lang=en; path=/'
    expect(renderToStaticMarkup(<DirectionProvider><Probe /></DirectionProvider>)).toContain('Audit log')
  })

  it('uses an explicit language over the remembered one', () => {
    document.cookie = 'admin_lang=en; path=/'
    const html = renderToStaticMarkup(
      <DirectionProvider>
        <LanguageProvider language='ar'><Probe /></LanguageProvider>
      </DirectionProvider>,
    )
    expect(html).toContain('سجل التدقيق')
  })

  it('works outside the direction provider', () => {
    expect(renderToStaticMarkup(<Probe />)).toContain('Audit log')
  })
})

describe('dotted keys', () => {
  it('finds entries whose own key contains a dot', () => {
    expect(translate('en', 'audit.actions.estimator.update')).toBe('Estimator pricing changed')
    expect(translate('ar', 'audit.actions.auth.sign_in.failure')).toBe('محاولة دخول فاشلة')
  })
})
