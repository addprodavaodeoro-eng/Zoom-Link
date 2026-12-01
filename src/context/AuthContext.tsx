import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth } from '../config/firebase';
import {
  clearInMemoryPasswordFlag,
  fetchAdminSessionStatus,
  fetchServerSessionStatus,
  getInMemoryServerSession,
  logoutAdmin,
} from '../services/authService';

interface AuthContextValue {
  user: Pick<User, 'email'> | null;
  loading: boolean;
  isAdmin: boolean;
  mustChangePassword: boolean;
  isPasswordProvider: boolean;
  refreshSession: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Pick<User, 'email'> | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [mustChangePassword, setMustChangePassword] = useState(false);
  const [isPasswordProvider, setIsPasswordProvider] = useState(false);

  const evaluateUser = useCallback(async (firebaseUser: User | null) => {
    if (!firebaseUser) {
      const serverSession = getInMemoryServerSession();
      if (serverSession) {
        const status = await fetchServerSessionStatus();
        if (status.isAdmin) {
          setUser({ email: status.email });
          setIsAdmin(true);
          setMustChangePassword(false);
          setIsPasswordProvider(false);
          setLoading(false);
          return;
        }
      }

      setUser(null);
      setIsAdmin(false);
      setMustChangePassword(false);
      setIsPasswordProvider(false);
      setLoading(false);
      return;
    }

    try {
      const status = await fetchAdminSessionStatus(firebaseUser);
      setUser(firebaseUser);
      setIsAdmin(status.isAdmin);
      setMustChangePassword(status.mustChangePassword);
      setIsPasswordProvider(status.isPasswordProvider);
    } catch {
      setUser(firebaseUser);
      setIsAdmin(false);
      setMustChangePassword(false);
      setIsPasswordProvider(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setLoading(true);
      void evaluateUser(firebaseUser);
    });
    return () => unsubscribe();
  }, [evaluateUser]);

  const refreshSession = useCallback(async () => {
    setLoading(true);
    await evaluateUser(auth.currentUser);
  }, [evaluateUser]);

  const logout = useCallback(async () => {
    clearInMemoryPasswordFlag();
    await logoutAdmin();
    setUser(null);
    setIsAdmin(false);
    setMustChangePassword(false);
    setIsPasswordProvider(false);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAdmin,
        mustChangePassword,
        isPasswordProvider,
        refreshSession,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
