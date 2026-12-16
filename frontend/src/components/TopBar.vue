<script setup>
import { ref } from 'vue'
import { lang, LANGS, setLang, t } from '@/i18n'
import { a11yOn, toggleA11y } from '@/a11y.js'

const LANG_NAMES = { it: 'Italiano', en: 'English', de: 'Deutsch' }

// Messaggio letto dagli screen reader quando si cambia modalità
const announcement = ref('')

function onToggleA11y() {
  toggleA11y()
  announcement.value = t(a11yOn.value ? 'a11y.msgOn' : 'a11y.msgOff')
}
</script>

<template>
  <div class="top-bar">
    <!-- Selettore lingua, presente su ogni schermata (RNF6) -->
    <div class="lang-switch" role="group" :aria-label="t('lang.label')">
      <button v-for="code in LANGS" :key="code" type="button" class="lang-btn"
              :lang="code" :aria-label="LANG_NAMES[code]" :aria-pressed="lang === code"
              @click="setLang(code)">
        {{ code.toUpperCase() }}
      </button>
    </div>

    <!-- Modalità alta accessibilità, disponibile in ogni momento (RNF9) -->
    <button type="button" class="a11y-toggle" :aria-pressed="a11yOn" :aria-label="t('a11y.toggle')" @click="onToggleA11y">
      <i class="fa-solid fa-universal-access" aria-hidden="true"></i>
      <span>{{ t('a11y.toggle') }}</span>
    </button>

    <p class="sr-only" role="status">{{ announcement }}</p>
  </div>
</template>
