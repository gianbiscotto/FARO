<script setup>
import { ref, onMounted } from 'vue'
import { deleteAccount } from '@/api/user.js'
import { t, errorKey } from '@/i18n'

// AC-US03-07: eliminazione dell'account (diritto all'oblio, GDPR art. 17).
// Conferma richiesta: password per gli account locali, la parola ELIMINA per gli account Google.
const props = defineProps({ isGoogle: { type: Boolean, required: true } })
const emit = defineEmits(['deleted', 'close', 'expired'])

// La parola è uguale in tutte le lingue: il server accetta solo questa
const CONFIRM_WORD = 'ELIMINA'

const dialog = ref(null)
const proof = ref('')          // password oppure parola di conferma
const errorMsgKey = ref('')
const loading = ref(false)

// showModal() blocca il resto della pagina, tiene il focus nella finestra e la chiude con Esc
onMounted(() => dialog.value.showModal())

async function submit() {
  if (props.isGoogle) errorMsgKey.value = proof.value.trim() === CONFIRM_WORD ? '' : 'profile.errWord'
  else errorMsgKey.value = proof.value.trim() ? '' : 'profile.errNoPassword'
  if (errorMsgKey.value) return

  loading.value = true
  const res = await deleteAccount(
    props.isGoogle ? { confirmationText: CONFIRM_WORD } : { currentPassword: proof.value }
  )
  loading.value = false

  if (res.ok) return emit('deleted')
  if (res.error.code === 'UNAUTHORIZED') return emit('expired')
  proof.value = ''
  errorMsgKey.value = res.error.code === 'INVALID_CREDENTIALS' ? 'profile.errPassword' : errorKey(res.error)
}
</script>

<template>
  <dialog ref="dialog" class="dialog card glass-panel" aria-labelledby="delete-title" @close="emit('close')">
    <h2 id="delete-title">{{ t('profile.deleteTitle') }}</h2>
    <p class="muted">{{ t('profile.deleteText') }}</p>

    <form novalidate @submit.prevent="submit">
      <label for="delete-proof">
        {{ isGoogle ? t('profile.deleteWord', { word: CONFIRM_WORD }) : t('profile.currentPassword') }}
      </label>
      <div class="field">
        <i class="fa-solid" :class="isGoogle ? 'fa-keyboard' : 'fa-lock'" aria-hidden="true"></i>
        <input id="delete-proof" v-model="proof" class="glass-input"
               :type="isGoogle ? 'text' : 'password'" :autocomplete="isGoogle ? 'off' : 'current-password'"
               :aria-invalid="!!errorMsgKey" aria-describedby="delete-error" />
      </div>
      <p v-if="errorMsgKey" id="delete-error" class="alert alert-error" role="alert">
        <i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i><span>{{ t(errorMsgKey) }}</span>
      </p>
      <div class="form-actions">
        <button type="button" class="btn btn-outline" @click="dialog.close()">{{ t('profile.cancel') }}</button>
        <button type="submit" class="btn btn-red" :disabled="loading">
          {{ loading ? t('profile.deleting') : t('profile.deleteConfirm') }}
        </button>
      </div>
    </form>
  </dialog>
</template>
