import { type LinkProps } from '@tanstack/react-router'
import { type PermissionEnum } from '@repo/shared'
import { type TranslationKey } from '@/i18n/translate'

type BaseNavItem = {
    id?: string
    title: string
    /** Dictionary key for the label (feature 005); `title` stays as the English fallback and the search entry. */
    titleKey?: TranslationKey
    badge?: string
    icon?: React.ElementType
    /** If set, the item is hidden unless the current user has this permission (any one of them, for a list). */
    permission?: PermissionEnum | PermissionEnum[]
}

type NavLink = BaseNavItem & {
    url: LinkProps['to'] | (string & {})
    items?: never
}

type NavCollapsible = BaseNavItem & {
    items: (BaseNavItem & { url: LinkProps['to'] | (string & {}) })[]
    url?: never
}

type NavItem = NavCollapsible | NavLink

type NavGroup = {
    title: string
    items: NavItem[]
}

type SidebarData = {
    navGroups: NavGroup[]
}

export type { SidebarData, NavGroup, NavItem, NavCollapsible, NavLink }
