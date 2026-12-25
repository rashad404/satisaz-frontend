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
  ChevronDown,
  Workflow,
  LayoutDashboard,
  TrendingUp,
  Megaphone,
  ClipboardList,
  X,
  Loader2,
  Bell,
  Eye,
  User,
  UserCheck,
  Sparkles,
} from 'lucide-react';
import SatisBrand from '@/components/layout/SatisBrand';
import './workspace.css';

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
  // Middleware serves Azerbaijani workspace URLs both with and without /az.
  const prefix = lang === 'az' && !pathname.startsWith('/az/') ? '' : '/' + lang;
  const basePath = `${prefix}/workspaces/${tenantId}`;

  const navItems = [
    {
      label: t('ws.nav.dashboard'),
      icon: LayoutDashboard,
      href: basePath,
      exact: true,
    },
    {
      label: t('ws.nav.inbox'),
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
      icon: Workflow,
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
  mobileMenuOpen,
  setMobileMenuOpen,
  visibleNavItems,
  basePath,
  isActive,
  children,
}: {
  lang: string;
  saytWorkspace: boolean;
  mobileMenuOpen: boolean;
  setMobileMenuOpen: (v: boolean) => void;
  visibleNavItems: Array<{ label: string; icon: any; href: string; exact?: boolean; badge?: number; adminOnly?: boolean }>;
  basePath: string;
  isActive: (href: string, exact?: boolean) => boolean;
  children: React.ReactNode;
}) {
  const t = useTranslations();
  // Get online visitors count from ChatContext
  const { tenant, activeConversation, onlineVisitorsCount, pendingDraftsCount } = useChat();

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

  const inThread=isActive(basePath+'/inbox',true)&&!!activeConversation
  const text=(az:string,en:string,ru:string)=>lang==='az'?az:lang==='ru'?ru:en
  useEffect(()=>{
    if(!mobileMenuOpen)return
    const escape=(e:KeyboardEvent)=>{if(e.key==='Escape')setMobileMenuOpen(false)}
    window.addEventListener('keydown',escape)
    return ()=>window.removeEventListener('keydown',escape)
  },[mobileMenuOpen,setMobileMenuOpen])
  const navLink=(item:typeof navItemsWithBadge[number])=>{
    const Icon=item.icon
    return <Link key={item.href} href={item.href} aria-current={isActive(item.href,item.exact)?'page':undefined}
      onClick={()=>setMobileMenuOpen(false)}>
      <Icon size={18}/>{item.label}{!!item.badge&&<b>{item.badge}</b>}
    </Link>
  }
  const primary=navItemsWithBadge.filter(item=>!['team','profile','settings','notifications'].some(key=>item.href===basePath+'/'+key)).slice(0,5)
  return <div className="satis-app">
    {!inThread&&<header className="satis-top">
      <Link href={'/'+lang}><SatisBrand/></Link>
      <nav>{primary.map(navLink)}</nav>
      <div className="satis-utilities">
        {!saytWorkspace&&<AgentStatusSelector/>}
        <Link href={basePath+'/notifications'} aria-label={t('ws.nav.myNotifications')}><Bell size={19}/></Link>
        <button type="button" aria-expanded={mobileMenuOpen} aria-controls="workspace-menu"
          onClick={()=>setMobileMenuOpen(!mobileMenuOpen)}>
          <span>{tenant?.name||t('ws.nav.allWorkspaces')}</span>{mobileMenuOpen?<X size={18}/>:<ChevronDown size={16}/>}
        </button>
      </div>
      {mobileMenuOpen&&<>
        <button className="satis-dismiss" aria-label={text('Bağla','Close','Закрыть')} onClick={()=>setMobileMenuOpen(false)}/>
        <div className="satis-menu" id="workspace-menu">
          <Link href={'/'+lang+'/workspaces'}><LayoutDashboard size={17}/>{t('ws.nav.allWorkspaces')}</Link>
          <nav>{navItemsWithBadge.map(navLink)}</nav>
          <div>{t('ws.nav.language')}<LanguageSwitcher locale={lang}/></div>
        </div>
      </>}
    </header>}
    <main className="satis-main">{children}</main>
  </div>
}
