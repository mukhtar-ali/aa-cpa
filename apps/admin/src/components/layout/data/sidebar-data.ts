import { tr } from '@/i18n/tr'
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
            title: tr('General'),
            items: [
                {
                    title: tr('Dashboard'),
                    url: '/',
                    icon: LayoutDashboard,
                },
                {
                    title: tr('Monitoring'),
                    icon: Activity,
                    permission: PermissionEnum.MonitoringView,
                    items: [
                        {
                            title: tr('Performance'),
                            url: '/monitoring',
                            icon: BarChart3,
                        },
                        {
                            title: tr('Analytics'),
                            url: '/monitoring/analytics',
                            icon: Activity,
                        },
                        {
                            title: tr('Errors'),
                            url: '/monitoring/errors',
                            icon: AlertTriangle,
                        },
                    ],
                },
                {
                    id: 'leads',
                    title: tr('Inquiries'),
                    url: '/leads',
                    icon: Mail,
                    permission: PermissionEnum.AdminPortalLeadsView,
                },
                {
                    title: tr('Media library'),
                    titleKey: 'nav.media',
                    url: '/media',
                    icon: Images,
                    permission: PermissionEnum.AdminPortalMediaView,
                },
                {
                    title: tr('Users'),
                    url: '/users',
                    icon: Users,
                    permission: PermissionEnum.AdminPortalUsersView,
                },
                {
                    title: tr('Roles'),
                    titleKey: 'nav.roles',
                    url: '/roles',
                    icon: KeyRound,
                    permission: PermissionEnum.AdminPortalRolesView,
                },
                {
                    title: tr('Audit log'),
                    titleKey: 'nav.auditLog',
                    url: '/audit',
                    icon: History,
                    permission: PermissionEnum.AdminPortalAuditView,
                },
            ],
        },
        {
            title: tr('CPA content'),
            items: [
                {
                    title: tr('Services'),
                    url: '/services',
                    icon: ShieldCheck,
                    permission: PermissionEnum.AdminPortalServicesView,
                },
                {
                    title: tr('Sectors'),
                    url: '/sectors',
                    icon: Building2,
                    permission: PermissionEnum.AdminPortalSectorsView,
                },
                {
                    title: tr('Articles & insights'),
                    url: '/news',
                    icon: Newspaper,
                    permission: PermissionEnum.AdminPortalNewsView,
                },
                {
                    title: tr('Article categories'),
                    url: '/article-categories',
                    icon: FolderTree,
                    permission: PermissionEnum.AdminPortalNewsView,
                },
                {
                    title: tr('Authors'),
                    url: '/authors',
                    icon: UserCheck,
                    permission: PermissionEnum.AdminPortalNewsView,
                },
                {
                    title: tr('Careers'),
                    url: '/careers',
                    icon: Briefcase,
                    permission: PermissionEnum.AdminPortalCareersView,
                },
                {
                    title: tr('Job departments'),
                    url: '/job-departments',
                    icon: Landmark,
                    permission: PermissionEnum.AdminPortalCareersView,
                },
                {
                    title: tr('Site content & references'),
                    url: '/site-content',
                    icon: Layers,
                    permission: [PermissionEnum.AdminPortalSiteContentView, PermissionEnum.AdminPortalPagesView],
                },
                {
                    title: tr('Fee estimator'),
                    url: '/estimator',
                    icon: Calculator,
                    permission: [PermissionEnum.AdminPortalEstimatorView, PermissionEnum.AdminPortalEstimatorUpdate],
                },
                {
                    title: tr('Home page'),
                    url: '/home',
                    icon: HomeIcon,
                    permission: PAGE_EDITOR_PERMISSIONS,
                },
                {
                    title: tr('About page'),
                    url: '/about-page',
                    icon: FileText,
                    permission: PAGE_EDITOR_PERMISSIONS,
                },
                {
                    title: tr('Contact page'),
                    url: '/contact-page',
                    icon: Phone,
                    permission: PAGE_EDITOR_PERMISSIONS,
                },
                {
                    title: tr('Redirects'),
                    url: '/redirects',
                    icon: ArrowRightLeft,
                    permission: PermissionEnum.AdminPortalRedirectsView,
                },
            ],
        },
        {
            title: tr('Other'),
            items: [
                {
                    title: tr('User preferences'),
                    icon: UserCog,
                    items: [
                        {
                            title: tr('Profile'),
                            url: '/user',
                            icon: UserCog,
                        },
                        {
                            title: tr('Account'),
                            url: '/user/account',
                            icon: Wrench,
                        },
                        {
                            title: tr('Appearance'),
                            url: '/user/appearance',
                            icon: Palette,
                        },
                    ],
                },
                {
                    title: tr('System settings'),
                    icon: Settings,
                    permission: SETTINGS_PERMISSIONS,
                    items: [
                        {
                            title: tr('SEO settings'),
                            url: '/settings/seo',
                            permission: SETTINGS_PAGES['/settings/seo'],
                            icon: Search,
                        },
                        {
                            title: tr('Email settings'),
                            url: '/settings/email',
                            permission: SETTINGS_PAGES['/settings/email'],
                            icon: Send,
                        },
                        {
                            title: tr('Notifications & retention'),
                            url: '/settings/notifications',
                            permission: SETTINGS_PAGES['/settings/notifications'],
                            icon: Bell,
                        },
                        {
                            title: tr('Email delivery'),
                            url: '/settings/email-delivery',
                            permission: SETTINGS_PAGES['/settings/email-delivery'],
                            icon: MailWarning,
                        },
                        {
                            title: tr('Spam & bot protection'),
                            url: '/settings/spam',
                            permission: SETTINGS_PAGES['/settings/spam'],
                            icon: Shield,
                        },
                        {
                            title: tr('Maintenance & refresh'),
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
