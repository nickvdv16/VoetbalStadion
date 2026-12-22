<script setup>
import { onBeforeUnmount, onMounted } from 'vue'

defineProps({
  answers: {
    type: Object,
    required: true,
  },
})

const answerRows = [
  { id: 'question-1', label: 'Question 1', unit: 'Times around the world' },
  { id: 'question-2', label: 'Question 2', unit: 'One-way flights' },
  { id: 'question-3', label: 'Question 3', unit: 'Hot showers' },
  { id: 'question-4', label: 'Question 4', unit: 'Trees' },
  { id: 'question-5', label: 'Question 5', unit: 'Full charges' },
]

let previousBodyOverflowY
let previousDocumentOverflowX
let previousDocumentOverflowY

onMounted(() => {
  previousBodyOverflowY = document.body.style.overflowY
  previousDocumentOverflowX = document.documentElement.style.overflowX
  previousDocumentOverflowY = document.documentElement.style.overflowY
  document.body.style.overflowY = 'hidden'
  document.documentElement.style.overflowX = 'hidden'
  document.documentElement.style.overflowY = 'hidden'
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
})
</script>

<template>
  <main class="results-placeholder" aria-labelledby="results-title">
    <section class="results-card">
      <p class="results-brand">The Other Score</p>
      <p class="results-eyebrow">Your submitted estimates</p>
      <h1 id="results-title">Results are coming soon</h1>

      <ol class="results-list">
        <li v-for="row in answerRows" :key="row.id" class="results-row">
          <div class="results-answer-label">
            <span>{{ row.label }}</span>
            <span class="results-answer-unit">{{ row.unit }}</span>
          </div>
          <strong class="results-answer-value">{{ answers[row.id] }}</strong>
        </li>
      </ol>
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

.results-list {
  margin: 22px 0 0;
  padding: 0;
  border-top: 1px solid #dfe1dc;
  list-style: none;
}

.results-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  min-height: 44px;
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

.results-answer-value {
  font-size: 1.05rem;
  font-variant-numeric: tabular-nums;
}

@media (max-width: 520px) {
  .results-brand {
    margin-bottom: 24px;
  }

  .results-list {
    margin-top: 18px;
  }
}
</style>
