import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, setUnauthorizedHandler, tokenStore } from '../api/client';
import type { AuthResponse, Cart, Role, User } from '../api/types';

// ------------------------------------------------------------------ toasts

type Toast = { id: number; kind: 'success' | 'error' | 'info'; text: string };
const ToastCtx = createContext<(text: string, kind?: Toast['kind']) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((text: string, kind: Toast['kind'] = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, kind, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.kind}`}>{t.text}</div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

// ------------------------------------------------------------------ auth

const STAFF: Role[] = ['ADMIN', 'CATALOGUE_MANAGER', 'ARTWORK_OPERATOR', 'PRODUCTION_MANAGER', 'PRINT_PARTNER',
  'QC_OPERATOR', 'SUPPORT_AGENT', 'FINANCE_OPERATOR', 'SYSTEM_ADMIN'];

interface AuthState {
  user: User | null;
  ready: boolean;
  login: (identifier: string, password: string) => Promise<User>;
  register: (data: Record<string, unknown>) => Promise<User>;
  logout: () => void;
  setUser: (u: User) => void;
  has: (...roles: Role[]) => boolean;
  isStaff: boolean;
}

const AuthCtx = createContext<AuthState>(null as unknown as AuthState);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  const logout = useCallback(() => {
    tokenStore.clear();
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
    if (!tokenStore.get()) {
      setReady(true);
      return;
    }
    api.get<User>('/account/me').then(setUser).catch(() => tokenStore.clear()).finally(() => setReady(true));
  }, [logout]);

  const value = useMemo<AuthState>(() => ({
    user,
    ready,
    setUser,
    logout,
    login: async (identifier, password) => {
      const r = await api.post<AuthResponse>('/auth/login', { identifier, password });
      tokenStore.set(r.token);
      setUser(r.user);
      return r.user;
    },
    register: async (data) => {
      const r = await api.post<AuthResponse>('/auth/register', data);
      tokenStore.set(r.token);
      setUser(r.user);
      return r.user;
    },
    has: (...roles) => !!user && roles.some((r) => user.roles.includes(r)),
    isStaff: !!user && user.roles.some((r) => STAFF.includes(r)),
  }), [user, ready, logout]);

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

// ------------------------------------------------------------------ cart

interface CartState {
  cart: Cart | null;
  count: number;
  refresh: () => Promise<void>;
  setCart: (c: Cart) => void;
}
const CartCtx = createContext<CartState>({ cart: null, count: 0, refresh: async () => {}, setCart: () => {} });
export const useCart = () => useContext(CartCtx);

export function CartProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [cart, setCart] = useState<Cart | null>(null);
  const refresh = useCallback(async () => {
    if (!tokenStore.get()) {
      setCart(null);
      return;
    }
    try {
      setCart(await api.get<Cart>('/carts/me'));
    } catch {
      setCart(null);
    }
  }, []);
  useEffect(() => {
    refresh();
  }, [user, refresh]);
  return (
    <CartCtx.Provider value={{ cart, count: cart?.itemCount ?? 0, refresh, setCart }}>{children}</CartCtx.Provider>
  );
}
