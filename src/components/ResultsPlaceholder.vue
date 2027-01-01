<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  createCommunityAverageSync,
  createCommunityAveragesConnection,
  createCommunityRefreshHandler,
} from '../community-averages.js'
import { formatNumber } from '../number-format.js'

const props = defineProps({
  status: {
    type: String,
    required: true,
  },
  results: {
    type: Object,
    default: null,
  },
  error: {
    type: String,
    default: '',
  },
  submissionId: {
    type: String,
    default: '',
  },
  refreshResults: {
    type: Function,
    required: true,
  },
})
const emit = defineEmits(['retry-submission', 'retry-results', 'start-new-quiz'])

const resultRows = [
  { field: 'carTripsAroundTheWorld', label: 'Question 1', unit: 'Times around the world' },
  { field: 'oneWayFlightsBrusselsToNewYork', label: 'Question 2', unit: 'One-way flights' },
  { field: 'hotShowers', label: 'Question 3', unit: 'Hot showers' },
  { field: 'trees', label: 'Question 4', unit: 'Trees' },
  { field: 'fullSmartphoneCharges', label: 'Question 5', unit: 'Full charges' },
]

const isLoading = () => ['submitting', 'loading-results'].includes(props.status)
const isSubmitError = () => props.status === 'submit-error'

function formatAverage(value) {
  return formatNumber(Math.round(value))
}

const communityAverages = ref(null)
let resultsPageActive = false
let communityConnection
const communityAverageSync = createCommunityAverageSync({
  onUpdate(averages) {
    if (resultsPageActive) communityAverages.value = averages
  },
  onError(connectionError) {
    if (resultsPageActive) {
      console.warn('Unable to refresh live community averages:', connectionError)
    }
  },
})
const communityRefreshHandler = createCommunityRefreshHandler({
  getSubmissionId: () => props.submissionId,
  fetchResults: (submissionId) => props.refreshResults(submissionId),
  sync: communityAverageSync,
  isActive: () => resultsPageActive,
})

watch(() => props.submissionId, (submissionId) => {
  if (submissionId) communityRefreshHandler.onSubmissionIdAvailable(submissionId)
}, { flush: 'sync' })

let previousBodyOverflowY
let previousDocumentOverflowX
let previousDocumentOverflowY

onMounted(() => {
  resultsPageActive = true
  communityConnection = createCommunityAveragesConnection({
    baseUrl: import.meta.env?.VITE_API_URL,
    onMessage: communityAverageSync.applyMessage,
    onOpen: communityRefreshHandler.onOpen,
    onError(connectionError) {
      if (resultsPageActive) {
        console.warn('Unable to connect to live community averages:', connectionError)
      }
    },
  })

  previousBodyOverflowY = document.body.style.overflowY
  previousDocumentOverflowX = document.documentElement.style.overflowX
  previousDocumentOverflowY = document.documentElement.style.overflowY
  document.body.style.overflowY = 'hidden'
  document.documentElement.style.overflowX = 'hidden'
  document.documentElement.style.overflowY = 'hidden'
})

onBeforeUnmount(() => {
  resultsPageActive = false
  communityAverageSync.dispose()
  communityConnection?.dispose()
  communityConnection = undefined

  if (previousBodyOverflowY !== undefined) {
    document.body.style.overflowY = previousBodyOverflowY
  }
  if (previousDocumentOverflowX !== undefined) {
    document.documentElement.style.overflowX = previousDocumentOverflowX
  }
  if (previousDocumentOverflowY !== undefined) {
    document.documentElement.style.overflowY = previousDocumentOverflowY
  }
})
</script>

