// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { DirectionProvider } from '@/context/direction-provider'
import { rememberLanguage, type AdminLanguage } from '@/i18n/current'
import { LeadsOverview } from '../components/leads-overview'

vi.mock('../hooks/use-lead-stats', () => ({
  useLeadStats: () => ({ data: undefined, isLoading: false }),
}))

async function render(language: AdminLanguage) {
  // direction and tr() follow the language cookie
  rememberLanguage(language)
  const { createRoot } = await import('react-dom/client')
  const { act } = await import('react')
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  document.body.innerHTML = ''
  const container = document.createElement('div')
  document.body.appendChild(container)
  await act(async () => {
    createRoot(container).render(
      <DirectionProvider>
        <LeadsOverview />
      </DirectionProvider>
    )
  })
  const items = () => Array.from(container.querySelectorAll<HTMLButtonElement>('[role="radio"]'))
  const checked = () => items().map((item) => item.getAttribute('aria-checked'))
  const click = async (index: number) => act(async () => items()[index].click())
  return { container, checked, click }
}

describe('leads period toggle', () => {
  it('keeps a period selected when the active one is clicked again', async () => {
    const view = await render('en')
    expect(view.checked()).toEqual(['false', 'true', 'false', 'false'])
    await view.click(1)
    expect(view.checked()).toEqual(['false', 'true', 'false', 'false'])
    await view.click(0)
    expect(view.checked()).toEqual(['true', 'false', 'false', 'false'])
  })

  it('lays the group out right-to-left in Arabic', async () => {
    const view = await render('ar')
    expect(view.container.querySelector('[data-slot="toggle-group"]')?.getAttribute('dir')).toBe('rtl')
  })
})
