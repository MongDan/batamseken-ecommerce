import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { AuthError, Session, User } from '@supabase/supabase-js';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useIdleTimeout } from '../hooks/useIdleTimeout';
import { supabase } from '../lib/supabase';
import type { Profile } from '../types/database';

interface SignUpInput {
  email: string;
  password: string;
  fullName: string;
  phone: string;
}

interface SignInResult {
  error: AuthError | null;
  profile: Profile | null;
}

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  isAdmin: boolean;
  signIn: (email: string, password: string) => Promise<SignInResult>;
  signUp: (input: SignUpInput) => Promise<{ error: AuthError | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function isAdminRole(role: string | null | undefined): boolean {
  return String(role ?? '').trim().toLowerCase() === 'admin';
}

function buildFallbackProfile(authUser: User): Profile {
  const metadata = authUser.user_metadata as
    | { full_name?: string; phone?: string; role?: string }
    | undefined;

  return {
    id: authUser.id,
    full_name:
      metadata?.full_name || authUser.email?.split('@')[0] || 'Pengguna',
    email: authUser.email ?? '',
    phone: metadata?.phone ?? null,
    role: isAdminRole(metadata?.role) ? 'admin' : 'customer',
  };
}

function normalizeProfileRow(
  row: {
    id: string;
    full_name: string | null;
    email?: string | null;
    phone?: string | null;
    role: string | null;
    created_at?: string;
  },
  authUser: User
): Profile {
  return {
    id: row.id,
    full_name:
      row.full_name || authUser.email?.split('@')[0] || 'Pengguna',
    email: row.email ?? authUser.email ?? '',
    phone: row.phone ?? null,
    role: isAdminRole(row.role) ? 'admin' : 'customer',
    created_at: row.created_at,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(false);

  const userRef = useRef<User | null>(null);
  const lastFetchedUserIdRef = useRef<string | null>(null);
  const signingInRef = useRef(false);
  const idleSigningOutRef = useRef(false);

  userRef.current = user;

  const fetchOrCreateProfile = useCallback(
    async (authUser: User): Promise<Profile> => {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, email, phone, role, created_at')
        .eq('id', authUser.id)
        .maybeSingle();

      if (data) {
        return normalizeProfileRow(data, authUser);
      }

      if (!error) {
        const metadata = authUser.user_metadata as
          | { full_name?: string; phone?: string }
          | undefined;

        const { data: inserted, error: insertError } = await supabase
          .from('profiles')
          .upsert(
            {
              id: authUser.id,
              full_name:
                metadata?.full_name ||
                authUser.email?.split('@')[0] ||
                'Pengguna',
              email: authUser.email ?? '',
              phone: metadata?.phone ?? null,
              role: 'customer',
            },
            { onConflict: 'id' }
          )
          .select('id, full_name, email, phone, role, created_at')
          .maybeSingle();

        if (!insertError && inserted) {
          return normalizeProfileRow(inserted, authUser);
        }
      }

      return buildFallbackProfile(authUser);
    },
    []
  );

  useEffect(() => {
    let active = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        const currentSession = data.session;
        const currentUser = currentSession?.user ?? null;

        if (!currentUser) {
          lastFetchedUserIdRef.current = null;
          setSession(null);
          setUser(null);
          setProfile(null);
          setProfileLoading(false);
        } else {
          setSession(currentSession);
          setUser(currentUser);
          if (lastFetchedUserIdRef.current !== currentUser.id) {
            setProfileLoading(true);
          }
        }
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;

      if (event === 'SIGNED_OUT') {
        lastFetchedUserIdRef.current = null;
        setSession(null);
        setUser(null);
        setProfile(null);
        setProfileLoading(false);
        setAuthLoading(false);
        return;
      }

      const nextUser = nextSession?.user ?? null;
      if (nextUser) {
        setSession(nextSession);
        setUser(nextUser);
        if (lastFetchedUserIdRef.current !== nextUser.id) {
          setProfileLoading(true);
        }
        setAuthLoading(false);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const userId = user?.id ?? null;

  useEffect(() => {
    const currentUser = userRef.current;
    if (!userId || !currentUser) {
      return;
    }

    if (signingInRef.current) {
      return;
    }

    if (lastFetchedUserIdRef.current === userId && profile?.id === userId) {
      setProfileLoading(false);
      return;
    }

    let active = true;
    setProfileLoading(true);

    const timerId = window.setTimeout(() => {
      void fetchOrCreateProfile(currentUser)
        .then((loadedProfile) => {
          if (!active) return;
          lastFetchedUserIdRef.current = userId;
          setProfile(loadedProfile);
        })
        .finally(() => {
          if (active) setProfileLoading(false);
        });
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(timerId);
    };
  }, [userId, profile?.id, fetchOrCreateProfile]);

  const signIn = useCallback(
    async (email: string, password: string): Promise<SignInResult> => {
      signingInRef.current = true;
      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (error || !data.user) {
          return { error, profile: null };
        }

        setSession(data.session);
        setUser(data.user);
        setAuthLoading(false);
        setProfileLoading(true);

        const loadedProfile = await fetchOrCreateProfile(data.user);
        lastFetchedUserIdRef.current = data.user.id;
        setProfile(loadedProfile);
        setProfileLoading(false);

        return { error: null, profile: loadedProfile };
      } finally {
        signingInRef.current = false;
      }
    },
    [fetchOrCreateProfile]
  );

  const signUp = useCallback(
    async ({ email, password, fullName, phone }: SignUpInput) => {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
            phone,
          },
        },
      });

      if (!error && data.user && data.session) {
        await supabase.from('profiles').upsert(
          {
            id: data.user.id,
            full_name: fullName,
            email,
            phone,
            role: 'customer',
          },
          { onConflict: 'id' }
        );
      }

      return { error };
    },
    []
  );

  const signOut = useCallback(async () => {
    lastFetchedUserIdRef.current = null;
    try {
      await supabase.auth.signOut();
    } finally {
      setSession(null);
      setUser(null);
      setProfile(null);
      setProfileLoading(false);
    }
  }, []);

  const handleIdleTimeout = useCallback(async () => {
    if (idleSigningOutRef.current) return;
    idleSigningOutRef.current = true;
    try {
      await signOut();
      toast.warning(
        'Sesi berakhir otomatis karena tidak ada aktivitas selama 15 menit.'
      );
      navigate('/login', { replace: true });
    } finally {
      idleSigningOutRef.current = false;
    }
  }, [signOut, navigate]);

  useIdleTimeout({
    enabled: Boolean(user ?? session?.user),
    timeoutMs: 15 * 60 * 1000,
    throttleMs: 1000,
    onTimeout: handleIdleTimeout,
  });

  const refreshProfile = useCallback(async () => {
    const currentUser = userRef.current;
    if (!currentUser) return;
    setProfileLoading(true);
    const loadedProfile = await fetchOrCreateProfile(currentUser);
    lastFetchedUserIdRef.current = currentUser.id;
    setProfile(loadedProfile);
    setProfileLoading(false);
  }, [fetchOrCreateProfile]);

  const combinedLoading = authLoading || profileLoading;

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        loading: combinedLoading,
        isAdmin: profile?.role === 'admin',
        signIn,
        signUp,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider.');
  }
  return context;
}