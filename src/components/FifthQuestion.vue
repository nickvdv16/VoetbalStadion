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
        <h1 id="question-title">Question 5 placeholder</h1>
      </div>
    </section>
    <section class="question-scene" aria-label="Question 5 placeholder"></section>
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

.question-scene {
  min-width: 0;
  min-height: 680px;
  background: #f4f5f2;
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
  .question-brand-name {
    max-width: 128px;
    white-space: normal;
  }

  .question-progress {
    max-width: 80px;
  }
}
</style>
