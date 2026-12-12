// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { PermissionEnum } from '@repo/shared'
import { requirePermission } from '@/lib/require-permission'
import { PAGE_EDITOR_PERMISSIONS } from '@/lib/page-permissions'
import { useAuthStore } from '@/stores/auth-store'
import { sidebarData } from '../data/sidebar-data'
import { filterNavGroupsByPermissions } from '../filter-nav-by-permissions'

const PAGES = ['/home', '/about-page', '/contact-page']

/** The page links left in the sidebar for someone holding `permissions`. */
function pagesInSidebar(permissions: PermissionEnum[]) {
  const urls = filterNavGroupsByPermissions(sidebarData.navGroups, permissions).flatMap((group) =>
    group.items.flatMap((item) => ('items' in item && item.items ? item.items.map((sub) => sub.url) : [item.url]))
  )
  return PAGES.filter((page) => urls.includes(page))
}

function guardAllows(permissions: PermissionEnum[]) {
  useAuthStore.getState().auth.setUser({ id: 'me', email: 'me@firm.sa', fullName: 'Me', permissions } as never)
  try {
    requirePermission(...PAGE_EDITOR_PERMISSIONS)()
    return true
  } catch {
    return false
  }
}

describe('access to the Home, About and Contact editors', () => {
  it.each(PAGE_EDITOR_PERMISSIONS)('shows and opens them with %s alone', (permission) => {
    expect(pagesInSidebar([permission])).toEqual(PAGES)
    expect(guardAllows([permission])).toBe(true)
  })

  it('hides and refuses them to everyone else', () => {
    for (const permissions of [[], [PermissionEnum.AdminPortalServicesUpdate]]) {
      expect(pagesInSidebar(permissions)).toEqual([])
      expect(guardAllows(permissions)).toBe(false)
    }
  })
})

describe('a role with one area', () => {
  const urlsFor = (permissions: PermissionEnum[]) =>
    filterNavGroupsByPermissions(sidebarData.navGroups, permissions).flatMap((group) =>
      group.items.flatMap((item) => ('items' in item && item.items ? item.items.map((sub) => sub.url) : [item.url]))
    )

  it('adds that screen to the menu and no other', () => {
    const nothing = urlsFor([])
    expect(urlsFor([PermissionEnum.AdminPortalRedirectsView]).filter((url) => !nothing.includes(url))).toEqual(['/redirects'])
    expect(urlsFor([PermissionEnum.AdminPortalRolesView]).filter((url) => !nothing.includes(url))).toEqual(['/roles'])
  })
})
