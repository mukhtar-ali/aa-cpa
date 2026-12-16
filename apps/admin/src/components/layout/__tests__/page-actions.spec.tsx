// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { PageShell } from '../page-shell'
import { PageActions } from '../page-actions'

vi.mock('@/components/layout/header', () => ({ Header: () => null }))
vi.mock('@/components/search', () => ({ Search: () => null }))
vi.mock('@/components/theme-switch', () => ({ ThemeSwitch: () => null }))
vi.mock('@/components/config-drawer', () => ({ ConfigDrawer: () => null }))
vi.mock('@/components/profile-dropdown', () => ({ ProfileDropdown: () => null }))

async function render() {
  const { createRoot } = await import('react-dom/client')
  const { act } = await import('react')
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  document.body.innerHTML = ''
  const container = document.createElement('div')
  document.body.appendChild(container)
  const tab = (value: string) => (
    <TabsContent keepMounted value={value}>
      <PageActions>
        <button type='button'>Add {value}</button>
      </PageActions>
    </TabsContent>
  )
  await act(async () => {
    createRoot(container).render(
      <PageShell title='Content'>
        <Tabs defaultValue='offices'>
          <TabsList>
            <TabsTrigger value='offices'>Offices</TabsTrigger>
            <TabsTrigger value='faqs'>FAQs</TabsTrigger>
          </TabsList>
          {tab('offices')}
          {tab('faqs')}
        </Tabs>
      </PageShell>
    )
  })
  // the title row is the block that holds the h1
  const titleRow = () => document.querySelector('h1')!.parentElement!.parentElement!
  const offered = () => Array.from(titleRow().querySelectorAll('button')).map((button) => button.textContent)
  const open = async (name: string) =>
    act(async () => {
      const trigger = Array.from(document.querySelectorAll('[role="tab"]')).find((item) => item.textContent === name)!
      trigger.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }))
    })
  return { offered, open }
}

describe('list buttons in the title row', () => {
  it('offers only the buttons of the tab on screen', async () => {
    const view = await render()
    expect(view.offered()).toEqual(['Add offices'])
    await view.open('FAQs')
    expect(view.offered()).toEqual(['Add faqs'])
  })
})
