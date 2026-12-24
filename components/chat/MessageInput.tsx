"use client";

import { useState, useRef, useCallback, KeyboardEvent, ChangeEvent } from 'react';
import { useChat } from '@/contexts/ChatContext';
import { chatApi } from '@/lib/api/chat';
import { useTranslations } from 'next-intl';
import { Send, Paperclip, X, Image, FileText, Mail, Sparkles, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export function MessageInput({compactMail=false}:{compactMail?:boolean}) {
  const t = useTranslations('ws.chat.input');
  const { sendMessage, sendTypingIndicator, activeConversation, tenant, messages } = useChat();
  const email = activeConversation?.metadata?.channel === 'email' ? activeConversation.metadata : null;
  const latest = email ? [...messages].reverse().find(m => m.sender_type !== 'system') : null;
  const replyId = latest?.sender_type === 'visitor' ? latest.id : undefined;
  const [draftFor, setDraftFor] = useState<number>();
  const [mailError, setMailError] = useState(false);
  const [content, setContent] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [alsoEmail, setAlsoEmail] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiInstruction, setAiInstruction] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const generateWithAi = async () => {
    if (!activeConversation || !tenant || aiBusy) return;
    setAiBusy(true); setAiError(null);
    try {
      const res = await chatApi.messages.aiSuggest(tenant.id, activeConversation.id, {
        instruction: aiInstruction.trim() || undefined,
        current_text: content.trim() || undefined,
      });
      setDraftFor(replyId);
      setContent(res.data.text);
      setAiInstruction('');
      setAiOpen(false);
      setTimeout(() => {
        const el = textareaRef.current;
        if (el) { el.focus(); el.style.height = 'auto'; el.style.height = `${Math.min(el.scrollHeight, 150)}px`; }
      }, 0);
    } catch {
      setAiError(t('aiError'));
    } finally {
      setAiBusy(false);
    }
  };
  const visitorEmail = (activeConversation as any)?.visitor?.email as string | undefined;
  const visitorVerified = !!(activeConversation as any)?.visitor?.is_verified;
  const isSendingRef = useRef(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const handleContentChange = useCallback((e: ChangeEvent<HTMLTextAreaElement>) => {
    if (!content.trim() || !e.target.value.trim()) setDraftFor(replyId);
    setContent(e.target.value);

    // Auto-resize textarea
    const textarea = e.target;
    textarea.style.height = 'auto';
    textarea.style.height = Math.min(textarea.scrollHeight, 150) + 'px';

    // Send typing indicator
    if (email) return;
    if (e.target.value.length > 0) {
      sendTypingIndicator(true);

      // Clear previous timeout
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }

      // Stop typing after 2 seconds of no input
      typingTimeoutRef.current = setTimeout(() => {
        sendTypingIndicator(false);
      }, 2000);
    }
  }, [sendTypingIndicator, email, replyId, content]);

  const handleFileSelect = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || []);
    if (selectedFiles.length > 0) {
      setFiles((prev) => [...prev, ...selectedFiles].slice(0, 5)); // Max 5 files
    }
    // Reset input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, []);

  const removeFile = useCallback((index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const handleSend = useCallback(async () => {
    if ((!content.trim() && files.length === 0) || isSendingRef.current || !activeConversation) return;

    if (email && (!email.reply_enabled || !replyId || draftFor !== replyId || files.length)) return;
    setMailError(false);
    isSendingRef.current = true;
    setIsSending(true);
    if (!email) sendTypingIndicator(false);

    try {
      await sendMessage(content.trim(), files.length > 0 ? files : undefined, !email && alsoEmail && !!visitorEmail, replyId);
      setAlsoEmail(false);
      setContent('');
      setFiles([]);

      // Reset textarea height
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    } catch (error) {
      if (email) setMailError(true); else console.error('Failed to send message:', error);
    } finally {
      isSendingRef.current = false;
      setIsSending(false);
    }
  }, [content, files, activeConversation, sendMessage, sendTypingIndicator, alsoEmail, visitorEmail, email, draftFor, replyId]);

  const handleKeyDown = useCallback((e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (!email && e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }, [handleSend, email]);

  const getFileIcon = (file: File) => {
    if (file.type.startsWith('image/')) {
      return <Image className="h-4 w-4" />;
    }
    return <FileText className="h-4 w-4" />;
  };

  const getFilePreview = (file: File) => {
    if (file.type.startsWith('image/')) {
      return URL.createObjectURL(file);
    }
    return null;
  };

  if (!activeConversation) return null;

  return (
    <div className="border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-3 sm:p-4 safe-area-inset-bottom">
      {email && <div className="mb-3 text-sm text-gray-700 dark:text-gray-200 break-words">
        {compactMail?<div className="flex items-center gap-2 font-medium"><Mail size={15}/>{String(email.mailbox)} → {visitorEmail}</div>:<>
        <strong>{String(email.subject || t('mailSubject'))}</strong>
        <div className="break-all">{String(email.mailbox)} → {visitorEmail}</div>
        {/^[1-9][0-9]{0,15}$/.test(String(email.matched_account)) && (
          <a className="inline-flex items-center gap-1 font-medium text-purple-700 underline underline-offset-2 dark:text-purple-300"
            href={'https://api.websiteca.com/admin/users/'+String(email.matched_account)}
            target="_blank" rel="noopener noreferrer" title={t('mailMatch')}>
            {String(email.matched_name || t('mailMatch'))} · #{String(email.matched_account)} ↗
          </a>
        )}
        </>}
        {(!!email.truncated || !!email.attachments) && <div>{t('mailPartial')}</div>}
        {(mailError||!email.reply_enabled||!replyId||(content&&draftFor!==replyId)||!compactMail)&&<div role="status" className="text-amber-700 dark:text-amber-300">{mailError ? t('mailError') : !email.reply_enabled ? t('mailOff') : !replyId ? t('mailAnswered') : content && draftFor !== replyId ? t('mailChanged') : t('mailReview')}</div>}
      </div>}
      {/* File previews */}
      {files.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-3">
          {files.map((file, index) => {
            const preview = getFilePreview(file);
            return (
              <div
                key={index}
                className="relative group flex items-center gap-2 bg-gray-100 dark:bg-gray-800 rounded-lg p-2 pr-8"
              >
                {preview ? (
                  <img src={preview} alt={file.name} className="h-10 w-10 object-cover rounded" />
                ) : (
                  <div className="h-10 w-10 flex items-center justify-center bg-gray-200 dark:bg-gray-700 rounded">
                    {getFileIcon(file)}
                  </div>
                )}
                <div className="flex flex-col min-w-0">
                  <span className="text-sm truncate max-w-[100px]">{file.name}</span>
                  <span className="text-xs text-gray-500">{Math.round(file.size / 1024)}KB</span>
                </div>
                <button
                  onClick={() => removeFile(index)}
                  className="absolute top-1 right-1 p-1.5 rounded-full bg-gray-200 dark:bg-gray-700 hover:bg-red-100 dark:hover:bg-red-900/50 active:bg-red-200 text-gray-500 hover:text-red-500 transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Input area */}
      <div className="flex items-end gap-2">
        {/* File upload button */}
        <button
          hidden={!!email}
          onClick={() => fileInputRef.current?.click()}
          className="p-3 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 active:bg-gray-200 dark:active:bg-gray-700 rounded-xl transition-colors flex-shrink-0"
          title={t('attachFiles')}
        >
          <Paperclip className="h-5 w-5" />
        </button>
        <div className="relative flex-shrink-0">
          <button
            type="button"
            onClick={() => { setAiOpen((v) => !v); setAiError(null); }}
            className={cn(
              'inline-flex items-center gap-1.5 p-3 rounded-xl transition-colors',
              aiOpen ? 'text-purple-600 bg-purple-100 dark:bg-purple-900/40' : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800'
            )}
            title={content.trim() ? t('aiRewrite') : t('aiGenerate')}
          >
            {aiBusy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Sparkles className="h-5 w-5" />}
            {compactMail&&<span className="hidden sm:inline text-sm font-medium">Aysel</span>}
          </button>
          {aiOpen && (
            <div className="absolute bottom-full left-0 mb-2 w-72 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-lg p-2 z-20">
              <input
                autoFocus
                value={aiInstruction}
                onChange={(e) => setAiInstruction(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); generateWithAi(); } if (e.key === 'Escape') setAiOpen(false); }}
                placeholder={content.trim() ? t('aiRewritePlaceholder') : t('aiPlaceholder')}
                disabled={aiBusy}
                className="w-full rounded-lg bg-gray-100 dark:bg-gray-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
              <div className="flex items-center justify-between mt-1.5 px-1">
                <span className="text-[11px] text-gray-400">{aiBusy ? t('aiGenerating') : t('aiHint')}</span>
                <button onClick={generateWithAi} disabled={aiBusy} className="text-xs font-medium text-purple-600 disabled:opacity-50">{content.trim() ? t('aiRewriteButton') : t('aiGenerateButton')}</button>
              </div>
              {aiError && <p className="mt-1 px-1 text-[11px] text-red-600">{aiError}</p>}
            </div>
          )}
        </div>
        {!email && visitorEmail && (
          <button
            type="button"
            onClick={() => setAlsoEmail((v) => !v)}
            className={cn(
              'relative p-3 rounded-xl transition-colors flex-shrink-0',
              alsoEmail
                ? 'text-purple-600 bg-purple-100 dark:bg-purple-900/40'
                : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800'
            )}
            title={`${alsoEmail ? t('emailOn') : t('emailOff')}: ${visitorEmail}${visitorVerified ? '' : ` (${t('unverified')})`}`}
          >
            <Mail className="h-5 w-5" />
            {!visitorVerified && <span className="absolute top-2 right-2 h-1.5 w-1.5 rounded-full bg-amber-500" />}
          </button>
        )}
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/*,.pdf,.doc,.docx,.txt"
          onChange={handleFileSelect}
          className="hidden"
        />

        {/* Text input */}
        <div className="flex-1 relative">
          <textarea
            ref={textareaRef}
            value={content}
            onChange={handleContentChange}
            onKeyDown={handleKeyDown}
            placeholder={t('placeholder')}
            rows={1}
            className={cn(
              'w-full px-4 py-3 bg-gray-100 dark:bg-gray-800 rounded-2xl resize-none',
              'text-base text-gray-900 dark:text-white placeholder-gray-500',
              'focus:outline-none focus:ring-2 focus:ring-purple-500',
              'max-h-[150px] overflow-y-auto'
            )}
          />
        </div>

        {/* Send button */}
        <button
          onClick={handleSend}
          aria-label={email ? t('mailSend') : undefined}
          disabled={(!content.trim() && files.length === 0) || isSending || (!!email && (!email.reply_enabled || !replyId || draftFor !== replyId || !!files.length))}
          className={cn(
            'p-3 rounded-xl transition-colors flex-shrink-0',
            content.trim() || files.length > 0
              ? 'bg-purple-600 text-white hover:bg-purple-700 active:bg-purple-800'
              : 'bg-gray-200 dark:bg-gray-700 text-gray-400 cursor-not-allowed'
          )}
        >
          {isSending ? (
            <div className="h-5 w-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          ) : (
            <Send className="h-5 w-5" />
          )}
        </button>
      </div>

      {/* Helper text - only on desktop */}
      <p className="hidden sm:block text-xs text-gray-400 mt-2">
        {compactMail ? (content.trim() ? t('mailReview') : '') : t('hint')}
      </p>
    </div>
  );
}

export default MessageInput;
