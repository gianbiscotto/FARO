# Intent dell'Epica: Autenticazione (`autenticazione`)

## 1. Obiettivo dell'Epica
Fornire un sistema di autenticazione sicuro, affidabile e conforme alla privacy (GDPR) che consenta agli utenti di registrarsi, verificare la propria identità e accedere alla piattaforma Faro con privilegi differenziati in base al proprio ruolo.

L'epica è considerata **completa** quando:
- Un cittadino può registrarsi tramite email/password (con verifica dell'indirizzo via link/token temporaneo) oppure tramite Google SSO (OAuth 2.0 Authorization Code Flow).
- Un utente registrato può autenticarsi in modo sicuro, ricevendo una sessione autenticata via cookie HTTP-only protetto: i cittadini tramite email e password o account Google, gli operatori comunali esclusivamente tramite email e password (il Google SSO è riservato al ruolo `citizen`).
- Un operatore comunale (pre-creato via script di provisioning amministrativo CLI) può completare il primo accesso con password temporanea ed effettuare l'aggiornamento obbligatorio della password prima di accedere alle funzioni riservate.
- Viene garantito il corretto controllo degli accessi e l'isolamento dei ruoli, impedendo l'accesso alle funzionalità protette agli utenti non autenticati o non verificati.

---

## 2. Riferimenti Normativi e Requisiti di Progetto

- **Requisiti Funzionali**:
  - `RF2` — *Accesso al sistema*: autenticazione per cittadini e operatori con email/password o Google; autorizzazione basata sui ruoli; accesso pubblico garantito per pianificazione, confronto percorsi e consultazione segnalazioni; negazione dell'accesso alle aree riservate se l'identità non è verificata.
  - `RF3` — *Registrazione e gestione del profilo utente*: creazione dell'account senza duplicati di email o nickname; validazione formati.
- **Requisiti Non Funzionali**:
  - `RNF5` — *Privacy e protezione dei dati*: conformità al GDPR, minimizzazione dei dati raccolti e protezione dell'anonimato.
  - `RNF6` — *Lingua e localizzazione*: supporto multilingua (IT, EN, DE) per messaggi di errore, conferme e comunicazioni email.
  - `RNF8` — *Compatibilità e responsive*: schermate di login e registrazione accessibili da dispositivi mobili a partire da 360px di larghezza.
  - `RNF9` — *Accessibilità*: conformità WCAG 2.1 livello AA per i moduli di autenticazione.
  - `RNF12` — *Feedback ed errori*: messaggi di errore chiari e localizzati senza esposizione di dettagli sensibili (user enumeration prevention).
  - `RNF13` — *Sicurezza e controllo degli accessi*: hashing crittografico sicuro delle password (es. Argon2id o bcrypt con salt dedicato), token JWT firmati con `JWT_SECRET`, cookie `httpOnly`, `secure`, `sameSite=strict`, rate limiting su endpoint sensibili.
- **Use Case collegati**:
  - `UC1` — Registrarsi all'applicazione
  - `UC2` — Accedere all'applicazione
- **User Story incluse**:
  - `US-01` — Registrazione utente tramite email/password o Google (`RF3`, `UC1`, SP: 2)
  - `US-02` — Autenticazione e login con ruoli (`RF2`, `UC2`, SP: 2)

---

## 3. Attori e Ruoli

| Ruolo / Attore | Descrizione e Privilegi nell'Epica |
|---|---|
| **Utente non registrato** | Può visualizzare la form di registrazione/accesso, richiedere la creazione di un account cittadino o avviare il login con Google. Può usare le funzioni pubbliche di navigazione senza autenticarsi. |
| **Utente registrato (Cittadino)** | Utente con account confermato. Accede alle aree personali (NoGoZone, Tandem, pubblicazione e valutazione segnalazioni). |
| **Operatore comunale** | Utente con ruolo amministrativo/moderatore pre-creato dal sistema via CLI. Accede alla dashboard aggregata e alla moderazione segnalazioni. Al primo accesso deve cambiare la password temporanea fornita. |
| **Provider Esterno (Google Identity)** | Provider OAuth 2.0 / OpenID Connect utilizzato per autenticazione federata. |

---

## 4. Scope dell'Epica

### In Scope
1. **Registrazione Cittadino (Email/Password)**:
   - Form di registrazione con nickname, email e password. Il nickname è l'identificativo pubblico dell'utente (mostrato accanto ai messaggi nei gruppi Tandem e nella sezione profilo): per questo è univoco.
   - Validazione robustezza password (minimo 8 caratteri, almeno una maiuscola, una minuscola, un numero e un carattere speciale tra `!@#$%^&*()_+-=[]{}|;:,.<>?`) e formato email.
   - Verifica di unicità dell'indirizzo email e del nickname.
   - Creazione dell'account in stato `pending_verification`.
   - Generazione di un token temporaneo crittografico (durata limitata, es. 24 ore) e invio link di conferma email.
   - Endpoint di validazione del token che attiva l'account in stato `active`.
2. **Registrazione e Accesso con Google (OAuth 2.0 Code Flow)**:
   - Redirect dell'utente alla pagina di consenso Google.
   - Ricezione dell'authorization code su callback backend sicura.
   - Scambio dell'authorization code con token e recupero del profilo verificato (sub Google, email verificata, nome).
   - Provisioning automatico dell'account (stato `active`, email verificata) se non già presente, o login diretto se già registrato. Se l'email è già associata a un account locale di un cittadino (`pending_verification` o `active`), il `google_id` viene collegato all'account esistente: se è `active` mantiene `auth_provider = 'local'`; se è `pending_verification` viene promosso ad `active` e le credenziali locali non verificate sono scartate (`password_hash` azzerato, `auth_provider = 'google'`) per impedire il pre-hijacking; per gli account `operator` l'accesso Google è rifiutato.
3. **Login Credenziali (Email/Password)**:
   - Autenticazione di cittadini e operatori.
   - Blocco degli account non verificati con invito a confermare l'email.
   - Gestione del primo accesso per Operatori Comunali con stato `must_change_password`, con reindirizzamento al cambio password obbligatorio.
   - Protezione da attacchi brute-force tramite rate limiting su IP ed email.
   - Messaggi di errore generici ("Credenziali non valide") per prevenire l'enumerazione degli utenti.
4. **Gestione Sessione e Token**:
   - Emissione di JWT (JSON Web Token) firmato con segreto robusto (`JWT_SECRET`).
   - Memorizzazione del token all'interno di cookie `httpOnly`, `Secure` (in prod) e `SameSite=Strict`.
   - Payload del token contenente: `sub` (identificativo utente), `role` (`citizen` | `operator`), `status`, `tokenVersion` e `scope` (`full_access` | `password_change`).
5. **Logout e Revoca Sessione**:
   - Cancellazione del cookie di sessione al logout e incremento di `token_version` a database per revocare i JWT ancora in circolazione.
6. **Provisioning Operatori Comunali (CLI)**:
   - Script Node.js dedicato (`npm run db:provision:operator`) per generare utenze operatore con flag `must_change_password=true` e password temporanea randomica. Il comando richiede `--email` e `--nickname`; il nickname segue le regole di US-01 (3–30 caratteri `[a-zA-Z0-9_-]`, univoco case-insensitive).

### Out of Scope (rimandato ad altre epiche)
- Modifica dei dati anagrafici del profilo e gestione consensi privacy GDPR (`gestione_account` — US-03, US-04).
- Flusso completo di "Password dimenticata" / Password recovery self-service via email (da gestire in backlog successivo o estensione).
- Autenticazione multi-fattore (MFA/2FA) hardware o TOTP (non richiesta nel D1 per il MVP).
- Registrazione pubblica per il ruolo Operatore (vietata da requisiti: gli operatori sono solo provisionati via CLI/amministratore).
- Google SSO per gli operatori comunali (riservato ai cittadini; vedi `us-02-accesso/spec.md` §6, punto 1).

---

## 5. Vincoli Architetturali e Tecnologici

1. **Stack Tecnologico**:
   - Backend Express 5 su Node.js 20+ LTS.
   - Database PostgreSQL 16+ (interrogato esclusivamente tramite driver `pg` e pool `pg.Pool`, Repository Pattern, no ORM).
   - Frontend con supporto a Web Components o Vue.js, fruibile senza dipendenza da client mobile nativi.
2. **Sicurezza delle Credenziali**:
   - Nessuna password in chiaro: hashing eseguito con algoritmo resistente a GPU/ASIC (bcrypt con cost factor >= 12 o Argon2id).
   - Generazione di token temporanei di verifica tramite generatori crittografici sicuri (`crypto.randomBytes`).
   - Token di verifica memorizzati a db con hash SHA-256 e scadenza esplicita (`expires_at`).
3. **Sicurezza della Sessione**:
   - Cookie HTTP-Only per azzerare il rischio di esfiltrazione del token via XSS.
   - Flag `SameSite=Strict` per prevenire attacchi CSRF su endpoint autenticati.
   - Durata del JWT: 24 ore (30 minuti per il token con `scope = password_change` del primo accesso operatore).
4. **Rate Limiting**:
   - Protezione su `/api/auth/login` (max 5 tentativi falliti per IP/email in 15 minuti), `/api/auth/register` (max 5 richieste per IP in 15 minuti) e `/api/auth/resend-verification` (max 3 richieste per email/IP in 15 minuti). Nessun blocco dell'account a database (niente lockout).

---

## 6. Flussi Principali di Dominio

```
                       [ Utente Non Registrato ]
                                  │
         ┌────────────────────────┴────────────────────────┐
         ▼                                                 ▼
[ Registrazione Form ]                           [ Login Google OAuth2 ]
  - Dati: Nickname, Email, Password                - Redirect a Google Consent
  - Validazione unicità/complessità                - Scambio Code -> Token
  - Stato: pending_verification                    - Utente creato o collegato
  - Invio email con link + token                   - Emissione JWT (Cookie httpOnly)
         │                                                 │
         ▼                                                 ▼
[ Link Conferma Email ]                          [ Accesso Cittadino OK ]
  - Token verificato e consumato
  - Stato: active
  - Redirect a schermata Login
         │
         ▼
[ Login Email / Password ]
  - Verifica credenziali + hash
  - Controllo stato account (active?)
         │
         ├─── Se Cittadino (active) ──────────────► [ Sessione Cittadino OK ]
         │
         └─── Se Operatore
                 ├── must_change_password=true ───► [ Form Cambio Password ]
                 │                                        │
                 │                                  (Aggiorna password,
                 │                                   must_change_password=false)
                 │                                        │
                 └── must_change_password=false ──► [ Sessione Operatore OK ]
```

---

## 7. Criteri di Accettazione dell'Epica (Definition of Done)

- [ ] **AC-EPIC-AUTH-01 (Registrazione Cittadino)**: Un utente può registrarsi inserendo nickname unico, email unica e password valida. Il sistema invia una email contenente un link con token di verifica temporaneo; l'account non può autenticarsi finché il link non viene visitato con successo.
- [ ] **AC-EPIC-AUTH-02 (Conferma Email)**: Cliccando sul link di verifica valido entro il periodo di validità, lo stato dell'utente passa ad `active`. Se il token è scaduto o manomesso, viene mostrato un messaggio di errore chiaro e la possibilità di richiedere un nuovo invio.
- [ ] **AC-EPIC-AUTH-03 (Google SSO OAuth2 Code Flow)**: Un cittadino può autenticarsi tramite Google. Se è la prima volta, viene creato un profilo cittadino verificato; se esiste già, viene effettuato l'accesso diretto impostando la sessione tramite cookie HTTP-only. Se l'email corrisponde a un account con ruolo `operator`, l'accesso Google è rifiutato (`operator_sso_not_allowed`) e non viene emessa alcuna sessione.
- [ ] **AC-EPIC-AUTH-04 (Autenticazione Ruoli)**: Cittadini e Operatori possono effettuare il login con email e password corrette. Tentativi con credenziali errate restituiscono un messaggio generico d'errore.
- [ ] **AC-EPIC-AUTH-05 (Primo Accesso Operatore)**: Gli operatori provisionati da CLI con password temporanea vengono intercettati al login e obbligati a impostare una nuova password conforme ai requisiti di sicurezza prima di poter accedere a qualsiasi dashboard o API di moderazione.
- [ ] **AC-EPIC-AUTH-06 (Isolamento Ruoli e Sicurezza)**: Le route protette verificano la presenza e validità del JWT nel cookie httpOnly e il ruolo dell'utente (`citizen` vs `operator`). Richieste non autorizzate rispondono con `401 Unauthorized` o `403 Forbidden`.
- [ ] **AC-EPIC-AUTH-07 (Logout)**: L'invocazione dell'endpoint di logout invalida/elimina il cookie di sessione, riportando l'utente allo stato non autenticato.
- [ ] **AC-EPIC-AUTH-08 (Test Suite)**: Copertura dei casi positivi e negativi tramite test automatici Jest e Supertest (TDD) contro database PostgreSQL di test, inclusi controlli su rate limiting, password non conformi e token scaduti.
