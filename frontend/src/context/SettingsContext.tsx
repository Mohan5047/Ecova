import React, { createContext, useContext, useState, useEffect } from 'react';
import type { SystemSettings } from '../types';
import { api } from '../services/api';
import { socketService } from '../services/socket';
import { useAuth } from './AuthContext';

const DEFAULT_SETTINGS: SystemSettings = {
  platform_name: 'ECOVA Civic Response',
  support_email: 'support@ecova.gov',
  helpline_number: '1533',
  auto_assign_authorities: true,
  allow_public_registration: true,
  require_photo_evidence: true,
  max_upload_mb: 6,
  default_sla_hours: 48,
  maintenance_mode: false,
};

interface SettingsContextType {
  settings: SystemSettings;
  refreshSettings: () => Promise<void>;
}

const SettingsContext = createContext<SettingsContextType>({
  settings: DEFAULT_SETTINGS,
  refreshSettings: async () => {},
});

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SETTINGS);
  const { user } = useAuth();

  const refreshSettings = async () => {
    const publicSettings = await api.getPublicSettings();
    if (publicSettings && Object.keys(publicSettings).length > 0) {
      setSettings((prev) => ({ ...prev, ...publicSettings }));
    }
  };

  useEffect(() => {
    refreshSettings();
    const unsub = socketService.onSettingsUpdated((updated: Partial<SystemSettings>) => {
      if (updated && typeof updated === 'object') {
        setSettings((prev) => ({ ...prev, ...updated }));
      }
    });
    return () => unsub();
  }, []);

  // Apply document-level platform title & user accessibility preferences
  useEffect(() => {
    if (settings.platform_name) {
      document.title = `${settings.platform_name} — Civic & Environmental Reporting`;
    }
  }, [settings.platform_name]);

  useEffect(() => {
    const root = document.documentElement;
    if (user?.preferences?.highContrast) {
      root.setAttribute('data-high-contrast', 'true');
    } else {
      root.removeAttribute('data-high-contrast');
    }

    if (user?.preferences?.reducedMotion) {
      root.setAttribute('data-reduced-motion', 'true');
    } else {
      root.removeAttribute('data-reduced-motion');
    }
  }, [user?.preferences?.highContrast, user?.preferences?.reducedMotion]);

  return (
    <SettingsContext.Provider value={{ settings, refreshSettings }}>
      {children}
    </SettingsContext.Provider>
  );
};

// oxlint-disable-next-line react/only-export-components
export const useSettings = () => useContext(SettingsContext);
