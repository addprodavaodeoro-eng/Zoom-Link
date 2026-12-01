import {
  EmailAuthProvider,
  GoogleAuthProvider,
  reauthenticateWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import { ADMINS_COLLECTION, BOOTSTRAP_ADMIN_EMAIL } from '../config/defaults';
import { validateStrongPassword } from '../utils/validation';

export interface AdminLoginResult {
  user: User | null;
  email: string;
  requiresPasswordChange: boolean;
}

export interface AdminSessionStatus {
  isAdmin: boolean;
  mustChangePassword: boolean;
  isPasswordProvider: boolean;
  email: string | null;
}

let inMemoryMustChangePassword = false;
let inMemoryServerSession: { token: string; email: string } | null = null;

export function clearInMemoryPasswordFlag(): void {
  inMemoryMustChangePassword = false;
}

export function getInMemoryServerSession(): { token: string; email: string } | null {
  return inMemoryServerSession;
}

export async function loginWithUsernameAndPassword(
  username: string,
  password: string
): Promise<AdminLoginResult> {
  const trimmedUsername = username.trim();
  if (!trimmedUsername || !password) {
    throw new Error('Please enter both username and password.');
  }

  const response = await fetch('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: trimmedUsername,
      password,
    }),
  });

  const payload = (await response.json().catch(() => ({}))) as {
    email?: string;
    requiresPasswordChange?: boolean;
    mode?: 'firebase' | 'server';
    sessionToken?: string;
    error?: string;
    code?: string;
    retryAfterSeconds?: number;
  };

  if (!response.ok || !payload.email) {
    throw new Error(payload.error || 'Invalid username or password.');
  }

  inMemoryMustChangePassword = Boolean(payload.requiresPasswordChange);

  if (payload.mode === 'server' && payload.sessionToken) {
    const verifyResp = await fetch('/api/admin/session', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${payload.sessionToken}`,
      },
    });
    if (!verifyResp.ok) {
      inMemoryServerSession = null;
      throw new Error('Invalid username or password.');
    }
    inMemoryServerSession = {
      token: payload.sessionToken,
      email: payload.email,
    };
    return {
      user: null,
      email: payload.email,
      requiresPasswordChange: false,
    };
  }

  try {
    const credential = await signInWithEmailAndPassword(auth, payload.email, password);
    inMemoryServerSession = null;
    const sessionStatus = await fetchAdminSessionStatus(credential.user);
    if (!sessionStatus.isAdmin) {
      await signOut(auth);
      throw new Error('This account is not authorized for administrator access.');
    }

    return {
      user: credential.user,
      email: payload.email,
      requiresPasswordChange: false,
    };
  } catch (error) {
    if (error instanceof Error && error.message.includes('not authorized')) {
      throw error;
    }
    throw new Error('Invalid username or password.');
  }
}

export async function loginWithGoogleAdmin(): Promise<AdminLoginResult> {
  inMemoryMustChangePassword = false;
  inMemoryServerSession = null;
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });

  const credential = await signInWithPopup(auth, provider);
  const status = await fetchAdminSessionStatus(credential.user);

  if (!status.isAdmin) {
    await signOut(auth);
    throw new Error('This Google account is not authorized for administrator access.');
  }

  return {
    user: credential.user,
    email: credential.user.email ?? BOOTSTRAP_ADMIN_EMAIL,
    requiresPasswordChange: false,
  };
}

export async function fetchServerSessionStatus(): Promise<AdminSessionStatus> {
  if (!inMemoryServerSession) {
    return {
      isAdmin: false,
      mustChangePassword: false,
      isPasswordProvider: false,
      email: null,
    };
  }

  const response = await fetch('/api/admin/session', {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${inMemoryServerSession.token}`,
    },
  });

  if (!response.ok) {
    inMemoryServerSession = null;
    return {
      isAdmin: false,
      mustChangePassword: false,
      isPasswordProvider: false,
      email: null,
    };
  }

  const data = (await response.json().catch(() => ({}))) as {
    isAdmin?: boolean;
    email?: string | null;
  };

  return {
    isAdmin: Boolean(data.isAdmin),
    mustChangePassword: false,
    isPasswordProvider: false,
    email: data.email ?? inMemoryServerSession.email,
  };
}

export async function fetchAdminSessionStatus(user: User): Promise<AdminSessionStatus> {
  const isPasswordProvider = user.providerData.some((p) => p.providerId === 'password');
  const idToken = await user.getIdToken(true);

  const response = await fetch('/api/admin/session', {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });

  if (!response.ok) {
    return {
      isAdmin: false,
      mustChangePassword: false,
      isPasswordProvider,
      email: user.email,
    };
  }

  const serverSession = (await response.json().catch(() => ({}))) as {
    isAdmin?: boolean;
    email?: string;
    emailVerified?: boolean;
  };

  let docExists = false;

  try {
    const adminRef = doc(db, ADMINS_COLLECTION, user.uid);
    const adminSnap = await getDoc(adminRef);
    if (adminSnap.exists()) {
      docExists = true;
    }
  } catch {
    // Firestore admin doc may not exist yet for bootstrapped Google admin
  }

  const isBootstrappedGoogleAdmin =
    Boolean(serverSession.isAdmin) ||
    (user.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL && user.emailVerified);

  return {
    isAdmin: docExists || isBootstrappedGoogleAdmin,
    mustChangePassword: false,
    isPasswordProvider,
    email: user.email,
  };
}

export async function changeAdminPassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error('No authenticated password-based administrator session found.');
  }

  const strength = validateStrongPassword(newPassword, [currentPassword, 'admin', 'password']);
  if (!strength.valid) {
    throw new Error(strength.errors[0]);
  }

  const credential = EmailAuthProvider.credential(user.email, currentPassword);
  await reauthenticateWithCredential(user, credential);
  await updatePassword(user, newPassword);

  const adminRef = doc(db, ADMINS_COLLECTION, user.uid);
  const existingSnap = await getDoc(adminRef).catch(() => null);

  if (existingSnap && existingSnap.exists()) {
    await updateDoc(adminRef, {
      mustChangePassword: false,
      updatedAt: serverTimestamp(),
    });
  } else {
    await setDoc(adminRef, {
      email: user.email,
      role: 'admin',
      mustChangePassword: false,
      updatedAt: serverTimestamp(),
    });
  }

  inMemoryMustChangePassword = false;
}

export async function logoutAdmin(): Promise<void> {
  inMemoryMustChangePassword = false;
  inMemoryServerSession = null;
  await signOut(auth);
}
