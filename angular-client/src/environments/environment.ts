export interface AppEnvironment {
  production: boolean;
  apiBaseUrl: string;
}

export const environment: AppEnvironment = {
  production: false,
  apiBaseUrl: 'http://127.0.0.1:4000/api',
};
