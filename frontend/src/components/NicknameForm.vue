<script setup>
import { ref, onMounted } from 'vue'
import { updateProfile } from '@/api/user.js'
import { nicknameError } from '@/validators.js'
import { t, errorKey } from '@/i18n'

// AC-US03-02: modifica del nickname.
const props = defineProps({ nickname: { type: String, required: true } })
const emit = defineEmits(['saved', 'cancel', 'expired'])

const nickname = ref(props.nickname)
const errorMsgKey = ref('')
const loading = ref(false)
const input = ref(null)

// RNF9 (tastiera): all'apertura il focus va nel campo, così si scrive subito
onMounted(() => input.value.focus())

async function save() {
  const value = nickname.value.trim()
  errorMsgKey.value = nicknameError(value)
  if (errorMsgKey.value) return
  if (value === props.nickname) return emit('cancel')   // niente da salvare

  loading.value = true
  const res = await updateProfile({ nickname: value })
  loading.value = false

  if (res.ok) return emit('saved', res.data.user)
  if (res.error.code === 'UNAUTHORIZED') return emit('expired')
  // 409 NICKNAME_ALREADY_EXISTS, 400 VALIDATION_ERROR (formato), rete…
  errorMsgKey.value = res.error.code === 'VALIDATION_ERROR' ? 'reg.errNick' : errorKey(res.error)
}
</script>

<template>
  <!-- Esc chiude il modulo come "Annulla" -->
  <form novalidate @submit.prevent="save" @keydown.esc="emit('cancel')">
    <label for="profile-nickname">{{ t('profile.newNick') }}</label>
    <div class="field">
      <i class="fa-regular fa-user" aria-hidden="true"></i>
      <input id="profile-nickname" ref="input" v-model="nickname" class="glass-input" type="text" maxlength="30"
             autocomplete="username" autocapitalize="none" spellcheck="false"
             :aria-invalid="!!errorMsgKey" aria-describedby="nickname-error" />
    </div>
    <p v-if="errorMsgKey" id="nickname-error" class="alert alert-error" role="alert">
      <i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i><span>{{ t(errorMsgKey) }}</span>
    </p>
    <div class="form-actions">
      <button type="button" class="btn btn-outline" @click="emit('cancel')">{{ t('profile.cancel') }}</button>
      <button type="submit" class="btn btn-blue" :disabled="loading">
        {{ loading ? t('profile.saving') : t('profile.save') }}
      </button>
    </div>
  </form>
</template>
