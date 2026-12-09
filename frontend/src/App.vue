<script setup>
import { RouterView } from 'vue-router'
import { t } from '@/i18n'
import TopBar from '@/components/TopBar.vue'
</script>

<template>
  <!-- Link "Vai al contenuto": compare solo navigando con la tastiera -->
  <a class="skip-link" href="#main-content">{{ t('a11y.skip') }}</a>

  <div class="page aurora-bg">
    <TopBar />
    <header class="brand">
      <span class="badge"><i class="fa-solid fa-shield-halved" aria-hidden="true"></i> {{ t('brand.badge') }}</span>
      <span class="brand-title">Faro</span>
      <span class="brand-tagline">{{ t('brand.tagline') }}</span>
      <span class="brand-desc">{{ t('brand.desc') }}</span>
    </header>
    <main id="main-content" tabindex="-1">
      <RouterView />
    </main>
  </div>
</template>

<style>
@import '@/assets/base.css';
@import '@/assets/accessibility.css';
</style>
