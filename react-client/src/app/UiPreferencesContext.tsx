import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  getStoredDemoRole,
  readStoredDensity,
  setStoredDemoRole,
  setStoredDensity,
  type DemoRole,
  type UiDensity,
} from '../shared/config/demoRoleStorage';

export interface UiPreferencesContextValue {
  density: UiDensity;
  setDensity: (density: UiDensity) => void;
  toggleDensity: () => void;
  demoRole: DemoRole;
  setDemoRole: (role: DemoRole) => void;
  toggleDemoRole: () => void;
}

const UiPreferencesContext = createContext<UiPreferencesContextValue | null>(null);

interface UiPreferencesProviderProps {
  children: ReactNode;
  initialRole?: DemoRole;
  initialDensity?: UiDensity;
}

export function UiPreferencesProvider({
  children,
  initialRole,
  initialDensity,
}: UiPreferencesProviderProps) {
  const [density, setDensityState] = useState<UiDensity>(
    () => initialDensity ?? readStoredDensity(),
  );
  const [demoRole, setDemoRoleState] = useState<DemoRole>(() => {
    const resolved = initialRole ?? getStoredDemoRole();
    setStoredDemoRole(resolved);
    return resolved;
  });

  useEffect(() => {
    setStoredDensity(density);
  }, [density]);

  useEffect(() => {
    setStoredDemoRole(demoRole);
  }, [demoRole]);

  const setDensity = useCallback((nextDensity: UiDensity) => {
    setDensityState(nextDensity);
  }, []);

  const toggleDensity = useCallback(() => {
    setDensityState((prev) => (prev === 'comfortable' ? 'compact' : 'comfortable'));
  }, []);

  const setDemoRole = useCallback((nextRole: DemoRole) => {
    setStoredDemoRole(nextRole);
    setDemoRoleState(nextRole);
  }, []);

  const toggleDemoRole = useCallback(() => {
    setDemoRoleState((prev) => {
      const next = prev === 'viewer' ? 'editor' : 'viewer';
      setStoredDemoRole(next);
      return next;
    });
  }, []);

  const value = useMemo<UiPreferencesContextValue>(
    () => ({
      density,
      setDensity,
      toggleDensity,
      demoRole,
      setDemoRole,
      toggleDemoRole,
    }),
    [density, setDensity, toggleDensity, demoRole, setDemoRole, toggleDemoRole],
  );

  return (
    <UiPreferencesContext.Provider value={value}>
      {children}
    </UiPreferencesContext.Provider>
  );
}

export function useUiPreferences(): UiPreferencesContextValue {
  const context = useContext(UiPreferencesContext);
  if (!context) {
    throw new Error('useUiPreferences викликано поза UiPreferencesProvider.');
  }
  return context;
}
