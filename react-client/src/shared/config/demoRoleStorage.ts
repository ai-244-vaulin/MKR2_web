export type DemoRole = 'viewer' | 'editor';
export type UiDensity = 'comfortable' | 'compact';

const DEMO_ROLE_STORAGE_KEY = 'web_mkr2_v02_demo_role';
const UI_DENSITY_STORAGE_KEY = 'web_mkr2_v02_ui_density';

let activeDemoRole: DemoRole = readInitialDemoRole();

function readInitialDemoRole(): DemoRole {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(DEMO_ROLE_STORAGE_KEY);
      if (saved === 'editor' || saved === 'viewer') {
        return saved;
      }
    }
  } catch {
    return 'viewer';
  }
  return 'viewer';
}

export function getStoredDemoRole(): DemoRole {
  return activeDemoRole;
}

export function setStoredDemoRole(role: DemoRole): void {
  activeDemoRole = role;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(DEMO_ROLE_STORAGE_KEY, role);
    }
  } catch {
    // localStorage може бути вимкнений у браузері
  }
}

export function readStoredDensity(): UiDensity {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(UI_DENSITY_STORAGE_KEY);
      if (saved === 'compact' || saved === 'comfortable') {
        return saved;
      }
    }
  } catch {
    return 'comfortable';
  }
  return 'comfortable';
}

export function setStoredDensity(density: UiDensity): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(UI_DENSITY_STORAGE_KEY, density);
    }
  } catch {
    // ігноруємо
  }
}
