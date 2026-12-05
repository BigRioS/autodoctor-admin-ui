# AutoDoctor Admin

Admin panel for AutoDoctor (FRD 6): inbox, application card, review decisions.
React 19 + TypeScript 7, Vite, Tailwind 4, shadcn/ui (Base UI), TanStack Query, React Router.

## Run locally

Requires Node.js 26 LTS and the AutoDoctor API running with its **Development** profile (`http://localhost:5218`).

```bash
npm install          # first time only
npm run dev          # http://localhost:5173
```

The dev server proxies `/api` to the API, so the browser talks to one origin and no CORS setup is needed.
Ports live in `.env.development`: `VITE_PORT` (panel) and `VITE_API_PROXY_TARGET` (API).
A build served from another domain sets `VITE_API_URL` and adds that origin to the API's `Cors:Origins`.

## API types

`src/api/schema.d.ts` is generated from the API's OpenAPI document. Regenerate it whenever the API changes
(the API must be running):

```bash
npm run gen:api
```

The generator runs with its own TypeScript 5 through `npx`, because it relies on the TypeScript 5 JS API
while the project itself builds with TypeScript 7.

## Admin accounts

Accounts are created directly in the database (FR-49). Hash a password with the API:

```bash
dotnet run --project ../AutoDoctor/API -- hash-password "<password>"
```

and insert it into `usr.admins.password_hash`.
