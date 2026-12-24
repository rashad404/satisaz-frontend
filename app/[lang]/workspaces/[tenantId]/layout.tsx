"use client";

import { useState, useEffect } from 'react';
import { useParams, usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ChatProvider, useChat } from '@/contexts/ChatContext';
import { AgentStatusSelector } from '@/components/chat';
import { LanguageSwitcher } from '@/components/ui/language-switcher';
import {
  MessageSquare,
  Inbox,
  Users,
  Bot,
  BookOpen,
  Settings,
  Code,
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  TrendingUp,
  Megaphone,
  ClipboardList,
  Menu,
  X,
  Loader2,
  Bell,
  Eye,
  User,
  UserCheck,
  Sparkles,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface WorkspaceLayoutProps {
  children: React.ReactNode;
}

export default function WorkspaceLayout({ children }: WorkspaceLayoutProps) {
  const t = useTranslations();
  const params = useParams();
  const pathname = usePathname();
  const router = useRouter();

  const tenantId = Number(params.tenantId);
  const lang = params.lang as string;

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [userRole, setUserRole] = useState<'admin' | 'agent' | null>(null);
  const [isOwner, setIsOwner] = useState(false);

  // Check authentication on mount
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      // Redirect to home page with login prompt
      router.push(`/${lang}?login=1`);
    } else {
      setIsAuthenticated(true);
    }
    setIsCheckingAuth(false);
  }, [lang, router]);

  // Close mobile menu when navigating (must be before early returns)
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  // Fetch role from tenant API
  useEffect(() => {
    const fetchRole = async () => {
      const token = localStorage.getItem('token');
      if (!token) return;

      try {
        const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/tenants/${tenantId}`, {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Accept': 'application/json',
          },
        });
        if (response.ok) {
          const data = await response.json();
          setUserRole(data.data.role);
          setIsOwner(data.data.is_owner);
        }
      } catch (err) {
        console.error('Failed to fetch tenant role:', err);
      }
    };

    fetchRole();
  }, [tenantId]);

  const isAdminOrOwner = userRole === 'admin' || isOwner;

  // Show loading while checking auth
  if (isCheckingAuth) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50 dark:bg-gray-950">
        <Loader2 className="h-8 w-8 animate-spin text-purple-600" />
      </div>
    );
  }

  // Don't render anything if not authenticated (will redirect)
  if (!isAuthenticated) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50 dark:bg-gray-950">
        <Loader2 className="h-8 w-8 animate-spin text-purple-600" />
      </div>
    );
  }

  const saytWorkspace = String(tenantId) === (process.env.NEXT_PUBLIC_SAYT_SALES_TENANT_ID || (process.env.NODE_ENV === 'development' ? '5' : ''));
  const basePath = `/${lang}/workspaces/${tenantId}`;

  const navItems = [
    {
      label: t('ws.nav.dashboard'),
      icon: LayoutDashboard,
      href: basePath,
      exact: true,
    },
    {
      label: saytWorkspace ? (lang === 'az' ? 'E-poçt' : lang === 'ru' ? 'Почта' : 'Email inbox') : t('ws.nav.inbox'),
      icon: Inbox,
      href: `${basePath}/inbox`,
      exact: true,
      badge: undefined, // Could show unread count
    },
    {
      label: lang === 'az' ? 'Cavab gözləyənlər' : lang === 'ru' ? 'Ждут ответа' : 'Awaiting reply',
      icon: ClipboardList,
      href: `${basePath}/inbox/review`,
      adminOnly: true,
    },
    {
      label: lang === 'az' ? 'Satış' : lang === 'ru' ? 'Продажи' : 'Sales',
      icon: TrendingUp,
      href: `${basePath}/sales`,
    },
    {
      label: lang === 'az' ? 'Kampaniyalar' : lang === 'ru' ? 'Кампании' : 'Campaigns',
      icon: Megaphone,
      href: `${basePath}/campaigns`,
      adminOnly: true,
    },
    {
      label: lang === 'az' ? 'Avtomatlaşdırma' : lang === 'ru' ? 'Автоматизация' : 'Automations',
      icon: TrendingUp,
      href: `${basePath}/automations`,
      adminOnly: true,
    },
    {
      label: t('ws.nav.aysel'),
      icon: Sparkles,
      href: `${basePath}/aysel`,
    },
    {
      label: t('ws.nav.conversations'),
      icon: MessageSquare,
      href: `${basePath}/conversations`,
    },
    {
      label: t('ws.nav.visitors'),
      icon: Eye,
      href: `${basePath}/visitors`,
    },
    {
      label: t('ws.nav.contacts'),
      icon: UserCheck,
      href: `${basePath}/contacts`,
    },
    {
      label: t('ws.nav.knowledgeBase'),
      icon: BookOpen,
      href: `${basePath}/knowledge-base`,
    },
    {
      label: t('ws.nav.myNotifications'),
      icon: Bell,
      href: `${basePath}/notifications`,
    },
    {
      label: t('ws.nav.myProfile'),
      icon: User,
      href: `${basePath}/profile`,
    },
    // Admin-only items below
    {
      label: t('ws.nav.team'),
      icon: Users,
      href: `${basePath}/team`,
      adminOnly: true,
    },
    {
      label: t('ws.nav.aiConfig'),
      icon: Bot,
      href: `${basePath}/ai`,
      adminOnly: true,
    },
    {
      label: t('ws.nav.widgetSettings'),
      icon: Code,
      href: `${basePath}/widget`,
      adminOnly: true,
    },
    {
      label: t('ws.nav.settings'),
      icon: Settings,
      href: `${basePath}/settings`,
      adminOnly: true,
    },
  ];

  // Filter nav items based on role
  const visibleNavItems = navItems.filter(item => {
    if (saytWorkspace && ['inbox/review','aysel','conversations','visitors','contacts','knowledge-base','ai','widget']
      .some(path => item.href === `${basePath}/${path}`)) return false;
    if (['sales','inbox/review','campaigns','automations'].some(path=>item.href===`${basePath}/${path}`) && process.env.NODE_ENV === 'production' &&
        String(tenantId) !== process.env.NEXT_PUBLIC_SAYT_SALES_TENANT_ID) return false;
    if ('adminOnly' in item && item.adminOnly && !isAdminOrOwner) {
      return false;
    }
    return true;
  });

  const isActive = (href: string, exact?: boolean) => {
    if (exact) {
      return pathname === href;
    }
    return pathname.startsWith(href);
  };

  return (
    <ChatProvider tenantId={tenantId}>
      <WorkspaceLayoutInner
        lang={lang}
        saytWorkspace={saytWorkspace}
        sidebarCollapsed={sidebarCollapsed}
        setSidebarCollapsed={setSidebarCollapsed}
        mobileMenuOpen={mobileMenuOpen}
        setMobileMenuOpen={setMobileMenuOpen}
        visibleNavItems={visibleNavItems}
        basePath={basePath}
        isActive={isActive}
      >
        {children}
      </WorkspaceLayoutInner>
    </ChatProvider>
  );
}

// Inner component that can use ChatContext (inside ChatProvider)
function WorkspaceLayoutInner({
  lang,
  saytWorkspace,
  sidebarCollapsed,
  setSidebarCollapsed,
  mobileMenuOpen,
  setMobileMenuOpen,
  visibleNavItems,
  basePath,
  isActive,
  children,
}: {
  lang: string;
  saytWorkspace: boolean;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (v: boolean) => void;
  mobileMenuOpen: boolean;
  setMobileMenuOpen: (v: boolean) => void;
  visibleNavItems: Array<{ label: string; icon: any; href: string; exact?: boolean; badge?: number; adminOnly?: boolean }>;
  basePath: string;
  isActive: (href: string, exact?: boolean) => boolean;
  children: React.ReactNode;
}) {
  const t = useTranslations();
  // Get online visitors count from ChatContext
  const { onlineVisitorsCount, pendingDraftsCount } = useChat();

  // Add badge to Visitors nav item
  const navItemsWithBadge = visibleNavItems.map(item => {
    if (item.href === `${basePath}/aysel`) {
      return { ...item, badge: pendingDraftsCount > 0 ? pendingDraftsCount : undefined, badgeColor: 'purple' };
    }
    if (item.href === `${basePath}/visitors`) {
      return { ...item, badge: onlineVisitorsCount > 0 ? onlineVisitorsCount : undefined, badgeColor: 'green' };
    }
    return item;
  });

  return (
      <div className="flex h-screen bg-gray-50 dark:bg-gray-950">
        {/* Mobile menu overlay */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 bg-black/50 z-40 lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          />
        )}

        {/* Sidebar */}
        <aside
          className={cn(
            'fixed lg:static inset-y-0 left-0 z-50 flex flex-col bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-800 transition-all duration-300',
            sidebarCollapsed ? 'w-16' : 'w-64',
            mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
          )}
        >
          {/* Header */}
          <div className="flex items-center justify-between h-16 px-4 border-b border-gray-200 dark:border-gray-800">
            {!sidebarCollapsed && (
              <Link href={`/${lang}`} className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-purple-600 flex items-center justify-center">
                  <MessageSquare className="h-5 w-5 text-white" />
                </div>
                <span className="font-bold text-gray-900 dark:text-white">Satis.az</span>
              </Link>
            )}

            {/* Collapse button (desktop) */}
            <button
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="hidden lg:flex p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800"
            >
              {sidebarCollapsed ? (
                <ChevronRight className="h-5 w-5" />
              ) : (
                <ChevronLeft className="h-5 w-5" />
              )}
            </button>

            {/* Close button (mobile) */}
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Status selector */}
          {!saytWorkspace && !sidebarCollapsed && (
            <div className="p-4 border-b border-gray-200 dark:border-gray-800">
              <AgentStatusSelector />
            </div>
          )}

          {/* Navigation */}
          <nav className="flex-1 overflow-y-auto p-2 space-y-1">
            {navItemsWithBadge.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href, item.exact);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'flex items-center gap-3 px-3 py-2 rounded-lg transition-colors',
                    active
                      ? 'bg-purple-100 dark:bg-purple-900/50 text-purple-700 dark:text-purple-300'
                      : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-white',
                    sidebarCollapsed && 'justify-center'
                  )}
                  title={sidebarCollapsed ? item.label : undefined}
                >
                  <Icon className="h-5 w-5 flex-shrink-0" />
                  {!sidebarCollapsed && (
                    <>
                      <span className="flex-1 font-medium">{item.label}</span>
                      {item.badge !== undefined && (
                        <span className={cn(
                          "px-2 py-0.5 text-xs font-medium text-white rounded-full",
                          (item as any).badgeColor === 'green' ? 'bg-green-500' : 'bg-purple-600'
                        )}>
                          {item.badge}
                        </span>
                      )}
                    </>
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Back to workspaces */}
          <div className="p-2 border-t border-gray-200 dark:border-gray-800">
            <Link
              href={`/${lang}/workspaces`}
              className={cn(
                'flex items-center gap-3 px-3 py-2 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors',
                sidebarCollapsed && 'justify-center'
              )}
            >
              <ChevronLeft className="h-5 w-5" />
              {!sidebarCollapsed && <span>{t('ws.nav.allWorkspaces')}</span>}
            </Link>
            {!sidebarCollapsed && (
              <div className="mt-2 px-3 flex items-center justify-between text-sm text-gray-500 dark:text-gray-400">
                <span>{t('ws.nav.language')}</span>
                <LanguageSwitcher locale={lang} />
              </div>
            )}
          </div>
        </aside>

        {/* Main content */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Mobile header - minimal, just menu button */}
          <header className="lg:hidden flex items-center h-12 px-3 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="p-2 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 active:bg-gray-200"
            >
              <Menu className="h-5 w-5" />
            </button>
            {!saytWorkspace && <AgentStatusSelector />}
          </header>

          {/* Page content */}
          <main className="flex-1 overflow-hidden">
            {children}
          </main>
        </div>
      </div>
  );
}
