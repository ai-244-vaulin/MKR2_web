# Модуль 2 — Онлайн магазин (Варіант 2)

Студент: Ваулін Данило Святославович  
Група: AI-244  
Варіант: 2 (Онлайн магазин)

Проєкт складається зі спільного локального HTTP API (`Starter_API` з комплекту завдання) та двох окремих SPA-клієнтів на React і Angular, які реалізують однакову предметну логіку варіанту.

Предметні сутності у варіанті 2:

- `Category` — Категорія товару (`Побут`, `Навчання`, `Дозвілля`)
- `Resource` — Товар (`details.sku` — артикул 3..30 символів, унікальний без урахування регістру; `details.brand` — бренд 1..60 символів)
- `Request` — Заявка на один товар (одиниця: одиниця товару)

У варіанті 2 `meta.dateField = null`, тому фільтри за датами (`dateFrom`, `dateTo`, `sort=dateAsc`) не використовуються.

## Структура проєкту

- `api/` — навчальний локальний сервер (`Starter_API`, без зовнішніх npm-пакетів)
- `react-client/` — клієнт на React + TypeScript + Vite + React Router + Redux Toolkit / RTK Query
- `angular-client/` — клієнт на Angular + TypeScript + Signals / RxJS + Reactive Forms
- `docs/` — заповнені матеріали перевірок (`CHECKLIST_UA.txt`, `DECISIONS_UA.txt`, `AI_USE_UA.txt`)

## Використані версії

- Node.js: `v24.22.3`, npm: `11.19.1`
- React клієнт: `react 19.3.1`, `react-router 7.18.7`, `@reduxjs/toolkit 2.15.0`, `vite 6.4.6`, `typescript 5.7.3`, `vitest 3.2.7`
- Angular клієнт: `@angular/core 22.3.0`, `@angular/cli 22.3.0`, `typescript 6.0.3`, `rxjs 7.8.2`, `vitest 5.1.2`
- Браузер: Google Chrome 158.0.8127.89 (перевірено на 1280px та 360px)

## Запуск (у 3 окремих терміналах)

### 1. API сервер

```bash
cd api
node server.mjs --variant 2 --port 4000
```

Сервер працює на `http://127.0.0.1:4000/api` (метадані: `http://127.0.0.1:4000/api/meta`).
Дані зберігаються тільки в оперативній пам'яті процесу до перезапуску сервера або виклику `POST /api/_demo/reset` (кнопка скидання у шапці клієнтів у режимі редактора). Перезавантаження сторінки в браузері дані не скидає.

Заголовок `X-Demo-Role: editor` використовується виключно як навчальна імітація ролі для перевірки guard та коду 403 і не є справжньою серверною авторизацією. У заявках використовуються лише тестові коди на зразок `DEMO-001`.

### 2. React клієнт

Базова адреса API задається у `react-client/src/shared/config/apiConfig.ts` (приклад змінної середовища — у `react-client/.env.example`).

```bash
cd react-client
npm ci
npm run dev
```

Відкривається на `http://127.0.0.1:5173`.

Перевірки та збірка:

```bash
npm test
npm run build
```

### 3. Angular клієнт

Базова адреса API задається у `angular-client/src/environments/environment.ts` (приклад — у `environment.example.ts`).

```bash
cd angular-client
npm ci
npm start
```

Відкривається на `http://127.0.0.1:4200`.

Перевірки та збірка:

```bash
npm test
npm run build
```
