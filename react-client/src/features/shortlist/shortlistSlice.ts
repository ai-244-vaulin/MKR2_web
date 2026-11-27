import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export interface ShortlistState {
  ids: string[];
}

const SHORTLIST_STORAGE_KEY = 'web_mkr2_v02_shortlist_ids';

export function readStoredShortlistIds(): string[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return [];
    }
    const raw = window.localStorage.getItem(SHORTLIST_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    const uniqueIds = new Set<string>();
    for (const item of parsed) {
      if (typeof item === 'string' && item.trim().length > 0) {
        uniqueIds.add(item.trim());
      }
    }
    return [...uniqueIds];
  } catch {
    return [];
  }
}

export function writeStoredShortlistIds(ids: string[]): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(SHORTLIST_STORAGE_KEY, JSON.stringify(ids));
    }
  } catch {
    // ігноруємо помилки доступу до сховища
  }
}

const initialState: ShortlistState = {
  ids: readStoredShortlistIds(),
};

// У slice тримаємо тільки id товарів, щоб не дублювати серверні об'єкти з RTK Query
export const shortlistSlice = createSlice({
  name: 'shortlist',
  initialState,
  reducers: {
    toggleShortlist(state, action: PayloadAction<string>) {
      const id = action.payload.trim();
      if (!id) {
        return;
      }
      const existingIndex = state.ids.indexOf(id);
      if (existingIndex >= 0) {
        state.ids.splice(existingIndex, 1);
      } else {
        state.ids.push(id);
      }
    },
    removeFromShortlist(state, action: PayloadAction<string>) {
      const id = action.payload.trim();
      state.ids = state.ids.filter((item) => item !== id);
    },
    clearShortlist(state) {
      state.ids = [];
    },
    setShortlistIds(state, action: PayloadAction<string[]>) {
      const unique = new Set<string>();
      for (const rawId of action.payload) {
        if (typeof rawId === 'string' && rawId.trim().length > 0) {
          unique.add(rawId.trim());
        }
      }
      state.ids = [...unique];
    },
  },
});

export const {
  toggleShortlist,
  removeFromShortlist,
  clearShortlist,
  setShortlistIds,
} = shortlistSlice.actions;

export const shortlistReducer = shortlistSlice.reducer;

export const selectShortlistIds = (state: { shortlist: ShortlistState }): string[] =>
  state.shortlist.ids;

export const selectShortlistCount = (state: { shortlist: ShortlistState }): number =>
  state.shortlist.ids.length;

export const selectIsShortlisted = (
  state: { shortlist: ShortlistState },
  resourceId: string,
): boolean => state.shortlist.ids.includes(resourceId);
