// Chat/Conversation Types for Satis.az

export interface Tenant {
  id: number;
  name: string;
  slug: string;
  owner_user_id: number;
  settings: TenantSettings;
  widget_settings: WidgetSettings;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  // Role-based access control
  role?: 'admin' | 'agent';
  is_owner?: boolean;
}

export interface TenantSettings {
  customer_app_visible?: boolean;
  customer_app_description?: string;
  ai_timeout_seconds?: number;
  ai_review_mode?: boolean;
  business_hours?: BusinessHours;
  timezone?: string;
}

export interface BusinessHours {
  enabled: boolean;
  schedule: {
    [key: string]: { start: string; end: string } | null; // 'monday' -> { start: '09:00', end: '18:00' }
  };
}

export interface WidgetSettings {
  primary_color?: string;
  position?: 'bottom-right' | 'bottom-left';
  greeting_message?: string;
  offline_message?: string;
  show_agent_avatar?: boolean;
  show_agent_name?: boolean;
  language?: 'az' | 'en' | 'ru';
  visitor_notifications?: { email?: boolean; sms?: boolean }; // notify offline visitors of agent replies via Alert.az (off by default)
}

export interface Visitor {
  id: number;
  tenant_id: number;
  visitor_uid: string;
  name?: string;
  email?: string;
  phone?: string;
  is_verified?: boolean; // logged in on the host site (HMAC-verified identity)
  metadata?: {
    avatar?: string;
    wallet_id?: string;
    gender?: string;
    dob?: string;
    [key: string]: unknown;
  };
  is_online?: boolean;
  first_seen_at: string;
  last_seen_at: string;
  created_at: string;
  updated_at: string;
}

export interface VisitorListItem {
  id: number;
  visitor_uid: string;
  name?: string;
  email?: string;
  phone?: string;
  metadata?: Record<string, unknown>;
  is_online: boolean;
  is_identified: boolean;
  current_page?: string;
  current_page_title?: string;
  page_view_count: number;
  conversations_count: number;
  first_seen_at: string;
  last_seen_at: string;
}

export interface VisitorDetails extends VisitorListItem {
  page_views: VisitorPageView[];
  conversations: VisitorConversationSummary[];
}

export interface VisitorPageView {
  id: number;
  page_url: string;
  page_title?: string;
  viewed_at: string;
}

export interface VisitorConversationSummary {
  id: number;
  status: ConversationStatus;
  handler_type: HandlerType;
  assigned_agent?: Agent;
  messages_count: number;
  created_at: string;
  closed_at?: string;
}

export interface VisitorFilters {
  online_only?: boolean;
  identified_only?: boolean;
  search?: string;
  per_page?: number;
  page?: number;
}

export type ConversationStatus = 'queued' | 'active' | 'waiting' | 'closed';
export type HandlerType = 'human' | 'ai' | 'unassigned';
export type SenderType = 'visitor' | 'agent' | 'ai' | 'system';
export type ContentType = 'text' | 'image' | 'file';

export interface Conversation {
  id: number;
  pending_questions?: number;
  overdue?: boolean;
  waiting_since?: string | null; // visitor's last message time when they are waiting for our reply
  tenant_id: number;
  visitor_id: number;
  contact_id?: number;
  assigned_agent_id?: number;
  status: ConversationStatus;
  handler_type: HandlerType;
  queue_entered_at?: string;
  ai_took_over_at?: string;
  human_took_over_at?: string;
  closed_at?: string;
  metadata?: Record<string, unknown>;
  // AI agent (Aysel) pause state; null for tenants without the AI agent
  ai_assist?: { paused: boolean; manual: boolean; until: string | null } | null;
  created_at: string;
  updated_at: string;
  // Relationships
  visitor?: Visitor;
  assigned_agent?: Agent;
  messages?: ChatMessage[];
  notes?: ConversationNote[];
  messages_count?: number;
  notes_count?: number;
  unread_count?: number;
  last_message?: {
    content: string;
    sender_type: SenderType;
    created_at: string;
  };
  // Transfer-related fields (populated from queue endpoint)
  transferred_to_agent_id?: number;
  transferred_from_agent_name?: string;
  transferred_at?: string;
  transfer_reason?: string;
}

export interface Agent {
  id: number;
  name: string;           // Resolved (display_name ?? real_name)
  email?: string;
  avatar?: string;        // Resolved (display_avatar ?? real_avatar)
  role?: 'admin' | 'agent';
  status?: AgentStatusType;
  is_owner?: boolean;
  // For editing - raw values
  display_name?: string | null;
  display_avatar?: string | null;
  real_name?: string;
  real_avatar?: string;
}

