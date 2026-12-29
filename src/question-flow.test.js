import assert from 'node:assert/strict'
import test from 'node:test'
import { createQuestionFlow } from './question-flow.js'
import {
  FIRST_QUESTION_ID,
  FOURTH_QUESTION_ID,
  FIFTH_QUESTION_ID,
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

test('question 3 answers are stored independently and navigate to question 4', () => {
  for (const answer of [0, 125000, 250000]) {
    const flow = createQuestionFlow(createPreloaderSpy())
    flow.enterQuestion(FIRST_QUESTION_ID)
    flow.submitAnswer(FIRST_QUESTION_ID, 37)
    flow.submitAnswer(QUESTION_ORDER[1], 250)

    assert.equal(flow.submitAnswer(THIRD_QUESTION_ID, answer), FOURTH_QUESTION_ID)
    assert.equal(flow.activeQuestionId.value, FOURTH_QUESTION_ID)
    assert.equal(flow.answers[FIRST_QUESTION_ID], 37)
    assert.equal(flow.answers[QUESTION_ORDER[1]], 250)
    assert.equal(flow.answers[THIRD_QUESTION_ID], answer)
  }
})

test('rapid duplicate question-three submissions cannot skip question 4', () => {
  const flow = createQuestionFlow(createPreloaderSpy())
  flow.enterQuestion(FIRST_QUESTION_ID)
  flow.submitAnswer(FIRST_QUESTION_ID, 37)
  flow.submitAnswer(QUESTION_ORDER[1], 250)
  flow.submitAnswer(THIRD_QUESTION_ID, 125000)

  assert.throws(
    () => flow.submitAnswer(THIRD_QUESTION_ID, 250000),
    /not the active question/,
  )
  assert.equal(flow.activeQuestionId.value, FOURTH_QUESTION_ID)
  assert.equal(flow.answers[FIRST_QUESTION_ID], 37)
  assert.equal(flow.answers[QUESTION_ORDER[1]], 250)
  assert.equal(flow.answers[THIRD_QUESTION_ID], 125000)
})

test('question 4 navigates to question 5 and question 5 answers are stored', () => {
  const flow = createQuestionFlow(createPreloaderSpy())
  flow.enterQuestion(FIRST_QUESTION_ID)
  flow.submitAnswer(FIRST_QUESTION_ID, 37)
  flow.submitAnswer(QUESTION_ORDER[1], 250)
  flow.submitAnswer(THIRD_QUESTION_ID, 125000)

  assert.equal(flow.submitAnswer(FOURTH_QUESTION_ID, 420), FIFTH_QUESTION_ID)
  assert.equal(flow.answers[FOURTH_QUESTION_ID], 420)
  assert.equal(flow.activeQuestionId.value, FIFTH_QUESTION_ID)
  assert.equal(flow.submitAnswer(FIFTH_QUESTION_ID, 14500000), null)
  assert.deepEqual(
    QUESTION_ORDER.map((questionId) => flow.answers[questionId]),
    [37, 250, 125000, 420, 14500000],
  )
})

test('flow rejects stale submissions, nonnumeric answers and out-of-order entry', () => {
  const flow = createQuestionFlow(createPreloaderSpy())

  assert.throws(() => flow.enterQuestion('question-2'), /expected "question-1"/)
  flow.enterQuestion(FIRST_QUESTION_ID)
  assert.throws(() => flow.submitAnswer('question-2', 1), /not the active question/)
  assert.throws(
    () => flow.submitAnswer(FIRST_QUESTION_ID, '0'),
    /non-negative safe integers/,
  )
  assert.throws(
    () => flow.submitAnswer(FIRST_QUESTION_ID, Number.NaN),
    /non-negative safe integers/,
  )
  assert.throws(
    () => flow.submitAnswer(FIRST_QUESTION_ID, -1),
    /non-negative safe integers/,
  )
  assert.throws(
    () => flow.submitAnswer(FIRST_QUESTION_ID, 1.5),
    /non-negative safe integers/,
  )
  assert.throws(
    () => flow.submitAnswer(FIRST_QUESTION_ID, Number.MAX_SAFE_INTEGER + 1),
    /non-negative safe integers/,
  )
})

test('reset clears participant answers and permits a fresh first question', () => {
  const flow = createQuestionFlow(createPreloaderSpy())
  flow.enterQuestion(FIRST_QUESTION_ID)
  flow.submitAnswer(FIRST_QUESTION_ID, 37)
  flow.submitAnswer('question-2', 250)

  flow.reset()

  assert.equal(flow.activeQuestionId.value, null)
  assert.deepEqual({ ...flow.answers }, {})
  flow.enterQuestion(FIRST_QUESTION_ID)
  assert.equal(flow.activeQuestionId.value, FIRST_QUESTION_ID)
})
