import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  getMeApi,
  loginApi,
  LoginRequest,
  registerApi,
  RegisterRequest,
  UserProfile,
} from '../api/auth';
import {
  AUTH_UNAUTHORIZED_EVENT,
  clearStoredToken,
  getStoredToken,
  setStoredToken,
} from '../api/client';

interface AuthContextValue {
  user: UserProfile | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (payload: LoginRequest) => Promise<UserProfile>;
  register: (payload: RegisterRequest) => Promise<UserProfile>;
  logout: () => void;
  refreshUser: () => Promise<UserProfile | null>;
  setUserProfile: (profile: UserProfile) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(() => Boolean(getStoredToken()));
  const skipNextFetchRef = useRef<boolean>(false);

  const logout = useCallback(() => {
    skipNextFetchRef.current = false;
    clearStoredToken();
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => {
      skipNextFetchRef.current = false;
      setToken(null);
      setUser(null);
      setIsLoading(false);
    };

    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
    return () => {
      window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
    };
  }, []);

  useEffect(() => {
    if (!token) {
      setUser(null);
      setIsLoading(false);
      return;
    }

    if (skipNextFetchRef.current) {
      skipNextFetchRef.current = false;
      setIsLoading(false);
      return;
    }

    let isCancelled = false;
    setIsLoading(true);

    getMeApi()
      .then((profile) => {
        if (!isCancelled) {
          setUser(profile);
        }
      })
      .catch((error: unknown) => {
        if (!isCancelled) {
          const status = (error as { response?: { status?: number } })?.response?.status;
          if (status === 401 || status === 403) {
            clearStoredToken();
            setToken(null);
            setUser(null);
          }
        }
      })
      .finally(() => {
        if (!isCancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [token]);

  const login = useCallback(async (payload: LoginRequest): Promise<UserProfile> => {
    const authData = await loginApi(payload);
    skipNextFetchRef.current = true;
    setStoredToken(authData.accessToken);
    setToken(authData.accessToken);
    setUser(authData.user);
    return authData.user;
  }, []);

  const register = useCallback(async (payload: RegisterRequest): Promise<UserProfile> => {
    const authData = await registerApi(payload);
    skipNextFetchRef.current = true;
    setStoredToken(authData.accessToken);
    setToken(authData.accessToken);
    setUser(authData.user);
    return authData.user;
  }, []);

  const setUserProfile = useCallback((profile: UserProfile) => {
    setUser(profile);
  }, []);

  const refreshUser = useCallback(async (): Promise<UserProfile | null> => {
    const activeToken = getStoredToken();
    if (!activeToken) {
      setUser(null);
      return null;
    }
    try {
      const profile = await getMeApi();
      setUser(profile);
      return profile;
    } catch {
      return null;
    }
  }, []);

  const value: AuthContextValue = {
    user,
    token,
    isLoading,
    isAuthenticated: Boolean(user && token),
    login,
    register,
    logout,
    refreshUser,
    setUserProfile,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth phải được sử dụng bên trong AuthProvider.');
  }
  return context;
}
