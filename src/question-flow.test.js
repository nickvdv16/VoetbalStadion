import assert from 'node:assert/strict'
import test from 'node:test'
import { createQuestionFlow } from './question-flow.js'
import {
  FIRST_QUESTION_ID,
  QUESTION_ORDER,
  THIRD_QUESTION_ID,
} from './three/question-asset-registry.js'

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

test('question 1 and question 2 answers are stored independently', () => {
  const secondQuestionId = QUESTION_ORDER[1]

  for (const answer of [0, 250, 500]) {
    const flow = createQuestionFlow(createPreloaderSpy())
    flow.enterQuestion(FIRST_QUESTION_ID)
    flow.submitAnswer(FIRST_QUESTION_ID, 37)

    assert.equal(flow.answers[FIRST_QUESTION_ID], 37)
    assert.equal(flow.submitAnswer(secondQuestionId, answer), THIRD_QUESTION_ID)
    assert.equal(flow.answers[FIRST_QUESTION_ID], 37)
    assert.equal(flow.answers[secondQuestionId], answer)
    assert.equal(flow.activeQuestionId.value, THIRD_QUESTION_ID)
  }
})

test('question 3 stores its answer without navigating past the registry', () => {
  const flow = createQuestionFlow(createPreloaderSpy())
  flow.enterQuestion(FIRST_QUESTION_ID)
  flow.submitAnswer(FIRST_QUESTION_ID, 12)

  flow.submitAnswer(QUESTION_ORDER[1], 250)
  assert.equal(flow.submitAnswer(THIRD_QUESTION_ID, 0), null)
  assert.equal(flow.activeQuestionId.value, THIRD_QUESTION_ID)
  assert.equal(flow.answers[THIRD_QUESTION_ID], 0)
})

test('rapid duplicate submissions cannot advance past question 3', () => {
  const flow = createQuestionFlow(createPreloaderSpy())
  flow.enterQuestion(FIRST_QUESTION_ID)
  flow.submitAnswer(FIRST_QUESTION_ID, 37)
  flow.submitAnswer(QUESTION_ORDER[1], 250)

  assert.throws(
    () => flow.submitAnswer(QUESTION_ORDER[1], 500),
    /not the active question/,
  )
  assert.equal(flow.activeQuestionId.value, THIRD_QUESTION_ID)
  assert.equal(flow.answers[FIRST_QUESTION_ID], 37)
  assert.equal(flow.answers[QUESTION_ORDER[1]], 250)
})

test('flow rejects stale submissions, nonnumeric answers and out-of-order entry', () => {
  const flow = createQuestionFlow(createPreloaderSpy())

  assert.throws(() => flow.enterQuestion('question-2'), /expected "question-1"/)
  flow.enterQuestion(FIRST_QUESTION_ID)
  assert.throws(() => flow.submitAnswer('question-2', 1), /not the active question/)
  assert.throws(() => flow.submitAnswer(FIRST_QUESTION_ID, '0'), /finite numbers/)
  assert.throws(() => flow.submitAnswer(FIRST_QUESTION_ID, Number.NaN), /finite numbers/)
})
