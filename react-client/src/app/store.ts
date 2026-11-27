import { configureStore } from '@reduxjs/toolkit';
import { shopApi } from '../shared/api/shopApi';
import { shortlistReducer } from '../features/shortlist/shortlistSlice';

export function createAppStore(preloadedShortlistIds?: string[]) {
  return configureStore({
    reducer: {
      shortlist: shortlistReducer,
      [shopApi.reducerPath]: shopApi.reducer,
    },
    preloadedState: preloadedShortlistIds
      ? { shortlist: { ids: preloadedShortlistIds } }
      : undefined,
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(shopApi.middleware),
  });
}

export const store = createAppStore();

export type AppStore = ReturnType<typeof createAppStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
