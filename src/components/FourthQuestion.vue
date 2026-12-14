<script setup>
defineProps({
  questionId: {
    type: String,
    required: true,
  },
  initialAnswer: {
    type: Number,
    required: true,
  },
  hasNextQuestion: {
    type: Boolean,
    required: true,
  },
  answers: {
    type: Object,
    required: true,
  },
})
</script>

<template>
  <main class="fourth-question-placeholder" aria-labelledby="question-four-title">
    <section>
      <h1 id="question-four-title">Question 4 placeholder</h1>
      <dl>
        <div>
          <dt>Question 1 answer</dt>
          <dd>{{ answers['question-1'] ?? 'Not submitted' }}</dd>
        </div>
        <div>
          <dt>Question 2 answer</dt>
          <dd>{{ answers['question-2'] ?? 'Not submitted' }}</dd>
        </div>
        <div>
          <dt>Question 3 answer</dt>
          <dd>{{ answers['question-3'] ?? 'Not submitted' }}</dd>
        </div>
      </dl>
    </section>
  </main>
</template>

<style scoped>
.fourth-question-placeholder {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: grid;
  place-items: center;
  min-height: 100vh;
  padding: 32px;
  background: #f4f5f2;
  color: #1d211f;
  font-family: Inter, "Helvetica Neue", Arial, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
}

.fourth-question-placeholder section {
  width: min(100%, 560px);
}

.fourth-question-placeholder h1 {
  margin: 0 0 32px;
  font-size: clamp(2rem, 5vw, 3.2rem);
  letter-spacing: -0.045em;
}

.fourth-question-placeholder dl {
  display: grid;
  gap: 20px;
  margin: 0;
}

.fourth-question-placeholder dl div {
  display: flex;
  justify-content: space-between;
  gap: 24px;
  padding-bottom: 12px;
  border-bottom: 1px solid #dfe1dc;
}

.fourth-question-placeholder dt {
  color: #747974;
  font-weight: 700;
}

.fourth-question-placeholder dd {
  margin: 0;
  font-variant-numeric: tabular-nums;
  font-weight: 760;
}

@media (max-width: 520px) {
  .fourth-question-placeholder {
    padding: 24px;
  }

  .fourth-question-placeholder dl div {
    flex-direction: column;
    gap: 6px;
  }
}
</style>
