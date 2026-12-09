<script setup>
import { RouterView } from 'vue-router'
</script>

<template>
  <div class="page">
    <header class="brand">
      <span class="brand-mark" aria-hidden="true">◉</span>
      <span>Faro</span>
      <span class="brand-tag">Navigazione pedonale sicura</span>
    </header>
    <main>
      <RouterView />
    </main>
  </div>
</template>

<style>
@import '@/assets/base.css';
</style>
