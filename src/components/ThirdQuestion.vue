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
  <main aria-labelledby="question-3-title">
    <h1 id="question-3-title">Question 3 placeholder</h1>
    <dl>
      <div>
        <dt>Question 1 answer</dt>
        <dd>{{ answers['question-1'] ?? 'Not submitted' }}</dd>
      </div>
      <div>
        <dt>Question 2 answer</dt>
        <dd>{{ answers['question-2'] ?? 'Not submitted' }}</dd>
      </div>
    </dl>
  </main>
</template>