export type AgentStatusType = 'online' | 'away' | 'offline';
export type AgentStatusMode = 'auto' | 'online' | 'away' | 'offline';

export interface AgentStatus {
  agent: Agent;
  status: AgentStatusType;
  last_activity_at?: string;
}

export interface ChatMessage {
  id: number;
  conversation_id: number;
  sender_type: SenderType;
  sender_id?: number;
  content: string;
  content_type: ContentType;
  metadata?: Record<string, unknown>;
  is_read: boolean;
  read_at?: string;
  created_at: string;
  updated_at: string;
  // Relationships
  sender?: Agent;
  files?: FileUpload[];
}

export interface FileUpload {
  id: number;
  chat_message_id: number;
  original_name: string;
  stored_name: string;
  mime_type: string;
  size: number;
  path: string;
  url: string;
  created_at: string;
}

export interface ChatTransfer {
  id: number;
  conversation_id: number;
  from_agent_id?: number;
  to_agent_id?: number;
  from_type: 'human' | 'ai' | 'queue';
  to_type: 'human' | 'ai' | 'queue';
  reason?: string;
  created_at: string;
  from_agent?: Agent;
  to_agent?: Agent;
}

export interface ConversationNote {
  id: number;
  conversation_id: number;
  agent_id: number;
  agent?: Agent;
  content: string;
  created_at: string;
  updated_at: string;
}

