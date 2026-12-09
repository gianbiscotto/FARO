# Faro — Frontend (Vue 3 + Vite)

Single Page Application di Faro. Ogni User Story aggiunge le sue viste in `src/views/`.

| Route | Vista | User Story |
|-------|-------|------------|
| `/auth/register` | `RegisterView.vue` | US-01 (AC-US01-01, 02, 03, 06) |
| `/auth/verify?token=…` | `VerifyEmailView.vue` | US-01 (AC-US01-04, 05) |
| `/auth/login` | `LoginView.vue` | US-01 (errori Google) — form completo in US-02 |
| `/app/map` | `MapView.vue` | pagina provvisoria dopo Google |

Le route `/auth/verify`, `/auth/login` e `/app/map` sono quelle usate dal backend nei link email e nei redirect: non rinominarle.

## Lingue e accessibilità

- **Lingue (RNF6):** italiano, inglese e tedesco. I testi stanno in `src/i18n/messages.js`; nei componenti si usa `t('chiave')`. Il selettore IT/EN/DE è in `src/components/TopBar.vue`, presente su ogni pagina, e la scelta resta salvata nel browser.
- **Accessibilità (RNF9):** pulsante "Modalità accessibile" su ogni pagina (contrasto massimo, testo più grande, niente animazioni), regole in `src/assets/accessibility.css`; link "Vai al contenuto" per la tastiera, aree di tocco da 44 px, errori annunciati agli screen reader.

## Avvio in locale

Serve il backend avviato su `http://localhost:3000` (`npm start` nella root, con `FRONTEND_URL=http://localhost:5173` nel `.env`).

```sh
cd frontend
cp .env.example .env
npm install
npm run dev        # http://localhost:5173
```

In sviluppo Vite inoltra le chiamate `/api/...` al backend (proxy in `vite.config.js`).

## Build

```sh
npm run build      # output in frontend/dist
```

## Deploy su Render (Static Site)

| Campo | Valore |
|-------|--------|
| Root Directory | `frontend` |
| Build Command | `npm install && npm run build` |
| Publish Directory | `dist` |

Redirects/Rewrites (in quest'ordine):

| Source | Destination | Action |
|--------|-------------|--------|
| `/api/*` | `https://<backend>.onrender.com/api/*` | Rewrite |
| `/*` | `/index.html` | Rewrite |

`VITE_API_HOST` resta vuoto: le chiamate `/api` passano dalla regola di rewrite, quindi frontend e API
hanno la stessa origine (niente CORS, cookie `auth_token` sul dominio del frontend).

Variabili da impostare sul servizio backend:
- `FRONTEND_URL=https://<frontend>.onrender.com`
- `GOOGLE_REDIRECT_URI=https://<frontend>.onrender.com/api/auth/google/callback`
  (da aggiungere anche tra gli URI di reindirizzamento autorizzati in Google Cloud Console)
