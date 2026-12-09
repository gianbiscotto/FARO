<script setup>
import { RouterView } from 'vue-router'
</script>

<template>
  <div class="page aurora-bg">
    <header class="brand">
      <span class="badge"><i class="fa-solid fa-shield-halved" aria-hidden="true"></i> Navigazione Pedonale Sicura</span>
      <span class="brand-title">Faro</span>
      <span class="brand-tagline">Cammina sicuro, scegli il percorso giusto.</span>
    </header>
    <main>
      <RouterView />
    </main>
  </div>
</template>

<style>
@import '@/assets/base.css';
</style>
