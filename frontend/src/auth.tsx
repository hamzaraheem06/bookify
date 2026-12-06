// Authentication state shared across the whole app via React context.
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import * as api from './api';
import type { AuthResult } from './types';

type User = { id: number; email: string; displayName: string };

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, password: string, name: string) => Promise<void>;
  updateName: (name: string) => Promise<void>;
  logout: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function toUser(r: AuthResult): User {
  return { id: r.user_id, email: r.email, displayName: r.display_name };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // On first load, if we have a token, confirm it is still valid.
  useEffect(() => {
    if (!api.getToken()) {
      setLoading(false);
      return;
    }
    api
      .me()
      .then((r) => setUser(toUser(r)))
      .catch(() => {
        api.clearToken();
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = async (email: string, password: string) => {
    const r = await api.login(email, password);
    api.setToken(r.token);
    setUser(toUser(r));
  };

  const signup = async (email: string, password: string, name: string) => {
    const r = await api.register(email, password, name);
    api.setToken(r.token);
    setUser(toUser(r));
  };

  const updateName = async (name: string) => {
    const r = await api.updateMe(name);
    setUser((u) => (u ? { ...u, displayName: r.display_name } : u));
  };

  const logout = () => {
    api.clearToken();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, signup, updateName, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}