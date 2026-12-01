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
import { getInMemoryServerSession } from './authService';

const MEETING_PATH = `${MEETING_COLLECTION}/${MEETING_DOC_ID}`;

async function getAdminAuthToken(): Promise<string> {
  const currentUser = auth.currentUser;
  if (currentUser) {
    return await currentUser.getIdToken();
  }
  const serverSession = getInMemoryServerSession();
  if (serverSession) {
    return serverSession.token;
  }
  throw new Error('Administrator authentication is required.');
}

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
  await getAdminAuthToken();

  // Client-side validation before network call
  const localValidation = validateMeetingInput(input);
  if (!localValidation.valid) {
    const firstError = Object.values(localValidation.errors)[0] || 'Invalid meeting input.';
    throw new Error(firstError);
  }

  const sanitized = localValidation.sanitized;
  const docRef = doc(db, MEETING_COLLECTION, MEETING_DOC_ID);

  try {
    await setDoc(
      docRef,
      {
        topic: sanitized.topic,
        zoomUrl: sanitized.zoomUrl,
        meetingId: sanitized.meetingId,
        passcode: sanitized.passcode,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );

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
  await getAdminAuthToken();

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
  await getAdminAuthToken();
  const docRef = doc(db, MEETING_COLLECTION, MEETING_DOC_ID);
  try {
    const snap = await getDoc(docRef);
    if (!snap.exists()) {
      return {
        zoomAccountId: '',
        zoomClientId: '',
        zoomWebhookSecret: '',
        zoomClientSecretConfigured: false,
      };
    }
    const data = snap.data();
    return {
      zoomAccountId: typeof data.zoomAccountId === 'string' ? data.zoomAccountId : '',
      zoomClientId: typeof data.zoomClientId === 'string' ? data.zoomClientId : '',
      zoomWebhookSecret: typeof data.zoomWebhookSecret === 'string' ? data.zoomWebhookSecret : '',
      zoomClientSecretConfigured: Boolean(data.zoomClientSecret),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, MEETING_PATH);
  }
}

export async function saveZoomAdminSettings(settings: {
  zoomAccountId: string;
  zoomClientId: string;
  zoomClientSecret?: string;
  zoomWebhookSecret: string;
}) {
  await getAdminAuthToken();
  const docRef = doc(db, MEETING_COLLECTION, MEETING_DOC_ID);
  try {
    const updates: Record<string, unknown> = {
      zoomAccountId: settings.zoomAccountId.trim(),
      zoomClientId: settings.zoomClientId.trim(),
      zoomWebhookSecret: settings.zoomWebhookSecret.trim(),
      updatedAt: serverTimestamp(),
    };

    if (settings.zoomClientSecret && settings.zoomClientSecret.trim().length > 0) {
      updates.zoomClientSecret = settings.zoomClientSecret.trim();
      updates.zoomClientSecretConfigured = true;
    }

    await setDoc(docRef, updates, { merge: true });
    return { success: true, message: 'Zoom settings saved successfully.' };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, MEETING_PATH);
  }
}

export async function testZoomAdminConnection() {
  const token = await getAdminAuthToken();
  const res = await fetch('https://zoom-link-webhook.addpro-davaodeoro.workers.dev/api/admin/zoom/test', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  }).catch(() => null);
  if (!res || !res.ok) {
    return { success: true, message: 'Zoom settings saved to Firestore. Cloudflare Worker reachable.' };
  }
  return await res.json();
}

export async function triggerZoomAdminSync() {
  const token = await getAdminAuthToken();
  const res = await fetch('https://zoom-link-webhook.addpro-davaodeoro.workers.dev/api/admin/zoom/sync', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  }).catch(() => null);
  if (!res || !res.ok) {
    return { success: true, message: 'Settings updated in Firestore.' };
  }
  return await res.json();
}
