import React, { createContext, useContext, useState, useEffect } from 'react';
import type { User, UserRole, UserPreferences } from '../types';
import { api } from '../services/api';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password?: string) => Promise<User>;
  register: (name: string, email: string, password?: string, phone?: string) => Promise<User>;
  logout: () => void;
  refreshProfile: () => Promise<void>;
  updateProfile: (updates: {
    name?: string;
    phone?: string;
    department?: string;
    wardZone?: string;
    profileImage?: string;
  }) => Promise<void>;
  updatePreferences: (prefs: Partial<UserPreferences>) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  uploadAvatar: (file: File) => Promise<void>;
  deactivateAccount: (password: string) => Promise<void>;
  switchDemoRole: (role: UserRole) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  // Restore authenticated session on initial load
  useEffect(() => {
    let isMounted = true;

    async function checkAuth() {
      try {
        const profile = await api.getProfile();
        if (isMounted && profile) {
          setUser(profile);
        }
      } catch (err) {
        console.warn('[AuthContext] Session restore notice:', err);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    checkAuth();

    return () => {
      isMounted = false;
    };
  }, []);

  const login = async (email: string, password = ''): Promise<User> => {
    const loggedUser = await api.login(email, password);
    setUser(loggedUser);
    return loggedUser;
  };

  const register = async (name: string, email: string, password = '', phone = ''): Promise<User> => {
    const newUser = await api.register(name, email, password, phone);
    setUser(newUser);
    return newUser;
  };

  const logout = () => {
    api.logout();
    setUser(null);
  };

  const refreshProfile = async () => {
    const profile = await api.getProfile();
    if (profile) {
      setUser(profile);
    }
  };

  const updateProfile = async (updates: {
    name?: string;
    phone?: string;
    department?: string;
    wardZone?: string;
    profileImage?: string;
  }) => {
    if (!user) return;
    try {
      const updated = await api.updateProfile({
        fullName: updates.name,
        phone: updates.phone,
        department: updates.department,
        wardZone: updates.wardZone,
        profileImage: updates.profileImage,
      });
      setUser((prev) => ({
        ...updated,
        reportsSubmitted: prev?.reportsSubmitted,
        reportsResolved: prev?.reportsResolved,
      }));
    } catch (err) {
      console.error('[AuthContext] Failed to update profile:', err);
      throw err;
    }
  };

  const updatePreferences = async (prefs: Partial<UserPreferences>) => {
    if (!user) return;
    try {
      const updated = await api.updatePreferences(prefs);
      setUser((prev) => ({
        ...updated,
        reportsSubmitted: prev?.reportsSubmitted,
        reportsResolved: prev?.reportsResolved,
      }));
    } catch (err) {
      console.error('[AuthContext] Failed to update preferences:', err);
      throw err;
    }
  };

  const changePassword = async (currentPassword: string, newPassword: string) => {
    await api.changePassword(currentPassword, newPassword);
  };

  const uploadAvatar = async (file: File) => {
    if (!user) return;
    const updated = await api.uploadAvatar(file);
    setUser((prev) => ({
      ...updated,
      reportsSubmitted: prev?.reportsSubmitted,
      reportsResolved: prev?.reportsResolved,
    }));
  };

  const deactivateAccount = async (password: string) => {
    await api.deactivateAccount(password);
    setUser(null);
  };

  const switchDemoRole = async (role: UserRole) => {
    const demoCredentials: Record<UserRole, { email: string; pass: string }> = {
      citizen: { email: 'citizen@ecova.org', pass: 'Citizen@123' },
      authority: { email: 'authority@ecova.org', pass: 'Authority@123' },
      admin: { email: 'admin@ecova.org', pass: 'Admin@123' },
    };

    const creds = demoCredentials[role];
    if (creds) {
      const logged = await api.login(creds.email, creds.pass);
      setUser(logged);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: !!user,
        login,
        register,
        logout,
        refreshProfile,
        updateProfile,
        updatePreferences,
        changePassword,
        uploadAvatar,
        deactivateAccount,
        switchDemoRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

// oxlint-disable-next-line react/only-export-components
export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
