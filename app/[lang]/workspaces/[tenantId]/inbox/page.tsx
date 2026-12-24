"use client";

import { useState, useEffect } from 'react';
import { useChat } from '@/contexts/ChatContext';
import { useTranslations } from 'next-intl';
import { useSearchParams, useRouter, usePathname } from 'next/navigation';
import { ConversationList, ChatWindow, QueueCard } from '@/components/chat';
import { Search, Inbox, Clock, MessageSquare, User, Volume2, VolumeX, StickyNote, Reply } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { InboxTab } from '@/lib/types/chat';

type TabType = 'queue' | InboxTab;
const TAB_IDS: TabType[] = ['queue', 'needs_reply', 'mine', 'active', 'notes', 'all'];

export default function InboxPage() {
  const t = useTranslations('ws.inbox');
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const {
    queuedConversations,
    conversations,
    activeConversation,
    currentUserId,
    isConnected,
    isMuted,
    loadQueue,
    loadConversations,
    selectConversation,
    toggleMute,
    setConversationTab,
    setConversationSearch,
    tabCounts,
  } = useChat();

  const isSayt=pathname.split('/').includes(process.env.NEXT_PUBLIC_SAYT_SALES_TENANT_ID || (process.env.NODE_ENV==='development'?'5':'-'))
  const [activeTab, setActiveTab] = useState<TabType>(() => {
    if(isSayt&&searchParams.get('tab')==='aysel')return 'web';
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('satis_inbox_tab');
      if(isSayt&&saved==='web')return 'web'
      if (saved && TAB_IDS.includes(saved as TabType)) {
        return saved as TabType;
      }
    }
    return 'needs_reply';
  });
  const [searchQuery, setSearchQuery] = useState('');
  // Persist active tab and load it from the server
  useEffect(() => {
    localStorage.setItem('satis_inbox_tab', activeTab);
    if (activeTab !== 'queue') setConversationTab(activeTab);
  }, [activeTab, setConversationTab]);

  useEffect(() => {
    setConversationSearch(searchQuery);
  }, [searchQuery, setConversationSearch]);

  // Track if we've processed the URL param (to prevent re-processing on activeConversation changes)
  const [processedUrlParam, setProcessedUrlParam] = useState<string | null>(null);

  // Handle conversation URL parameter (e.g., ?conversation=123)
  useEffect(() => {
    const conversationId = searchParams.get('conversation');
    // Only process if there's a URL param and we haven't processed this exact param yet
    if (conversationId && processedUrlParam !== conversationId) {
      const id = parseInt(conversationId, 10);
      if (!isNaN(id)) {
        console.log('[InboxPage] Processing URL conversation param:', id);
        setProcessedUrlParam(conversationId);
        // Refresh conversations list to include the new conversation
        loadConversations();
        // Select the conversation directly (no need to accept - it's already assigned)
        selectConversation(id);
        // Switch to "mine" tab since agent-initiated chats are assigned to the agent
        setActiveTab('mine');
        // Clear the URL parameter to prevent it from persisting
        router.replace(pathname, { scroll: false });
      }
    }
  }, [searchParams, selectConversation, loadConversations, processedUrlParam, router, pathname]);

  // Refresh queue periodically (conversations update via WebSocket)
  useEffect(() => {
    const interval = setInterval(() => {
      loadQueue();
    }, 30000); // Every 30 seconds

    return () => clearInterval(interval);
  }, [loadQueue]);

  const c = tabCounts;
  const tabs = [
    ...(isSayt?[{id:'web' as const,label:'Aysel',icon:MessageSquare,count:c?.web??0,countColor:'bg-emerald-500'}]:[]),
    { id: 'queue' as const, label: t('tabs.queue'), icon: Clock, count: queuedConversations.length,
      countColor: queuedConversations.length > 0 ? 'bg-yellow-500' : 'bg-gray-400' },
    { id: 'needs_reply' as const, label: t('tabs.needsReply'), icon: Reply, count: c?.needs_reply ?? 0,
      countColor: (c?.needs_reply ?? 0) > 0 ? 'bg-red-500' : 'bg-gray-400' },
    { id: 'mine' as const, label: c?.mine_needs_reply ? t('tabs.mineWithReplies', { n: c.mine_needs_reply }) : t('tabs.mine'), icon: User, count: c?.mine ?? 0,
      countColor: 'bg-purple-500' },
    { id: 'active' as const, label: t('tabs.active'), icon: MessageSquare, count: c?.active ?? 0, countColor: 'bg-green-500' },
    { id: 'notes' as const, label: t('tabs.notes'), icon: StickyNote, count: c?.notes ?? 0, countColor: 'bg-amber-500' },
    { id: 'all' as const, label: t('tabs.all'), icon: Inbox, count: c?.all ?? 0, countColor: 'bg-gray-400' },
  ];

  const handleBack = () => {
    selectConversation(null);
  };

  // Mobile: show chat when conversation selected, otherwise show list
  const showChatOnMobile = !!activeConversation;

  return (
    <div className="flex h-full">
      {/* Left sidebar - Conversation list */}
      <div
        className={cn(
          'w-full md:w-80 flex-shrink-0 border-r border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 flex flex-col',
          // On mobile: hide when chat is active
          showChatOnMobile ? 'hidden md:flex' : 'flex'
        )}
      >
        {/* Header */}
        <div className="p-4 border-b border-gray-200 dark:border-gray-800">
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">{t('title')}</h1>
            <div className="flex items-center gap-2">
              <button
                onClick={toggleMute}
                className={cn(
                  'p-1.5 rounded-lg transition-colors',
                  isMuted
                    ? 'text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20'
                    : 'text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800'
                )}
                title={isMuted ? t('unmute') : t('mute')}
              >
                {isMuted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
              </button>
              <span
                className={cn(
                  'w-2.5 h-2.5 rounded-full',
                  isConnected ? 'bg-green-500' : 'bg-red-500'
                )}
                title={isConnected ? t('connected') : t('disconnected')}
              />
            </div>
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
            <input
              type="text"
              placeholder={t('searchPlaceholder')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-11 pr-4 py-3 bg-gray-100 dark:bg-gray-800 rounded-xl text-base focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gray-200 dark:border-gray-800">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'group relative flex-1 flex items-center justify-center gap-1.5 py-3 text-sm font-medium border-b-2 transition-colors',
                  activeTab === tab.id
                    ? 'border-purple-600 text-purple-600 dark:text-purple-400'
                    : 'border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
                )}
              >
                {tab.id==='web'?<span className="text-xs font-semibold">Aysel</span>:<Icon className="h-4 w-4" />}
                <span className={cn('text-xs font-semibold min-w-[1.25rem]', tab.count > 0 ? '' : 'text-gray-400')}>
                  {tab.count}
                </span>
                {/* Tooltip */}
                <span className="absolute -bottom-8 left-1/2 -translate-x-1/2 px-2 py-1 bg-gray-900 dark:bg-gray-700 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-10">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Queue view */}
        {activeTab === 'queue' && (
          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {queuedConversations.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-gray-500 dark:text-gray-400 p-4">
                <Clock className="h-16 w-16 mb-3 opacity-50" />
                <p className="text-base font-medium">{t('queueEmptyTitle')}</p>
                <p className="text-sm mt-1 text-center">{t('queueEmptyHint')}</p>
              </div>
            ) : (
              queuedConversations.map((conv) => (
                <QueueCard key={conv.id} conversation={conv} />
              ))
            )}
          </div>
        )}

        {/* Active/All conversations view */}
        {activeTab !== 'queue' && (
          <div className="flex-1 overflow-hidden">
            <ConversationList tab={activeTab as InboxTab} />
          </div>
        )}
      </div>

      {/* Right side - Chat window */}
      <div
        className={cn(
          'flex-1 min-w-0 flex flex-col',
          // On mobile: hide when no chat selected
          !showChatOnMobile ? 'hidden md:flex' : 'flex'
        )}
      >
        <div className="flex-1 min-h-0">
          <ChatWindow onBack={handleBack} />
        </div>
      </div>
    </div>
  );
}
