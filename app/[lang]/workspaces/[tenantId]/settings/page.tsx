"use client";

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useChat } from '@/contexts/ChatContext';
import { tenantsApi } from '@/lib/api/chat';
import { cn } from '@/lib/utils';
import { useTranslations } from 'next-intl';
import {
  Settings,
  Save,
  Trash2,
  AlertTriangle,
  Loader2,
  Clock,
  Globe,
} from 'lucide-react';
import type { TenantSettings, BusinessHours } from '@/lib/types/chat';

const TIMEZONES = [
  { value: 'Asia/Baku', label: 'tzBaku' },
  { value: 'Europe/Moscow', label: 'tzMoscow' },
  { value: 'Europe/Istanbul', label: 'tzIstanbul' },
  { value: 'Europe/London', label: 'tzLondon' },
  { value: 'America/New_York', label: 'tzNewYork' },
  { value: 'America/Los_Angeles', label: 'tzLosAngeles' },
  { value: 'Asia/Dubai', label: 'tzDubai' },
];

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

export default function SettingsPage() {
  const t = useTranslations('ws.settings');
  const params = useParams();
  const router = useRouter();
  const { tenant, loadTenant } = useChat();
  const tenantId = Number(params.tenantId);
  const lang = params.lang as string;

  const [appVisible, setAppVisible] = useState(false);
  const [appDescription, setAppDescription] = useState('');
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [timezone, setTimezone] = useState('Asia/Baku');
  const [aiTimeoutSeconds, setAiTimeoutSeconds] = useState(30);
  const [businessHoursEnabled, setBusinessHoursEnabled] = useState(false);
  const [businessHours, setBusinessHours] = useState<Record<string, { start: string; end: string } | null>>({
    monday: { start: '09:00', end: '18:00' },
    tuesday: { start: '09:00', end: '18:00' },
    wednesday: { start: '09:00', end: '18:00' },
    thursday: { start: '09:00', end: '18:00' },
    friday: { start: '09:00', end: '18:00' },
    saturday: null,
    sunday: null,
  });

  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (tenant) {
      setName(tenant.name);
      setAppVisible(tenant.settings?.customer_app_visible ?? false);
      setAppDescription(tenant.settings?.customer_app_description ?? '');
      setSlug(tenant.slug);
      setTimezone(tenant.settings?.timezone || 'Asia/Baku');
      setAiTimeoutSeconds(tenant.settings?.ai_timeout_seconds || 30);
      if (tenant.settings?.business_hours) {
        setBusinessHoursEnabled(tenant.settings.business_hours.enabled);
        if (tenant.settings.business_hours.schedule) {
          setBusinessHours(tenant.settings.business_hours.schedule);
        }
      }
    }
  }, [tenant]);

  const handleSave = async () => {
    setIsSaving(true);
    setError(null);
    setSuccess(null);

    try {
      const settings: TenantSettings = {
        customer_app_visible: appVisible,
        customer_app_description: appDescription,
        timezone,
        ai_timeout_seconds: aiTimeoutSeconds,
        business_hours: {
          enabled: businessHoursEnabled,
          schedule: businessHours,
        },
      };

      await tenantsApi.update(tenantId, { name, settings });
      await loadTenant();
      setSuccess(t('saved'));
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : t('saveFailed');
      setError(message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    setError(null);

    try {
      await tenantsApi.delete(tenantId);
      router.push(`/${lang}/workspaces`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : t('deleteFailed');
      setError(message);
      setIsDeleting(false);
    }
  };

  const toggleDayEnabled = (day: string) => {
    setBusinessHours((prev) => ({
      ...prev,
      [day]: prev[day] ? null : { start: '09:00', end: '18:00' },
    }));
  };

  const updateDayHours = (day: string, field: 'start' | 'end', value: string) => {
    setBusinessHours((prev) => ({
      ...prev,
      [day]: prev[day] ? { ...prev[day]!, [field]: value } : { start: '09:00', end: '18:00', [field]: value },
    }));
  };

  if (!tenant) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="h-8 w-8 animate-spin text-purple-600" />
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-3xl mx-auto p-6 space-y-8">
        {/* Header */}
        <div className="flex items-center gap-3">
          <div className="p-2 bg-purple-100 dark:bg-purple-900/50 rounded-lg">
            <Settings className="h-6 w-6 text-purple-600 dark:text-purple-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{t('title')}</h1>
            <p className="text-gray-500 dark:text-gray-400">{t('subtitle')}</p>
          </div>
        </div>

        {/* Alerts */}
        {error && (
          <div className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-red-700 dark:text-red-400">
            {error}
          </div>
        )}
        {success && (
          <div className="p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg text-green-700 dark:text-green-400">
            {success}
          </div>
        )}

        {/* General Settings */}
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">{t('general')}</h2>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                {t('workspaceName')}
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                {t('workspaceSlug')}
              </label>
              <input
                type="text"
                value={slug}
                disabled
                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-700 rounded-lg bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 cursor-not-allowed"
              />
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                {t('slugHint')}
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                <Globe className="inline h-4 w-4 mr-1" />
                {t('timezone')}
              </label>
              <select
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent"
              >
                {TIMEZONES.map((tz) => (
                  <option key={tz.value} value={tz.value}>
                    {t(tz.label)}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6 space-y-4">
          <h2 className="text-lg font-semibold">satis.az tətbiqi</h2>
          <label className="flex items-center gap-3"><input type="checkbox" checked={appVisible} onChange={e => setAppVisible(e.target.checked)} />Appda görünsün</label>
          <p className="text-sm text-gray-500">Müştərilər şirkətinizi tətbiqdə tapıb söhbətə başlaya bilsin.</p>
          <label className="block">Qısa təsvir<input maxLength={160} value={appDescription} onChange={e => setAppDescription(e.target.value)} className="block w-full mt-2 px-4 py-2 border rounded-lg dark:bg-gray-800" /></label>
        </div>
        {/* AI Settings */}
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">{t('aiSettings')}</h2>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              <Clock className="inline h-4 w-4 mr-1" />
              {t('aiTimeout')}
            </label>
            <input
              type="number"
              value={aiTimeoutSeconds}
              onChange={(e) => setAiTimeoutSeconds(Number(e.target.value))}
              min={10}
              max={300}
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent"
            />
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              {t('aiTimeoutHint')}
            </p>
          </div>
        </div>

        {/* Business Hours */}
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">{t('businessHours')}</h2>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={businessHoursEnabled}
                onChange={(e) => setBusinessHoursEnabled(e.target.checked)}
                className="w-4 h-4 rounded border-gray-300 text-purple-600 focus:ring-purple-500"
              />
              <span className="text-sm text-gray-700 dark:text-gray-300">{t('enable')}</span>
            </label>
          </div>

          {businessHoursEnabled && (
            <div className="space-y-3">
              {DAYS.map((day) => (
                <div key={day} className="flex items-center gap-4">
                  <label className="flex items-center gap-2 w-32 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={businessHours[day] !== null}
                      onChange={() => toggleDayEnabled(day)}
                      className="w-4 h-4 rounded border-gray-300 text-purple-600 focus:ring-purple-500"
                    />
                    <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                      {t(`days.${day}`)}
                    </span>
                  </label>

                  {businessHours[day] && (
                    <div className="flex items-center gap-2">
                      <input
                        type="time"
                        value={businessHours[day]?.start || '09:00'}
                        onChange={(e) => updateDayHours(day, 'start', e.target.value)}
                        className="px-3 py-1.5 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                      />
                      <span className="text-gray-500">{t('to')}</span>
                      <input
                        type="time"
                        value={businessHours[day]?.end || '18:00'}
                        onChange={(e) => updateDayHours(day, 'end', e.target.value)}
                        className="px-3 py-1.5 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                      />
                    </div>
                  )}

                  {!businessHours[day] && (
                    <span className="text-sm text-gray-500 dark:text-gray-400">{t('closed')}</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Save Button */}
        <div className="flex justify-end">
          <button
            onClick={handleSave}
            disabled={isSaving}
            className={cn(
              'flex items-center gap-2 px-6 py-2.5 rounded-lg font-medium transition-colors',
              isSaving
                ? 'bg-purple-400 cursor-not-allowed'
                : 'bg-purple-600 hover:bg-purple-700 text-white'
            )}
          >
            {isSaving ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <Save className="h-5 w-5" />
            )}
            {isSaving ? t('saving') : t('saveChanges')}
          </button>
        </div>

        {/* Danger Zone */}
        <div className="bg-red-50 dark:bg-red-900/20 rounded-xl border border-red-200 dark:border-red-800 p-6">
          <h2 className="text-lg font-semibold text-red-700 dark:text-red-400 mb-2">{t('dangerZone')}</h2>
          <p className="text-sm text-red-600 dark:text-red-400 mb-4">
            {t('dangerZoneHint')}
          </p>

          {!showDeleteConfirm ? (
            <button
              onClick={() => setShowDeleteConfirm(true)}
              className="flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg font-medium transition-colors"
            >
              <Trash2 className="h-4 w-4" />
              {t('deleteWorkspace')}
            </button>
          ) : (
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 text-red-600 dark:text-red-400">
                <AlertTriangle className="h-5 w-5" />
                <span className="font-medium">{t('confirmTitle')}</span>
              </div>
              <button
                onClick={handleDelete}
                disabled={isDeleting}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg font-medium transition-colors disabled:opacity-50"
              >
                {isDeleting ? t('deleting') : t('confirmDelete')}
              </button>
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="px-4 py-2 bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg font-medium hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors"
              >
                {t('cancel')}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
