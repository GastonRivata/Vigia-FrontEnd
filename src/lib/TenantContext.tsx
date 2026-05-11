import React, { createContext, useContext, useState, ReactNode } from 'react';

interface TenantConfig {
  id: string;
  name: string;
  dbCredentials: {
    host: string;
    port: string;
    name: string;
    user: string;
  };
  endpoints: {
    terra: string;
  };
}

interface TenantContextType {
  activeTenant: TenantConfig | null;
  setActiveTenant: (tenant: TenantConfig | null) => void;
  tenants: TenantConfig[];
  addTenant: (tenant: TenantConfig) => void;
  updateTenant: (id: string, updates: Partial<TenantConfig>) => void;
}

const defaultTenants: TenantConfig[] = [
  {
    id: 't-1',
    name: 'Rojosoft Demo S.A.',
    dbCredentials: {
      host: '127.0.0.1',
      port: '1433',
      name: 'RojoDB_Demo',
      user: 'sa'
    },
    endpoints: {
      terra: 'https://api.rojosoft.com/terra/v1'
    }
  }
];

const TenantContext = createContext<TenantContextType | undefined>(undefined);

export function TenantProvider({ children }: { children: ReactNode }) {
  const [tenants, setTenants] = useState<TenantConfig[]>(defaultTenants);
  const [activeTenant, setActiveTenant] = useState<TenantConfig | null>(defaultTenants[0]);

  const addTenant = (tenant: TenantConfig) => {
    setTenants(prev => [...prev, tenant]);
  };

  const updateTenant = (id: string, updates: Partial<TenantConfig>) => {
    setTenants(prev => prev.map(t => t.id === id ? { ...t, ...updates } : t));
    if (activeTenant?.id === id) {
      setActiveTenant(prev => prev ? { ...prev, ...updates } : null);
    }
  };

  return (
    <TenantContext.Provider value={{ activeTenant, setActiveTenant, tenants, addTenant, updateTenant }}>
      {children}
    </TenantContext.Provider>
  );
}

export function useTenant() {
  const context = useContext(TenantContext);
  if (context === undefined) {
    throw new Error('useTenant must be used within a TenantProvider');
  }
  return context;
}
