import { createRouter, createWebHistory } from 'vue-router'
import { session, loadSession, homeFor } from '@/session.js'

// Le route /auth/verify, /auth/login, /app/map e /profile/confirm-email sono quelle usate dal backend
// nei link e nei redirect (FRONTEND_URL + percorso): non vanno rinominate.
//
// meta usati dal controllo prima di ogni cambio pagina (router.beforeEach, sotto):
//   guestOnly: true    -> solo per chi NON è entrato (login, registrazione)
//   auth: true         -> solo per chi è entrato, con qualsiasi ruolo (AC-US03-01)
//   role: 'operator'   -> solo per gli operatori comunali (AC-US02-07)
// meta usati da App.vue per l'impaginazione:
//   nav: true          -> mostra la barra di navigazione in basso
//   plain: true        -> senza titolo "Faro" e senza barra in alto (la pagina ha già lingua e accessibilità)
const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      // Come nel D1 (UC5-UC10) la mappa è consultabile anche senza account
      path: '/',
      redirect: '/app/map'
    },
    {
      // US-01: registrazione con email/password o Google (AC-US01-01 … 03, 06)
      path: '/auth/register',
      name: 'register',
      component: () => import('../views/RegisterView.vue'),
      meta: { guestOnly: true }
    },
    {
      // US-01: link ricevuto via email -> /auth/verify?token=... (AC-US01-04, 05)
      path: '/auth/verify',
      name: 'verify-email',
      component: () => import('../views/VerifyEmailView.vue')
    },
    {
      // US-02: accesso con email e password o Google (AC-US02-01 … 04, 06, 09)
      // È anche la destinazione dei redirect di errore di Google (?error=...)
      path: '/auth/login',
      name: 'login',
      component: () => import('../views/LoginView.vue'),
      meta: { guestOnly: true }
    },
    {
      // US-02: cambio password obbligatorio dell'operatore al primo accesso (AC-US02-04, 05)
      path: '/auth/change-password',
      name: 'change-password',
      component: () => import('../views/ChangePasswordView.vue')
    },
    {
      // Pagina provvisoria del cittadino (e degli anonimi): la mappa arriva con US-05
      path: '/app/map',
      name: 'map',
      component: () => import('../views/MapView.vue'),
      meta: { nav: true }
    },
    {
      // US-03: profilo, lingua, cambio email, eliminazione account (AC-US03-01 … 04, 06, 07)
      path: '/app/profile',
      name: 'profile',
      component: () => import('../views/ProfileView.vue'),
      meta: { auth: true, nav: true, plain: true }
    },
    {
      // US-03: link ricevuto via email -> /profile/confirm-email?token=... (AC-US03-05)
      // Pubblica: il link si può aprire anche da un dispositivo in cui non si è entrati
      path: '/profile/confirm-email',
      name: 'confirm-email',
      component: () => import('../views/ConfirmEmailView.vue')
    },
    {
      // Pagina provvisoria dell'operatore: l'area del Comune arriva con le US di moderazione
      path: '/app/admin',
      name: 'admin',
      component: () => import('../views/AdminView.vue'),
      meta: { role: 'operator', nav: true }
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/'
    }
  ]
})

router.beforeEach(async (to) => {
  // Alla prima apertura dell'app chiediamo al server se c'è già una sessione (GET /api/auth/me)
  if (!session.checked) await loadSession()

  // AC-US02-04: con la password temporanea si può solo cambiare password
  if (session.mustChangePassword) {
    return to.name === 'change-password' ? true : { name: 'change-password' }
  }
  if (to.name === 'change-password') {
    // Senza obbligo di cambio password questa pagina non serve (è solo per il primo accesso)
    return session.user ? homeFor(session.user) : { name: 'login' }
  }

  // Chi è già entrato non deve rivedere login e registrazione
  if (to.meta.guestOnly && session.user) return homeFor(session.user)

  // Pagine riservate: senza sessione -> login, ruolo sbagliato -> la propria home
  if ((to.meta.auth || to.meta.role) && !session.user) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }
  if (to.meta.role && session.user.role !== to.meta.role) return homeFor(session.user)

  return true
})

export default router
