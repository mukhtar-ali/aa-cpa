import {
    LayoutDashboard,
    Palette,
    Settings,
    Wrench,
    UserCog,
    Users,
    Mail,
    Search,
    Landmark,
    Activity,
    BarChart3,
    AlertTriangle,
    Send,
    Newspaper,
    Briefcase,
    FileText,
    Phone,
    Home as HomeIcon,
    ShieldCheck,
    Building2,
    Calculator,
    FolderTree,
    UserCheck,
    Layers,
    Bell,
    Shield,
    ArrowRightLeft,
    MailWarning,
    History,
    KeyRound,
    Images,
} from 'lucide-react'
import { PermissionEnum } from '@repo/shared'
import { PAGE_EDITOR_PERMISSIONS, SETTINGS_PAGES, SETTINGS_PERMISSIONS } from '@/lib/page-permissions'
import { type SidebarData } from '../types'

export const sidebarData: SidebarData = {
    navGroups: [
        {
            title: 'General',
            items: [
                {
                    title: 'Dashboard',
                    url: '/',
                    icon: LayoutDashboard,
                },
                {
                    title: 'Monitoring',
                    icon: Activity,
                    permission: PermissionEnum.MonitoringView,
                    items: [
                        {
                            title: 'Performance',
                            url: '/monitoring',
                            icon: BarChart3,
                        },
                        {
                            title: 'Analytics',
                            url: '/monitoring/analytics',
                            icon: Activity,
                        },
                        {
                            title: 'Errors',
                            url: '/monitoring/errors',
                            icon: AlertTriangle,
                        },
                    ],
                },
                {
                    id: 'leads',
                    title: 'Inquiries',
                    url: '/leads',
                    icon: Mail,
                    permission: PermissionEnum.AdminPortalLeadsView,
                },
                {
                    title: 'Media library',
                    titleKey: 'nav.media',
                    url: '/media',
                    icon: Images,
                    permission: PermissionEnum.AdminPortalMediaView,
                },
                {
                    title: 'Users',
                    url: '/users',
                    icon: Users,
                    permission: PermissionEnum.AdminPortalUsersView,
                },
                {
                    title: 'Roles',
                    titleKey: 'nav.roles',
                    url: '/roles',
                    icon: KeyRound,
                    permission: PermissionEnum.AdminPortalRolesView,
                },
                {
                    title: 'Audit log',
                    titleKey: 'nav.auditLog',
                    url: '/audit',
                    icon: History,
                    permission: PermissionEnum.AdminPortalAuditView,
                },
            ],
        },
        {
            title: 'CPA content',
            items: [
                {
                    title: 'Services',
                    url: '/services',
                    icon: ShieldCheck,
                    permission: PermissionEnum.AdminPortalServicesView,
                },
                {
                    title: 'Sectors',
                    url: '/sectors',
                    icon: Building2,
                    permission: PermissionEnum.AdminPortalSectorsView,
                },
                {
                    title: 'Articles & insights',
                    url: '/news',
                    icon: Newspaper,
                    permission: PermissionEnum.AdminPortalNewsView,
                },
                {
                    title: 'Article categories',
                    url: '/article-categories',
                    icon: FolderTree,
                    permission: PermissionEnum.AdminPortalNewsView,
                },
                {
                    title: 'Authors',
                    url: '/authors',
                    icon: UserCheck,
                    permission: PermissionEnum.AdminPortalNewsView,
                },
                {
                    title: 'Careers',
                    url: '/careers',
                    icon: Briefcase,
                    permission: PermissionEnum.AdminPortalCareersView,
                },
                {
                    title: 'Job departments',
                    url: '/job-departments',
                    icon: Landmark,
                    permission: PermissionEnum.AdminPortalCareersView,
                },
                {
                    title: 'Site content & references',
                    url: '/site-content',
                    icon: Layers,
                    permission: [PermissionEnum.AdminPortalSiteContentView, PermissionEnum.AdminPortalPagesView],
                },
                {
                    title: 'Fee estimator',
                    url: '/estimator',
                    icon: Calculator,
                    permission: [PermissionEnum.AdminPortalEstimatorView, PermissionEnum.AdminPortalEstimatorUpdate],
                },
                {
                    title: 'Home page',
                    url: '/home',
                    icon: HomeIcon,
                    permission: PAGE_EDITOR_PERMISSIONS,
                },
                {
                    title: 'About page',
                    url: '/about-page',
                    icon: FileText,
                    permission: PAGE_EDITOR_PERMISSIONS,
                },
                {
                    title: 'Contact page',
                    url: '/contact-page',
                    icon: Phone,
                    permission: PAGE_EDITOR_PERMISSIONS,
                },
                {
                    title: 'Redirects',
                    url: '/redirects',
                    icon: ArrowRightLeft,
                    permission: PermissionEnum.AdminPortalRedirectsView,
                },
            ],
        },
        {
            title: 'Other',
            items: [
                {
                    title: 'User preferences',
                    icon: UserCog,
                    items: [
                        {
                            title: 'Profile',
                            url: '/user',
                            icon: UserCog,
                        },
                        {
                            title: 'Account',
                            url: '/user/account',
                            icon: Wrench,
                        },
                        {
                            title: 'Appearance',
                            url: '/user/appearance',
                            icon: Palette,
                        },
                    ],
                },
                {
                    title: 'System settings',
                    icon: Settings,
                    permission: SETTINGS_PERMISSIONS,
                    items: [
                        {
                            title: 'SEO settings',
                            url: '/settings/seo',
                            permission: SETTINGS_PAGES['/settings/seo'],
                            icon: Search,
                        },
                        {
                            title: 'Email settings',
                            url: '/settings/email',
                            permission: SETTINGS_PAGES['/settings/email'],
                            icon: Send,
                        },
                        {
                            title: 'Notifications & retention',
                            url: '/settings/notifications',
                            permission: SETTINGS_PAGES['/settings/notifications'],
                            icon: Bell,
                        },
                        {
                            title: 'Email delivery',
                            url: '/settings/email-delivery',
                            permission: SETTINGS_PAGES['/settings/email-delivery'],
                            icon: MailWarning,
                        },
                        {
                            title: 'Spam & bot protection',
                            url: '/settings/spam',
                            permission: SETTINGS_PAGES['/settings/spam'],
                            icon: Shield,
                        },
                        {
                            title: 'Maintenance & refresh',
                            titleKey: 'nav.system',
                            url: '/settings/system',
                            permission: SETTINGS_PAGES['/settings/system'],
                            icon: Wrench,
                        },
                    ],
                },
            ],
        },
    ],
}
