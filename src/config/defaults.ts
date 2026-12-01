export interface MeetingSettings {
  topic: string;
  zoomUrl: string;
  meetingId: string;
  passcode: string;
  zoomAccountId?: string;
  zoomClientId?: string;
  zoomWebhookSecret?: string;
  zoomClientSecretConfigured?: boolean;
  lastSyncedAt?: Date | null;
  syncStatus?: 'success' | 'error' | 'idle' | 'warning';
  lastSyncError?: string | null;
  passcodeWarning?: boolean;
  updatedAt?: Date | null;
}

export const DEFAULT_MEETING_SETTINGS: MeetingSettings = {
  topic: 'Prayer Meeting Live 3:30AM',
  zoomUrl: 'https://us02web.zoom.us/j/8215842111',
  meetingId: '821 584 2111',
  passcode: '13',
  zoomAccountId: '',
  zoomClientId: '',
  zoomWebhookSecret: '',
  zoomClientSecretConfigured: false,
  lastSyncedAt: null,
  syncStatus: 'idle',
  lastSyncError: null,
  passcodeWarning: false,
  updatedAt: null,
};

export const MEETING_COLLECTION = 'meeting_settings';
export const MEETING_DOC_ID = 'main';
export const ADMINS_COLLECTION = 'admins';
export const BOOTSTRAP_ADMIN_EMAIL = 'addpro.davaodeoro@gmail.com';
