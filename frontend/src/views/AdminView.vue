<script setup>
import { useRouter } from 'vue-router'
import { session, endSession } from '@/session.js'
import { t } from '@/i18n'

// Pagina provvisoria dell'operatore comunale (raggiungibile solo con role = 'operator', AC-US02-07).
// La dashboard con le segnalazioni (Area Comune, MU-Fig.10) arriva con le US di moderazione.
const router = useRouter()

async function logout() {
  await endSession()
  router.replace({ name: 'login' })
}
</script>

<template>
  <section class="card center glass-panel">
    <div class="icon-circle ok"><i class="fa-solid fa-landmark" aria-hidden="true"></i></div>
    <h1>{{ t('admin.heading') }}</h1>
    <p class="muted" role="status">{{ t('admin.text', { name: session.user?.nickname }) }}</p>
    <button type="button" class="btn btn-outline" @click="logout">
      <i class="fa-solid fa-right-from-bracket" aria-hidden="true"></i> {{ t('session.logout') }}
    </button>
  </section>
</template>
