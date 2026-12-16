<script setup>
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { session } from '@/session.js'
import { t } from '@/i18n'

// Barra di navigazione in basso (MU-Fig.3 e 4). Per ora ha solo le pagine che esistono già:
// Avvisi e Tandem si aggiungono a questa lista con le loro User Story.
const route = useRoute()

const items = computed(() => {
  const home = session.user?.role === 'operator'
    ? { name: 'admin', icon: 'fa-landmark', label: 'nav.admin' }
    : { name: 'map', icon: 'fa-map', label: 'nav.map' }
  // Chi non è entrato vede "Accedi" al posto di "Profilo"
  const account = session.user
    ? { name: 'profile', icon: 'fa-user', label: 'nav.profile' }
    : { name: 'login', icon: 'fa-right-to-bracket', label: 'nav.login' }
  return [home, account]
})

// Posizione della pagina attuale: la pillola blu scivola lì (-1 = nessuna, pillola nascosta)
const current = computed(() => items.value.findIndex(item => item.name === route.name))
</script>

<template>
  <nav class="nav-bar" :aria-label="t('nav.aria')">
    <div class="nav-track" :style="{ '--n': items.length, '--i': current }">
      <span v-if="current >= 0" class="nav-indicator" aria-hidden="true"></span>
      <!-- RouterLink aggiunge da solo aria-current="page" alla pagina attiva -->
      <RouterLink v-for="item in items" :key="item.name" :to="{ name: item.name }" class="nav-item">
        <i class="fa-solid" :class="item.icon" aria-hidden="true"></i>
        <span>{{ t(item.label) }}</span>
      </RouterLink>
    </div>
  </nav>
</template>
