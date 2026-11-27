# Онлайн магазин (Варіант 02) — React Client

SPA-клієнт на React 19, TypeScript, React Router v7 та Redux Toolkit / RTK Query.

## Запуск

1. Запустіть локальний API для другого варіанта:
   ```bash
   node ../api/server.mjs --variant 2 --port 4000
   ```
2. Встановіть залежності та запустіть dev-сервер (`http://127.0.0.1:5173`):
   ```bash
   npm ci
   npm run dev
   ```

## Основні команди

- `npm run dev` — запуск сервера розробки Vite
- `npm test` — одноразовий прогін тестів Vitest
- `npm run build` — перевірка типів (`tsc -b`) і production-збірка

Базова адреса API задається через `VITE_API_BASE_URL` (див. `.env.example`) і зчитується у `src/shared/config/apiConfig.ts`.
