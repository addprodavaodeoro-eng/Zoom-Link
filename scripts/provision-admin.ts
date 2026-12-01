import 'dotenv/config';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import firebaseConfig from '../firebase-applet-config.json' with { type: 'json' };
import {
  ADMINS_COLLECTION,
  BOOTSTRAP_ADMIN_EMAIL,
  DEFAULT_MEETING_SETTINGS,
  MEETING_COLLECTION,
  MEETING_DOC_ID,
} from '../src/config/defaults.ts';

async function provision(): Promise<void> {
  const adminEmail = (process.env.ADMIN_EMAIL || BOOTSTRAP_ADMIN_EMAIL).trim().toLowerCase();
  const bootstrapPassword = process.env.ADMIN_BOOTSTRAP_PASSWORD;

  if (!bootstrapPassword) {
    console.error(
      'Missing ADMIN_BOOTSTRAP_PASSWORD environment variable. Set ADMIN_BOOTSTRAP_PASSWORD before running provisioning.'
    );
    process.exit(1);
  }

  const app = getApps().length
    ? getApp()
    : initializeApp({ projectId: firebaseConfig.projectId });

  const adminAuth = getAuth(app);
  const adminDb = firebaseConfig.firestoreDatabaseId
    ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
    : getFirestore(app);

  let userRecord;
  try {
    userRecord = await adminAuth.getUserByEmail(adminEmail);
    console.log(`Found existing Firebase Auth user for ${adminEmail} (uid: ${userRecord.uid}).`);
  } catch {
    userRecord = await adminAuth.createUser({
      email: adminEmail,
      password: bootstrapPassword,
      emailVerified: true,
      displayName: 'Prayer Meeting Administrator',
    });
    console.log(`Created initial Firebase Auth admin user for ${adminEmail} (uid: ${userRecord.uid}).`);
  }

  await adminAuth.setCustomUserClaims(userRecord.uid, { admin: true });

  await adminDb.collection(ADMINS_COLLECTION).doc(userRecord.uid).set(
    {
      email: adminEmail,
      role: 'admin',
      mustChangePassword: true,
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  const meetingRef = adminDb.collection(MEETING_COLLECTION).doc(MEETING_DOC_ID);
  const meetingSnap = await meetingRef.get();
  if (!meetingSnap.exists) {
    await meetingRef.set({
      topic: DEFAULT_MEETING_SETTINGS.topic,
      zoomUrl: DEFAULT_MEETING_SETTINGS.zoomUrl,
      meetingId: DEFAULT_MEETING_SETTINGS.meetingId,
      passcode: DEFAULT_MEETING_SETTINGS.passcode,
      updatedAt: FieldValue.serverTimestamp(),
    });
    console.log('Initialized /meeting_settings/main with default prayer meeting details.');
  } else {
    console.log('/meeting_settings/main already exists; leaving current values intact.');
  }

  console.log('Provisioning complete. First login will enforce a password change.');
}

provision().catch((error) => {
  console.error('Admin provisioning failed:', error);
  process.exit(1);
});
