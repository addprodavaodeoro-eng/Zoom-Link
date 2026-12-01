import {
  doc,
  onSnapshot,
  setDoc,
  serverTimestamp,
  Timestamp,
  getDoc,
} from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import {
  DEFAULT_MEETING_SETTINGS,
  MEETING_COLLECTION,
  MEETING_DOC_ID,
  type MeetingSettings,
} from '../config/defaults';
import { validateMeetingInput, type MeetingInput } from '../utils/validation';
import { handleFirestoreError, OperationType } from './firestoreErrorHandler';

const MEETING_PATH = `${MEETING_COLLECTION}/${MEETING_DOC_ID}`;

function parseTimestamp(value: unknown): Date | null {
  if (value instanceof Timestamp) {
    return value.toDate();
  }
  if (value && typeof value === 'object' && 'toDate' in value && typeof (value as { toDate: unknown }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate();
  }
  return null;
}

export interface MeetingSnapshotState {
  exists: boolean;
  data: MeetingSettings;
}

export function subscribeToMeetingSettings(
  onData: (state: MeetingSnapshotState) => void,
  onError: (message: string) => void
): () => void {
  const docRef = doc(db, MEETING_COLLECTION, MEETING_DOC_ID);

  return onSnapshot(
    docRef,
    (snapshot) => {
      if (!snapshot.exists()) {
        onData({
          exists: false,
          data: { ...DEFAULT_MEETING_SETTINGS },
        });
        return;
      }

      const raw = snapshot.data();
      onData({
        exists: true,
        data: {
          topic: typeof raw.topic === 'string' ? raw.topic : DEFAULT_MEETING_SETTINGS.topic,
          zoomUrl: typeof raw.zoomUrl === 'string' ? raw.zoomUrl : DEFAULT_MEETING_SETTINGS.zoomUrl,
          meetingId: typeof raw.meetingId === 'string' ? raw.meetingId : DEFAULT_MEETING_SETTINGS.meetingId,
          passcode: typeof raw.passcode === 'string' ? raw.passcode : DEFAULT_MEETING_SETTINGS.passcode,
          zoomAccountId: typeof raw.zoomAccountId === 'string' ? raw.zoomAccountId : '',
          zoomClientId: typeof raw.zoomClientId === 'string' ? raw.zoomClientId : '',
          zoomWebhookSecret: typeof raw.zoomWebhookSecret === 'string' ? raw.zoomWebhookSecret : '',
          zoomClientSecretConfigured: Boolean(raw.zoomClientSecretConfigured),
          lastSyncedAt: parseTimestamp(raw.lastSyncedAt),
          syncStatus: ['success', 'error', 'idle', 'warning'].includes(raw.syncStatus) ? raw.syncStatus : 'idle',
          lastSyncError: typeof raw.lastSyncError === 'string' ? raw.lastSyncError : null,
          passcodeWarning: Boolean(raw.passcodeWarning),
          updatedAt: parseTimestamp(raw.updatedAt),
        },
      });
    },
    (error) => {
      console.error('Firestore listener error on', MEETING_PATH, error);
      onError(
        'Meeting details are temporarily unavailable. Please verify your connection and retry.'
      );
    }
  );
}

export async function saveMeetingSettings(input: MeetingInput): Promise<MeetingSettings> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Administrator authentication is required to update meeting details.');
  }

  // Client-side validation before network call
  const localValidation = validateMeetingInput(input);
  if (!localValidation.valid) {
    const firstError = Object.values(localValidation.errors)[0] || 'Invalid meeting input.';
    throw new Error(firstError);
  }

  // Server-side validation, sanitization, and token verification
  const idToken = await currentUser.getIdToken();
  const validateResponse = await fetch('/api/admin/validate-meeting', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(localValidation.sanitized),
  });

  const validateJson = (await validateResponse.json().catch(() => ({}))) as {
    error?: string;
    sanitized?: MeetingInput;
  };

  if (!validateResponse.ok || !validateJson.sanitized) {
    throw new Error(validateJson.error || 'Server validation rejected the meeting details.');
  }

  const sanitized = validateJson.sanitized;
  const docRef = doc(db, MEETING_COLLECTION, MEETING_DOC_ID);

  try {
    await setDoc(docRef, {
      topic: sanitized.topic,
      zoomUrl: sanitized.zoomUrl,
      meetingId: sanitized.meetingId,
      passcode: sanitized.passcode,
      updatedAt: serverTimestamp(),
    });

    const updatedSnap = await getDoc(docRef);
    const updatedData = updatedSnap.data();

    return {
      topic: sanitized.topic,
      zoomUrl: sanitized.zoomUrl,
      meetingId: sanitized.meetingId,
      passcode: sanitized.passcode,
      updatedAt: parseTimestamp(updatedData?.updatedAt) ?? new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, MEETING_PATH);
  }
}

export async function initializeDefaultMeetingIfMissing(): Promise<boolean> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Administrator authentication is required.');
  }

  const docRef = doc(db, MEETING_COLLECTION, MEETING_DOC_ID);
  try {
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      return false;
    }

    await saveMeetingSettings({
      topic: DEFAULT_MEETING_SETTINGS.topic,
      zoomUrl: DEFAULT_MEETING_SETTINGS.zoomUrl,
      meetingId: DEFAULT_MEETING_SETTINGS.meetingId,
      passcode: DEFAULT_MEETING_SETTINGS.passcode,
    });
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('{')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, MEETING_PATH);
  }
}

export async function getZoomAdminSettings() {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Authentication required.');
  const token = await currentUser.getIdToken();
  const res = await fetch('/api/admin/zoom/settings', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('Failed to fetch Zoom settings.');
  return await res.json();
}

export async function saveZoomAdminSettings(settings: {
  zoomAccountId: string;
  zoomClientId: string;
  zoomClientSecret?: string;
  zoomWebhookSecret: string;
}) {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Authentication required.');
  const token = await currentUser.getIdToken();
  const res = await fetch('/api/admin/zoom/settings', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(settings),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Failed to save Zoom settings.');
  return data;
}

export async function testZoomAdminConnection() {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Authentication required.');
  const token = await currentUser.getIdToken();
  const res = await fetch('/api/admin/zoom/test', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Zoom connection test failed.');
  return data;
}

export async function triggerZoomAdminSync() {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Authentication required.');
  const token = await currentUser.getIdToken();
  const res = await fetch('/api/admin/zoom/sync', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Zoom synchronization failed.');
  return data;
}

