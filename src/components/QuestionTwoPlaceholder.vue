<script setup>
import { computed } from 'vue'
import { FIRST_QUESTION_ID, QUESTION_ORDER } from '../three/question-asset-registry.js'

const props = defineProps({
  questionId: {
    type: String,
    required: true,
  },
  answers: {
    type: Object,
    required: true,
  },
})

const previousAnswer = computed(() => props.answers[FIRST_QUESTION_ID])
const questionNumber = QUESTION_ORDER.indexOf(props.questionId) + 1
</script>

<template>
  <main class="question-placeholder-screen">
    <section class="placeholder-panel" aria-labelledby="placeholder-title">
      <header class="placeholder-header">
        <div class="placeholder-brand" aria-label="The Other Score">
          <span class="placeholder-brand-mark" aria-hidden="true">
            <span></span>
            <span></span>
          </span>
          <span class="placeholder-brand-name">The Other Score</span>
        </div>
        <p class="placeholder-progress">Question {{ questionNumber }} of {{ QUESTION_ORDER.length }}</p>
      </header>

      <div class="placeholder-content">
        <p class="placeholder-eyebrow">Temporary placeholder</p>
        <h1 id="placeholder-title">Your answer has been saved.</h1>
        <p v-if="previousAnswer !== undefined" class="placeholder-answer">
          Your answer to question 1 was
          <strong>{{ previousAnswer }}</strong>
          times around the world.
        </p>
        <p v-else class="placeholder-answer">
          No answer was submitted for question 1.
        </p>
        <p class="placeholder-end">This is the end of the registered questions.</p>
      </div>
    </section>
    <section class="placeholder-visual" aria-hidden="true">
      <div class="placeholder-orbit">
        <span class="placeholder-orbit-dot"></span>
      </div>
    </section>
  </main>
</template>

<style scoped>
.question-placeholder-screen {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: grid;
  grid-template-columns: minmax(420px, 42%) 1fr;
  width: 100%;
  height: 100vh;
  min-height: 680px;
  overflow: hidden;
  background: #f4f5f2;
  color: #1d211f;
  font-family: Inter, "Helvetica Neue", Arial, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  -webkit-font-smoothing: antialiased;
}

.question-placeholder-screen * {
  box-sizing: border-box;
}

.placeholder-panel {
  z-index: 2;
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 56px 28px 56px 7vw;
  background: #f4f5f2;
}

.placeholder-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24px;
}

.placeholder-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.placeholder-brand-mark {
  display: grid;
  grid-template-columns: repeat(2, 7px);
  gap: 3px;
  width: 17px;
  height: 17px;
  flex: 0 0 auto;
  align-content: center;
  transform: rotate(45deg);
}

.placeholder-brand-mark span {
  width: 7px;
  height: 7px;
  border: 1.5px solid #1d211f;
  background: #f4f5f2;
}

.placeholder-brand-name,
.placeholder-progress {
  color: #747974;
  font-size: 0.72rem;
  font-weight: 760;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.placeholder-brand-name,
.placeholder-progress {
  white-space: nowrap;
}

.placeholder-progress {
  margin: 3px 0 0;
  text-align: right;
}

.placeholder-content {
  display: flex;
  flex: 1;
  flex-direction: column;
  justify-content: center;
  max-width: 520px;
  width: 100%;
  padding: 48px 0 24px;
}

.placeholder-eyebrow,
.placeholder-end {
  color: #747974;
  font-size: 0.75rem;
  font-weight: 760;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.placeholder-content h1 {
  margin: 0;
  font-size: clamp(2.15rem, 3vw, 3.4rem);
  font-weight: 820;
  line-height: 1.04;
  letter-spacing: -0.045em;
}

.placeholder-answer {
  max-width: 440px;
  margin: 24px 0 0;
  color: #444a46;
  font-size: 1rem;
  line-height: 1.65;
}

.placeholder-answer strong {
  color: #1d211f;
  font-size: 1.2em;
}

.placeholder-end {
  margin: 36px 0 0;
  letter-spacing: 0.08em;
}

.placeholder-visual {
  display: grid;
  min-width: 0;
  place-items: center;
  background:
    radial-gradient(circle at center, transparent 0 25%, rgb(29 33 31 / 3%) 25.2% 25.5%, transparent 25.7%),
    #f4f5f2;
}

.placeholder-orbit {
  position: relative;
  width: min(58vw, 560px);
  aspect-ratio: 1;
  border: 1px solid #dfe1dc;
  border-radius: 50%;
}

.placeholder-orbit::before,
.placeholder-orbit::after {
  position: absolute;
  inset: 13%;
  border: 1px solid #e6e8e3;
  border-radius: 50%;
  content: "";
}

.placeholder-orbit::after {
  inset: 26%;
}

.placeholder-orbit-dot {
  position: absolute;
  top: 14%;
  right: 21%;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: #1d211f;
}

@media (max-width: 900px) {
  .question-placeholder-screen {
    position: absolute;
    grid-template-columns: 1fr;
    grid-template-rows: auto minmax(220px, 32vh);
    height: auto;
    min-height: 100vh;
    overflow: visible;
  }

  .placeholder-panel {
    min-height: 62vh;
    padding: 32px 24px 40px;
  }

  .placeholder-content {
    max-width: 620px;
    padding: 56px 0 24px;
  }

  .placeholder-content h1 {
    font-size: clamp(2rem, 8vw, 3.2rem);
  }

  .placeholder-orbit {
    width: min(54vw, 320px);
  }
}

@media (max-width: 520px) {
  .placeholder-brand-name {
    max-width: 128px;
    white-space: normal;
  }

  .placeholder-progress {
    max-width: 100px;
    white-space: normal;
  }

  .placeholder-content {
    padding-top: 44px;
  }
}
</style>
