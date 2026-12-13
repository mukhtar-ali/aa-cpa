// @vitest-environment jsdom
/// <reference types="node" />
import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import ts from 'typescript'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { removeCookie } from '@/lib/cookies'
import { adoptLanguage, getLanguage, LANGUAGE_COOKIE, rememberLanguage } from '../current'
import { AR } from '../phrases'
import { tr, trAny } from '../tr'

describe('the saved interface language (FR-040)', () => {
  beforeEach(() => removeCookie(LANGUAGE_COOKIE))
  afterAll(() => rememberLanguage('en'))

  it('is Arabic until the browser or the profile says otherwise', () => {
    expect(getLanguage()).toBe('ar')
    expect(tr('Save')).toBe('حفظ')
  })

  it('takes over the profile language once, and keeps it', () => {
    expect(adoptLanguage('en')).toBe(true)
    expect(getLanguage()).toBe('en')
    expect(tr('Save')).toBe('Save')
    expect(adoptLanguage('en')).toBe(false)
    expect(adoptLanguage(undefined)).toBe(false)
    expect(getLanguage()).toBe('en')
  })

  it('fills values into a sentence in both languages, leaving unknown braces alone', () => {
    rememberLanguage('en')
    expect(tr('Page {currentPage} of {totalPages}', { currentPage: 2, totalPages: 5 })).toBe('Page 2 of 5')
    rememberLanguage('ar')
    expect(tr('Page {currentPage} of {totalPages}', { currentPage: 2, totalPages: 5 })).toBe('صفحة 2 من 5')
    expect(tr('{name}')).toBe('{name}')
  })

  it('translates a known run-time message and passes an unknown one through', () => {
    rememberLanguage('ar')
    expect(trAny('Target is required')).toBe(AR['Target is required'])
    expect(trAny('Something the server made up')).toBe('Something the server made up')
  })
})

describe('shared validation messages', () => {
  it('all have Arabic', () => {
    const folder = resolve(__dirname, '../../../../../packages/shared/src/validations')
    const messages: string[] = []
    for (const name of readdirSync(folder, { recursive: true }) as string[]) {
      // Templates and defaults an editor writes over are content, not messages.
      if (!name.endsWith('.schema.ts') || name.includes('system.schema') || name.includes('seo.schema')) continue
      const source = ts.createSourceFile(name, readFileSync(resolve(folder, name), 'utf8'), ts.ScriptTarget.Latest, true)
      const visit = (node: ts.Node) => {
        if (ts.isStringLiteral(node) && /^[A-Z].*\s/.test(node.text)) messages.push(node.text)
        ts.forEachChild(node, visit)
      }
      visit(source)
    }
    expect(messages.length).toBeGreaterThan(50)
    expect(messages.filter((message) => !(message in AR))).toEqual([])
  })
})
