<script setup>
import { RouterLink, useRouter } from 'vue-router'
import { session, endSession } from '@/session.js'
import { t } from '@/i18n'

// Pagina provvisoria: la mappa vera arriva con le US della navigazione (US-05).
// È pubblica (UC5-UC10 anche per utenti non registrati): come nell'index di GallSimbo
// chi non è entrato vede "Accedi", chi è entrato vede il saluto e "Esci" (AC-US02-08).
const router = useRouter()

async function logout() {
  await endSession()
  router.replace({ name: 'login' })
}
</script>

<template>
  <section class="card center glass-panel">
    <div class="icon-circle ok"><i class="fa-solid fa-map-location-dot" aria-hidden="true"></i></div>

    <template v-if="session.user">
      <h1>{{ t('map.hello', { name: session.user.nickname }) }}</h1>
      <p class="muted" role="status">{{ t('map.text') }}</p>
      <button type="button" class="btn btn-outline" @click="logout">
        <i class="fa-solid fa-right-from-bracket" aria-hidden="true"></i> {{ t('session.logout') }}
      </button>
    </template>

    <template v-else>
      <h1>{{ t('map.heading') }}</h1>
      <p class="muted">{{ t('map.guest') }}</p>
      <RouterLink to="/auth/login" class="btn btn-blue">
        <span class="btn-dot"><i class="fa-solid fa-right-to-bracket" aria-hidden="true"></i></span>
        {{ t('login.submit') }}
      </RouterLink>
      <RouterLink to="/auth/register" class="btn btn-outline">{{ t('login.toRegister') }}</RouterLink>
    </template>
  </section>
</template>