<template>
  <main class="results-placeholder" aria-labelledby="results-title">
    <section class="results-card">
      <p class="results-brand">The Other Score</p>
      <p class="results-eyebrow">Your submitted estimates</p>
      <h1 id="results-title">Your results</h1>

      <div v-if="isLoading()" class="results-status" role="status" aria-live="polite">
        <span class="results-loading-spinner" aria-hidden="true"></span>
        <span>{{ status === 'submitting' ? 'Submitting your answers' : 'Loading your results' }}</span>
      </div>

      <div v-else-if="error" class="results-error" role="alert">
        <p>{{ error }}</p>
        <p v-if="isSubmitError()" class="results-retry-note">
          If the connection failed after the submission was stored, retrying may create a duplicate.
        </p>
        <button
          class="results-action"
          type="button"
          @click="emit(isSubmitError() ? 'retry-submission' : 'retry-results')"
        >
          {{ isSubmitError() ? 'Retry submission' : 'Retry results' }}
        </button>
      </div>

      <ol v-if="status === 'complete' && results" class="results-list">
        <li v-for="row in resultRows" :key="row.field" class="results-row">
          <div class="results-answer-label">
            <span>{{ row.label }}</span>
            <span class="results-answer-unit">{{ row.unit }}</span>
          </div>
          <div class="results-values">
            <div class="results-value">
              <span class="results-value-label">Submitted</span>
              <strong>{{ formatNumber(results[row.field].submittedValue) }}</strong>
            </div>
            <div class="results-value">
              <span class="results-value-label">Average</span>
              <strong>
                {{ formatAverage(communityAverages?.[row.field] ?? results[row.field].averageValue) }}
              </strong>
            </div>
            <div class="results-value">
              <span class="results-value-label">Correct</span>
              <strong>{{ formatNumber(results[row.field].correctValue) }}</strong>
            </div>
          </div>
        </li>
      </ol>

      <button
        class="results-action results-new-quiz"
        type="button"
        :disabled="isLoading()"
        @click="emit('start-new-quiz')"
      >
        Start a new quiz
      </button>
    </section>
  </main>
</template>

<style scoped>
.results-placeholder {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: grid;
  place-items: center;
  overflow: auto;
  padding: clamp(20px, 4vw, 48px);
  background: #f4f5f2;
  color: #1d211f;
  font-family: Inter, "Helvetica Neue", Arial, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
}

.results-card {
  width: min(100%, 720px);
}

.results-brand,
.results-eyebrow {
  color: #747974;
  font-size: 0.72rem;
  font-weight: 760;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.results-brand {
  margin: 0 0 28px;
}

.results-eyebrow {
  margin: 0 0 12px;
}

.results-card h1 {
  margin: 0;
  font-size: clamp(2rem, 5vw, 3.4rem);
  font-weight: 820;
  line-height: 1.04;
  letter-spacing: -0.045em;
}

.results-status,
.results-error {
  margin-top: 22px;
  color: #747974;
  font-size: 0.86rem;
  line-height: 1.55;
}

.results-status {
  display: flex;
  align-items: center;
  gap: 12px;
}

.results-loading-spinner {
  width: 20px;
  height: 20px;
  flex: 0 0 auto;
  border: 2px solid #dfe1dc;
  border-top-color: #1d211f;
  border-radius: 50%;
  animation: results-loading-spin 0.9s linear infinite;
}

.results-error p {
  margin: 0;
}

.results-error .results-retry-note {
  margin-top: 8px;
}

.results-action {
  min-height: 44px;
  margin-top: 16px;
  padding: 0 18px;
  border: 1px solid #1d211f;
  border-radius: 2px;
  background: #1d211f;
  color: #ffffff;
  font-size: 0.75rem;
  font-weight: 760;
  letter-spacing: 0.06em;
  cursor: pointer;
}

.results-action:disabled {
  cursor: not-allowed;
  opacity: 0.72;
}

.results-list {
  margin: 22px 0 0;
  padding: 0;
  border-top: 1px solid #dfe1dc;
  list-style: none;
}

.results-row {
  display: grid;
  grid-template-columns: minmax(140px, 1fr) minmax(0, 2.5fr);
  align-items: center;
  gap: 20px;
  min-height: 64px;
  border-bottom: 1px solid #dfe1dc;
}

.results-answer-label {
  display: grid;
  gap: 3px;
  font-size: 0.86rem;
  font-weight: 700;
}

.results-answer-unit {
  color: #747974;
  font-size: 0.72rem;
  font-weight: 500;
}

.results-values {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.results-value {
  display: grid;
  gap: 4px;
  text-align: right;
}

.results-value-label {
  color: #747974;
  font-size: 0.66rem;
  font-weight: 600;
}

.results-value strong {
  font-size: 0.96rem;
  font-variant-numeric: tabular-nums;
}

.results-new-quiz {
  margin-top: 22px;
}

@keyframes results-loading-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 520px) {
  .results-brand {
    margin-bottom: 24px;
  }

  .results-list {
    margin-top: 18px;
  }

  .results-row {
    grid-template-columns: 1fr;
    gap: 12px;
    padding: 14px 0;
  }

  .results-value {
    text-align: left;
  }

  .results-values {
    gap: 8px;
  }

  .results-value-label {
    font-size: 0.6rem;
  }

  .results-value strong {
    font-size: 0.83rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .results-loading-spinner {
    animation-duration: 1.8s;
  }
}
</style>
