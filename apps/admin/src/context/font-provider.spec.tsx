import { afterEach, describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { fonts } from '@/config/fonts'
import { FontProvider, useFont } from './font-provider'

function FontProbe() {
  const { font } = useFont()
  return <span data-testid='active-font'>{font}</span>
}

const originalDocument = globalThis.document

function mockCookie(cookie: string) {
  globalThis.document = { cookie } as unknown as Document
}

afterEach(() => {
  if (originalDocument === undefined) {
    // @ts-expect-error restore node global
    delete globalThis.document
  } else {
    globalThis.document = originalDocument
  }
})

describe('FontProvider', () => {
  it('exposes only the self-hosted almarai and system fonts', () => {
    expect(fonts).toEqual(['almarai', 'system'])
  })

  it('falls back to almarai when a saved cookie holds a removed font like inter or manrope', () => {
    mockCookie('font=inter')
    const interHtml = renderToStaticMarkup(
      <FontProvider>
        <FontProbe />
      </FontProvider>
    )
    expect(interHtml).toContain('>almarai<')

    mockCookie('font=manrope')
    const manropeHtml = renderToStaticMarkup(
      <FontProvider>
        <FontProbe />
      </FontProvider>
    )
    expect(manropeHtml).toContain('>almarai<')
  })

  it('keeps system when system is saved', () => {
    mockCookie('font=system')
    const html = renderToStaticMarkup(
      <FontProvider>
        <FontProbe />
      </FontProvider>
    )
    expect(html).toContain('>system<')
  })
})
