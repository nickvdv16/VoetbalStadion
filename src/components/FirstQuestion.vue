<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import AnswerControl from './AnswerControl.vue'
import { mountFirstQuestionScene } from '../three/first-question-scene.js'

const sceneViewport = ref(null)
const answer = ref(50)
let disposeScene

onMounted(() => {
  disposeScene = mountFirstQuestionScene(sceneViewport.value)
})

onBeforeUnmount(() => {
  disposeScene?.()
})
</script>

<template>
  <main class="first-question-screen">
    <section class="question-panel" aria-labelledby="question-title">
      <header class="question-header">
        <div class="question-brand" aria-label="The Other Score">
          <span class="question-brand-mark" aria-hidden="true">
            <span></span>
            <span></span>
          </span>
          <span class="question-brand-name">The Other Score</span>
        </div>
        <p class="question-progress">Question 1 of 5</p>
      </header>

      <div class="question-content">
        <h1 id="question-title">
          How many times can a car drive around the world with the same emissions as one football match?
        </h1>

        <AnswerControl
          id="question-answer"
          v-model="answer"
          label="Times around the world"
          :min="0"
          :max="100"
          :step="1"
        />

        <button class="question-next-button" type="button" aria-disabled="true">
          Next question
        </button>
      </div>
    </section>

    <section ref="sceneViewport" class="question-placeholder" aria-label="Future 3D scene"></section>
  </main>
</template>

<style scoped>
.first-question-screen {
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
  font-synthesis: none;
  text-rendering: optimizeLegibility;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

.first-question-screen *,
.first-question-screen *::before,
.first-question-screen *::after {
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

.question-brand-name {
  white-space: nowrap;
}

.question-progress {
  margin: 3px 0 0;
  white-space: nowrap;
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
  cursor: default;
}

.question-placeholder {
  min-width: 0;
  min-height: 680px;
  background: #f4f5f2;
}

@media (max-width: 900px) {
  .first-question-screen {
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

  .question-placeholder {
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
