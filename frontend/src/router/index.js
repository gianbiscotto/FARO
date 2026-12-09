import { createRouter, createWebHistory } from 'vue-router'

// Le route /auth/verify, /auth/login e /app/map sono quelle usate dal backend
// nei link e nei redirect (FRONTEND_URL + percorso): non vanno rinominate.
const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      redirect: '/auth/register'
    },
    {
      // US-01: registrazione con email/password o Google (AC-US01-01 … 03, 06)
      path: '/auth/register',
      name: 'register',
      component: () => import('../views/RegisterView.vue')
    },
    {
      // US-01: link ricevuto via email -> /auth/verify?token=... (AC-US01-04, 05)
      path: '/auth/verify',
      name: 'verify-email',
      component: () => import('../views/VerifyEmailView.vue')
    },
    {
      // Destinazione dei redirect di errore di Google (?error=...).
      // Il form di login con email e password arriva con US-02.
      path: '/auth/login',
      name: 'login',
      component: () => import('../views/LoginView.vue')
    },
    {
      // Pagina provvisoria dopo l'accesso con Google: la mappa arriva con US-05
      path: '/app/map',
      name: 'map',
      component: () => import('../views/MapView.vue')
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/'
    }
  ]
})

export default router