export interface AiConfiguration {
  id: number;
  tenant_id: number;
  provider: 'openai' | 'claude' | 'gemini';
  model: string;
  system_prompt: string;
  temperature: number;
  max_tokens: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface KnowledgeBaseItem {
  id: number;
  tenant_id: number;
  title: string;
  content: string;
  content_type: 'faq' | 'document' | 'url';
  source_url?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

// API Request/Response Types
export type DeskTab = 'desk' | 'desk_email' | 'desk_web'
export type InboxTab = DeskTab | `${DeskTab}_reply` | 'web' | 'needs_reply' | 'mine' | 'active' | 'notes' | 'closed' | 'all';

export interface InboxTabCounts {
  web?: number;
  needs_reply: number;
  mine: number;
  mine_needs_reply: number;
  active: number;
  notes: number;
  closed: number;
  all: number;
}

export interface ConversationFilters {
  tab?: InboxTab;
  search?: string;
  status?: ConversationStatus | 'all';
  handler_type?: HandlerType | 'all';
  assigned_to_me?: boolean;
  has_notes?: boolean;
  per_page?: number;
  page?: number;
}

export interface SendMessageData {
  content?: string;
  files?: File[];
  replyToMessage?: number;
  alsoEmail?: boolean; // also e-mail this text to the visitor
}

export interface CreateTenantData {
  name: string;
  slug: string;
  settings?: TenantSettings;
  widget_settings?: WidgetSettings;
}

export interface UpdateTenantData {
  name?: string;
  settings?: TenantSettings;
  widget_settings?: WidgetSettings;
}

export interface InviteAgentData {
  email: string;
  role?: 'admin' | 'agent';
}

export interface UpdateAiConfigData {
  provider?: 'openai' | 'claude' | 'gemini';
  api_key?: string;
  model?: string;
  system_prompt?: string;
  temperature?: number;
  max_tokens?: number;
  is_active?: boolean;
}

export interface CreateKnowledgeBaseItemData {
  title: string;
  content: string;
  content_type: 'faq' | 'document' | 'url';
  source_url?: string;
  is_active?: boolean;
}

// WebSocket Event Types
export interface WebSocketEvent {
  event: string;
  channel: string;
  data: unknown;
}

export interface NewConversationEvent {
  conversation: Conversation;
}

export interface ConversationAcceptedEvent {
  conversation_id: number;
  status: ConversationStatus;
  handler_type: HandlerType;
  agent: Agent;
}

export interface ConversationClosedEvent {
  conversation_id: number;
  status: 'closed';
  closed_at: string;
  closed_by?: Agent;
}

export interface NewMessageEvent {
  message: ChatMessage;
}

export interface TypingIndicatorEvent {
  conversation_id: number;
  typer_type: 'visitor' | 'agent';
  typer_id?: number;
  typer_name?: string;
  is_typing: boolean;
}

export interface AgentStatusChangedEvent {
  agent: Agent;
  status: AgentStatusType;
  online_agents_count: number;
  timestamp: string;
}

export interface AiTookOverEvent {
  conversation_id: number;
  handler_type: 'ai';
  ai_took_over_at: string;
}

export interface HumanTookOverEvent {
  conversation_id: number;
  handler_type: 'human';
  agent: Agent;
  human_took_over_at: string;
}

export interface MessageReadEvent {
  conversation_id: number;
  message_ids: number[];
  read_by: 'visitor' | 'agent';
  read_at: string;
}

export interface NewVisitorEvent {
  visitor: VisitorListItem;
}

export interface VisitorOnlineEvent {
  visitor: VisitorListItem;
}

export interface ConversationTransferredEvent {
  conversation_id: number;
  conversation: Conversation;
  transferred_to_agent_id: number;
  transferred_from_agent: {
    id: number;
    name: string;
  };
  reason?: string;
  transferred_at: string;
}

// Contact / Lead Types
export type ContactStage = 'potential' | 'qualified' | 'customer' | 'lost';
export type ContactSource = 'chat' | 'manual' | 'import';

export interface ChatContact {
  id: number;
  tenant_id: number;
  visitor_id?: number;
  name?: string;
  email?: string;
  phone?: string;
  stage: ContactStage;
  tags: string[];
  data: Record<string, unknown>;
  source: ContactSource;
  source_conversation_id?: number;
  assigned_agent_id?: number;
  assigned_agent?: {
    id: number;
    name: string;
    avatar?: string;
  };
  notes?: string;
  converted_at?: string;
  created_at: string;
  updated_at: string;
}

export interface ContactFilters {
  stage?: ContactStage;
  tag?: string;
  search?: string;
  assigned_agent_id?: number;
  per_page?: number;
  page?: number;
}

export interface CreateContactData {
  name?: string;
  email?: string;
  phone?: string;
  stage?: ContactStage;
  tags?: string[];
  data?: Record<string, unknown>;
  assigned_agent_id?: number;
  notes?: string;
}

export interface CreateContactFromConversationData extends CreateContactData {
  conversation_id: number;
}

// Notification Settings
export interface NotificationSettings {
  sound: {
    new_conversation: boolean;
    new_message: boolean;
    new_visitor: boolean;
  };
  email: {
    new_conversation: boolean;
    transfer_request: boolean;
    workspace_invite: boolean;
  };
  sms: {
    new_conversation: boolean;
    transfer_request: boolean;
  };
}


// ===== AI (Aysel) draft review =====
export type AiDraftStatus = 'pending' | 'regenerating' | 'approved' | 'edited' | 'skipped' | 'taken_over' | 'superseded' | 'auto_sent';

export interface AiDraftTranscriptItem {
  role: 'visitor' | 'agent';
  content: string;
  at?: string | null;
}

export interface AiDraft {
  id: number;
  conversation_id: number;
  round: number;
  status: AiDraftStatus;
  draft: string;
  final_text: string | null;
  metadata: Record<string, unknown> | null;
  transcript: AiDraftTranscriptItem[];
  visitor_text: string | null;
  suggestions: string[];
  source: 'saytaz' | 'ureb' | string | null;
  page_url: string | null;
  last_visitor_at: string | null;
  visitor: { id: number; name: string; email: string | null; phone: string | null; is_verified: boolean } | null;
  conversation_status: string | null;
  assigned_agent_id: number | null;
  reviewed_by: number | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AiLesson {
  id: number;
  draft_id: number | null;
  conversation_id: number | null;
  type: 'rule' | 'fact';
  text: string;
  status: 'proposed' | 'accepted' | 'rejected';
  reviewed_at: string | null;
  created_at: string;
}

export interface AiDraftUpdatedEvent { draft: AiDraft; }
export interface AiLessonUpdatedEvent { lesson: AiLesson; }

export interface ConversationEvent {
  id: number;
  tenant_id: number;
  conversation_id: number;
  chat_message_id: number | null;
  parent_id: number | null;
  actor: 'visitor' | 'aysel' | 'helper' | 'rashad' | 'idrak' | 'agent' | 'system';
  type: 'tool_call' | 'tool_result' | 'helper_request' | 'helper_step' | 'helper_response' | 'approval_request' | 'approval_decision' | 'idrak_task' | 'note' | 'error';
  name: string | null;
  summary: string;
  payload: Record<string, unknown>;
  status: 'ok' | 'error' | 'pending';
  duration_ms: number | null;
  created_at: string;
}
