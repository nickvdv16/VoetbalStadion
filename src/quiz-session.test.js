import assert from 'node:assert/strict'
import test from 'node:test'
import { createQuizSession } from './quiz-session.js'

const answers = {
  'question-1': 50,
  'question-2': 250,
  'question-3': 125000,
  'question-4': 5000,
  'question-5': 80000,
}

const results = {
  carTripsAroundTheWorld: { submittedValue: 50, averageValue: 45.8, correctValue: 52 },
  oneWayFlightsBrusselsToNewYork: { submittedValue: 250, averageValue: 180, correctValue: 200 },
  hotShowers: { submittedValue: 125000, averageValue: 90000, correctValue: 110000 },
  trees: { submittedValue: 5000, averageValue: 4200, correctValue: 4800 },
  fullSmartphoneCharges: { submittedValue: 80000, averageValue: 72000, correctValue: 76000 },
}

function deferred() {
  let resolve
  let reject
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })
  return { promise, resolve, reject }
}

test('submits once, retains the returned ID, then loads API results', async () => {
  const calls = []
  const session = createQuizSession({
    api: {
      async submitAnswers(submittedAnswers) {
        calls.push(['submit', submittedAnswers])
        return { id: 'submission-1' }
      },
      async getResults(id) {
        calls.push(['results', id])
        return results
      },
    },
  })

  assert.equal(await session.submitAnswers(answers), true)
  assert.deepEqual(calls, [['submit', answers], ['results', 'submission-1']])
  assert.equal(session.submissionId.value, 'submission-1')
  assert.deepEqual(session.results.value, results)
  assert.equal(session.status.value, 'complete')
})

test('blocks duplicate submissions while a POST is in flight', async () => {
  const post = deferred()
  let submitCount = 0
  const session = createQuizSession({
    api: {
      submitAnswers() {
        submitCount += 1
        return post.promise
      },
      async getResults() {
        return results
      },
    },
  })

  const firstSubmission = session.submitAnswers(answers)
  assert.equal(session.isSubmitting.value, true)
  assert.equal(await session.submitAnswers(answers), false)
  assert.equal(submitCount, 1)

  post.resolve({ id: 'submission-1' })
  assert.equal(await firstSubmission, true)
  assert.equal(session.isSubmitting.value, false)
})

test('tracks results loading and prevents duplicate results requests', async () => {
  const get = deferred()
  let resultsCount = 0
  const session = createQuizSession({
    api: {
      async submitAnswers() {
        return { id: 'submission-1' }
      },
      getResults() {
        resultsCount += 1
        return get.promise
      },
    },
  })

  const completion = session.submitAnswers(answers)
  await Promise.resolve()

  assert.equal(session.isLoadingResults.value, true)
  assert.equal(session.status.value, 'loading-results')
  assert.equal(await session.retryResults(), false)
  assert.equal(resultsCount, 1)

  get.resolve(results)
  assert.equal(await completion, true)
  assert.equal(session.isLoadingResults.value, false)
})

test('keeps submission ID and retries only results after a GET failure', async () => {
  const calls = []
  const session = createQuizSession({
    api: {
      async submitAnswers() {
        calls.push('submit')
        return { id: 'submission-1' }
      },
      async getResults(id) {
        calls.push(`results:${id}`)
        if (calls.length === 2) throw new Error('temporary results failure')
        return results
      },
    },
  })

  assert.equal(await session.submitAnswers(answers), false)
  assert.equal(session.status.value, 'results-error')
  assert.equal(session.error.value, 'temporary results failure')
  assert.equal(session.submissionId.value, 'submission-1')
  assert.equal(await session.retryResults(), true)
  assert.deepEqual(calls, ['submit', 'results:submission-1', 'results:submission-1'])
  assert.equal(session.status.value, 'complete')
})

test('allows explicit POST retry after an error and prevents retrying POST after success', async () => {
  let submitCount = 0
  const session = createQuizSession({
    api: {
      async submitAnswers() {
        submitCount += 1
        if (submitCount === 1) throw new Error('connection lost')
        return { id: 'submission-2' }
      },
      async getResults() {
        return results
      },
    },
  })

  assert.equal(await session.submitAnswers(answers), false)
  assert.equal(session.status.value, 'submit-error')
  assert.equal(await session.retrySubmission(answers), true)
  assert.equal(await session.retrySubmission(answers), false)
  assert.equal(submitCount, 2)
})

test('resets all participant state and keeps sessions isolated', async () => {
  let firstSessionPosts = 0
  const firstSession = createQuizSession({
    api: {
      async submitAnswers() {
        firstSessionPosts += 1
        return { id: `first-${firstSessionPosts}` }
      },
      async getResults() {
        return results
      },
    },
  })
  const secondSession = createQuizSession({
    api: {
      async submitAnswers() {
        return { id: 'second-1' }
      },
      async getResults() {
        return { ...results, trees: { ...results.trees, submittedValue: 99 } }
      },
    },
  })

  await firstSession.submitAnswers(answers)
  await secondSession.submitAnswers({ ...answers, 'question-4': 99 })
  firstSession.reset()

  assert.equal(firstSession.submissionId.value, null)
  assert.equal(firstSession.results.value, null)
  assert.equal(firstSession.status.value, 'idle')
  assert.equal(firstSession.error.value, '')
  assert.equal(secondSession.submissionId.value, 'second-1')
  assert.equal(secondSession.results.value.trees.submittedValue, 99)
})
