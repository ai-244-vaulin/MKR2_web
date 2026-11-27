import { useMemo } from 'react';
import { Provider } from 'react-redux';
import { RouterProvider } from 'react-router';
import { store } from './store';
import { createAppBrowserRouter } from './router';
import { UiPreferencesProvider } from './UiPreferencesContext';

export function App() {
  const router = useMemo(() => createAppBrowserRouter(), []);

  return (
    <Provider store={store}>
      <UiPreferencesProvider>
        <RouterProvider router={router} />
      </UiPreferencesProvider>
    </Provider>
  );
}
