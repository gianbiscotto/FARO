# Faro — Frontend (Vue 3 + Vite)

Single Page Application di Faro. Ogni User Story aggiunge le sue viste in `src/views/`.

| Route | Vista | User Story |
|-------|-------|------------|
| `/auth/register` | `RegisterView.vue` | US-01 (AC-US01-01, 02, 03, 06) |
| `/auth/verify?token=…` | `VerifyEmailView.vue` | US-01 (AC-US01-04, 05) |
| `/auth/login` | `LoginView.vue` | US-02 (AC-US02-01 … 04, 06, 09) + errori Google di US-01 |
| `/auth/change-password` | `ChangePasswordView.vue` | US-02 (AC-US02-04, 05) — primo accesso operatore |
| `/app/map` | `MapView.vue` | pagina provvisoria (pubblica): saluto + "Esci" se si è entrati, altrimenti "Accedi" |
| `/app/admin` | `AdminView.vue` | pagina provvisoria dell'operatore (solo `role = operator`) |

Le route `/auth/verify`, `/auth/login` e `/app/map` sono quelle usate dal backend nei link email e nei redirect: non rinominarle.

## Sessione (US-02)

- Il token è nel cookie HTTP-only `auth_token`: JavaScript non lo legge, il browser lo manda da solo (`credentials: 'include'` in `src/api/auth.js`).
- `src/session.js` tiene chi è entrato (`session.user`) chiedendolo al server con `GET /api/auth/me` alla prima apertura dell'app.
- `src/router/index.js` controlla ogni cambio pagina (`beforeEach`):
  - operatore con password temporanea (`403 PASSWORD_CHANGE_REQUIRED`) → sempre `/auth/change-password`;
  - utente già entrato su login/registrazione → la sua home (`/app/map` cittadino, `/app/admin` operatore);
  - `/app/admin` senza sessione → login (`?redirect=`), con ruolo cittadino → `/app/map`.
- "Esci" chiama `POST /api/auth/logout` (AC-US02-08).

Per provare l'operatore in locale: `npm run db:provision:operator -- --email operatore@comune.trento.it --nickname operatore_tn` nella root (stampa la password temporanea).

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
