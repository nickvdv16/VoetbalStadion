<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AnswerControl from './AnswerControl.vue'
import {
  acquireQuestionAssets,
  releaseQuestionAssetPins,
} from '../three/question-asset-manager.js'
import { mountFifthQuestionScene } from '../three/fifth-question-scene.js'

const props = defineProps({
  questionId: {
    type: String,
    required: true,
  },
  initialAnswer: {
    type: Number,
    default: 0,
  },
  hasNextQuestion: {
    type: Boolean,
    default: false,
  },
  submissionPending: {
    type: Boolean,
    default: false,
  },
})
const emit = defineEmits(['submit'])

const sceneViewport = ref(null)
const answer = ref(props.initialAnswer)
const isSubmitting = ref(false)
const sceneLoading = ref(true)
const sceneError = ref('')
let sceneController
let sceneAssetLease
let assetLoadController
let sceneLoadAttempt = 0
let componentUnmounted = false
let previousBodyOverflowY
let previousDocumentOverflowX
let previousDocumentOverflowY

watch(answer, (value) => {
  sceneController?.setAnswer(value)
}, { flush: 'sync' })

function submitAnswer() {
  if (isSubmitting.value || props.submissionPending) return

  isSubmitting.value = true
  emit('submit', props.questionId, answer.value)
}

async function loadQuestionScene() {
  const attempt = ++sceneLoadAttempt
  const loadController = new AbortController()
  assetLoadController = loadController
  sceneLoading.value = true
  sceneError.value = ''

  let assetLease
  try {
    assetLease = await acquireQuestionAssets(props.questionId, {
      signal: loadController.signal,
    })
  } catch (error) {
    if (componentUnmounted || attempt !== sceneLoadAttempt) return

    console.error('Unable to load the fifth-question 3D assets:', error)
    sceneError.value = 'The 3D scene could not be loaded.'
    sceneLoading.value = false
    assetLoadController = undefined
    return
  }

  if (componentUnmounted || attempt !== sceneLoadAttempt) {
    assetLease.release()
    return
  }

  try {
    sceneController = mountFifthQuestionScene(
      sceneViewport.value,
      assetLease.assets,
      { initialAnswer: answer.value },
    )
    sceneAssetLease = assetLease
    assetLoadController = undefined
    sceneLoading.value = false
  } catch (error) {
    assetLease.release()
    if (componentUnmounted || attempt !== sceneLoadAttempt) return

    console.error('Unable to initialize the fifth-question 3D scene:', error)
    sceneError.value = 'The 3D scene could not be displayed.'
    sceneLoading.value = false
    assetLoadController = undefined
  }
}

onMounted(() => {
  previousBodyOverflowY = document.body.style.overflowY
  previousDocumentOverflowX = document.documentElement.style.overflowX
  previousDocumentOverflowY = document.documentElement.style.overflowY
  document.body.style.overflowY = 'hidden'
  document.documentElement.style.overflowX = 'hidden'
  document.documentElement.style.overflowY = 'hidden'
  loadQuestionScene()
})

onBeforeUnmount(() => {
  if (previousBodyOverflowY !== undefined) {
    document.body.style.overflowY = previousBodyOverflowY
  }
  if (previousDocumentOverflowX !== undefined) {
    document.documentElement.style.overflowX = previousDocumentOverflowX
  }
  if (previousDocumentOverflowY !== undefined) {
    document.documentElement.style.overflowY = previousDocumentOverflowY
  }
  componentUnmounted = true
  sceneLoadAttempt += 1
  assetLoadController?.abort()
  sceneController?.dispose()
  sceneAssetLease?.release()
  releaseQuestionAssetPins(props.questionId)
})
</script>

<template>
  <main class="fifth-question-screen">
    <section class="question-panel" aria-labelledby="question-title">
      <header class="question-header">
        <div class="question-brand" aria-label="The Other Score">
          <span class="question-brand-mark" aria-hidden="true">
            <span></span>
            <span></span>
          </span>
          <span class="question-brand-name">The Other Score</span>
        </div>
        <p class="question-progress">Question 5 of 5</p>
      </header>

      <div class="question-content">
        <h1 id="question-title">
          How many times can you fully charge a smartphone with the same emissions as one football match?
        </h1>

        <AnswerControl
          id="question-5-answer"
          v-model="answer"
          label="FULL CHARGES"
          :min="0"
          :max="30000000"
          :step="10000"
        />

        <button
          class="question-next-button"
          type="button"
          :disabled="isSubmitting || submissionPending"
          @click="submitAnswer"
        >
          View results
        </button>
      </div>
    </section>

    <section
      ref="sceneViewport"
      class="question-scene"
      aria-label="3D smartphone"
    >
      <div v-if="sceneLoading" class="scene-loading" role="status" aria-live="polite">
        <span class="scene-loading-spinner" aria-hidden="true"></span>
        <span>Loading 3D scene</span>
      </div>
      <div v-else-if="sceneError" class="scene-loading scene-loading-error" role="alert">
        <p>{{ sceneError }}</p>
        <button class="scene-loading-retry" type="button" @click="loadQuestionScene">
          Try again
        </button>
      </div>
    </section>
  </main>
</template>

