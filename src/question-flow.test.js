import assert from 'node:assert/strict'
import test from 'node:test'
import { createQuestionFlow } from './question-flow.js'
import { FIRST_QUESTION_ID, QUESTION_ORDER } from './three/question-asset-registry.js'

function createPreloaderSpy() {
  const calls = []
  return {
    calls,
    preloadNextQuestionAssets(questionId) {
      calls.push(questionId)
      return { promise: Promise.resolve(), release() {} }
    },
  }
}

test('question flow follows registry order and preloads after each entry', () => {
  const preloader = createPreloaderSpy()
  const flow = createQuestionFlow(preloader)

  flow.enterQuestion(FIRST_QUESTION_ID)
  assert.equal(flow.activeQuestionId.value, QUESTION_ORDER[0])

  assert.equal(flow.submitAnswer(FIRST_QUESTION_ID, 37), QUESTION_ORDER[1])
  assert.equal(flow.answers[FIRST_QUESTION_ID], 37)
  assert.equal(flow.activeQuestionId.value, QUESTION_ORDER[1])
  assert.deepEqual(preloader.calls, [QUESTION_ORDER[0], QUESTION_ORDER[1]])
})

test('zero is stored as a valid answer and remains available after navigation', () => {
  const flow = createQuestionFlow(createPreloaderSpy())
  flow.enterQuestion(FIRST_QUESTION_ID)

  flow.submitAnswer(FIRST_QUESTION_ID, 0)

  assert.equal(flow.answers[FIRST_QUESTION_ID], 0)
  assert.equal(flow.activeQuestionId.value, 'question-2')
})

test('final question stores its answer without navigating past the registry', () => {
  const flow = createQuestionFlow(createPreloaderSpy())
  flow.enterQuestion(FIRST_QUESTION_ID)
  flow.submitAnswer(FIRST_QUESTION_ID, 12)

  assert.equal(flow.submitAnswer('question-2', 0), null)
  assert.equal(flow.activeQuestionId.value, 'question-2')
  assert.equal(flow.answers['question-2'], 0)
})

test('flow rejects stale submissions, nonnumeric answers and out-of-order entry', () => {
  const flow = createQuestionFlow(createPreloaderSpy())

  assert.throws(() => flow.enterQuestion('question-2'), /expected "question-1"/)
  flow.enterQuestion(FIRST_QUESTION_ID)
  assert.throws(() => flow.submitAnswer('question-2', 1), /not the active question/)
  assert.throws(() => flow.submitAnswer(FIRST_QUESTION_ID, '0'), /finite numbers/)
  assert.throws(() => flow.submitAnswer(FIRST_QUESTION_ID, Number.NaN), /finite numbers/)
})