<style scoped>
.fifth-question-screen {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: grid;
  grid-template-columns: minmax(420px, 42%) 1fr;
  width: 100%;
  height: 100vh;
  height: 100dvh;
  min-height: 0;
  overflow: hidden;
  background: #f4f5f2;
  color: #1d211f;
  font-family: Inter, "Helvetica Neue", Arial, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-synthesis: none;
  text-rendering: optimizeLegibility;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

.fifth-question-screen *,
.fifth-question-screen *::before,
.fifth-question-screen *::after {
  box-sizing: border-box;
}

.question-panel {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 56px 28px 56px 7vw;
  background: #f4f5f2;
}

.question-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24px;
  width: 100%;
}

.question-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.question-brand-mark {
  display: grid;
  grid-template-columns: repeat(2, 7px);
  gap: 3px;
  width: 17px;
  height: 17px;
  flex: 0 0 auto;
  align-content: center;
  transform: rotate(45deg);
}

.question-brand-mark span {
  width: 7px;
  height: 7px;
  border: 1.5px solid #1d211f;
  background: #f4f5f2;
}

.question-brand-name,
.question-progress {
  color: #747974;
  font-size: 0.72rem;
  font-weight: 760;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.question-brand-name,
.question-progress {
  white-space: nowrap;
}

.question-progress {
  margin: 3px 0 0;
  text-align: right;
}

.question-content {
  display: flex;
  flex: 1;
  flex-direction: column;
  justify-content: center;
  max-width: 520px;
  width: 100%;
  padding: 48px 0 24px;
}

.question-content h1 {
  max-width: 520px;
  margin: 0;
  color: #1d211f;
  font-family: inherit;
  font-size: clamp(2.15rem, 3vw, 3.4rem);
  font-weight: 820;
  line-height: 1.04;
  letter-spacing: -0.045em;
}

.question-next-button {
  width: 210px;
  min-height: 54px;
  margin-top: 42px;
  padding: 0 24px;
  border: 1px solid #1d211f;
  border-radius: 2px;
  background: #1d211f;
  color: #ffffff;
  font-family: inherit;
  font-size: 0.82rem;
  font-weight: 760;
  letter-spacing: 0.04em;
  box-shadow: 0 12px 28px rgb(29 33 31 / 12%);
  cursor: pointer;
}

.question-next-button:disabled {
  cursor: not-allowed;
  opacity: 0.72;
}

.question-next-button:disabled {
  cursor: not-allowed;
  opacity: 0.72;
}

.question-scene {
  position: relative;
  min-width: 0;
  min-height: 0;
  background: #f4f5f2;
}

.scene-loading {
  position: absolute;
  inset: 0;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  background: rgb(244 245 242 / 88%);
  color: #747974;
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-align: center;
  text-transform: uppercase;
}

.scene-loading-spinner {
  width: 22px;
  height: 22px;
  border: 2px solid #dfe1dc;
  border-top-color: #1d211f;
  border-radius: 50%;
  animation: scene-loading-spin 0.9s linear infinite;
}

.scene-loading-error p {
  max-width: 260px;
  margin: 0;
  line-height: 1.6;
}

.scene-loading-retry {
  min-height: 42px;
  padding: 0 18px;
  border: 1px solid #1d211f;
  border-radius: 2px;
  background: #1d211f;
  color: #ffffff;
  font-size: 0.75rem;
  font-weight: 760;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  cursor: pointer;
}

@keyframes scene-loading-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .scene-loading-spinner {
    animation-duration: 1.8s;
  }
}

@media (min-width: 901px) and (max-height: 720px) {
  .question-panel {
    padding-top: clamp(24px, 6vh, 44px);
    padding-bottom: clamp(24px, 6vh, 44px);
  }

  .question-content {
    padding-top: clamp(20px, 4vh, 32px);
    padding-bottom: clamp(12px, 2vh, 18px);
  }

  .question-content h1 {
    font-size: clamp(1.8rem, min(3vw, 5vh), 3.4rem);
  }

  .question-content :deep(.answer-control) {
    margin-top: clamp(24px, 5vh, 36px);
  }

  .question-next-button {
    margin-top: clamp(24px, 5vh, 36px);
  }
}

@media (max-width: 900px) {
  .fifth-question-screen {
    position: absolute;
    grid-template-columns: 1fr;
    grid-template-rows: auto minmax(280px, 42vh);
    height: auto;
    min-height: 100vh;
    overflow: visible;
  }

  .question-panel {
    min-height: 62vh;
    padding: 32px 24px 40px;
  }

  .question-content {
    max-width: 620px;
    padding: 56px 0 24px;
  }

  .question-content h1 {
    font-size: clamp(2rem, 8vw, 3.2rem);
  }

  .question-scene {
    min-height: 280px;
  }
}

@media (max-width: 520px) {
  .question-header {
    align-items: flex-start;
  }

  .question-brand-name {
    max-width: 128px;
    white-space: normal;
  }

  .question-progress {
    max-width: 80px;
  }

  .question-content {
    padding-top: 44px;
  }

  .question-content h1 {
    font-size: clamp(1.8rem, 9vw, 2.5rem);
  }

  .question-next-button {
    width: 100%;
  }
}
</style>
