import assert from 'node:assert/strict'
import test from 'node:test'
import { createQuizApi, mapAnswersToApiFields } from './quiz-api.js'

const questionAnswers = {
  'question-1': 50,
  'question-2': 250,
  'question-3': 125000,
  'question-4': 5000,
  'question-5': 14500000,
}

const apiAnswers = {
  carTripsAroundTheWorld: 50,
  oneWayFlightsBrusselsToNewYork: 250,
  hotShowers: 125000,
  trees: 5000,
  fullSmartphoneCharges: 14500000,
}

function jsonResponse(data, options = {}) {
  return {
    ok: options.ok ?? true,
    status: options.status ?? 200,
    async json() {
      return data
    },
  }
}

test('maps each quiz answer to its backend field and requires valid answers', () => {
  assert.deepEqual(mapAnswersToApiFields(questionAnswers), apiAnswers)
  assert.throws(
    () => mapAnswersToApiFields({ ...questionAnswers, 'question-5': -1 }),
    /non-negative safe integer/,
  )
  assert.throws(
    () => mapAnswersToApiFields({ ...questionAnswers, 'question-5': 1.5 }),
    /non-negative safe integer/,
  )
  assert.throws(
    () => mapAnswersToApiFields({ ...questionAnswers, 'question-5': Number.MAX_SAFE_INTEGER + 1 }),
    /non-negative safe integer/,
  )
  assert.throws(
    () => mapAnswersToApiFields({ 'question-1': 50 }),
    /Missing answer for question-2/,
  )
})

test('posts all five answers together and validates submission ID', async () => {
  const requests = []
  const api = createQuizApi({
    baseUrl: 'http://localhost:3000/',
    fetchImpl: async (url, options) => {
      requests.push({ url, options })
      return jsonResponse({ data: { id: 'submission-1', answers: apiAnswers } }, { status: 201 })
    },
  })

  const submission = await api.submitAnswers(questionAnswers)

  assert.equal(submission.id, 'submission-1')
  assert.equal(requests.length, 1)
  assert.equal(requests[0].url, 'http://localhost:3000/api/submissions')
  assert.equal(requests[0].options.method, 'POST')
  assert.equal(requests[0].options.headers['Content-Type'], 'application/json')
  assert.deepEqual(JSON.parse(requests[0].options.body), { answers: apiAnswers })
})

test('gets results by the encoded submission ID and retains API values', async () => {
  const expected = Object.fromEntries(
    Object.keys(apiAnswers).map((field) => [
      field,
      { submittedValue: 1, averageValue: 2.4, correctValue: 3 },
    ]),
  )
  let requestedUrl
  const api = createQuizApi({
    baseUrl: 'http://localhost:3000',
    fetchImpl: async (url) => {
      requestedUrl = url
      return jsonResponse({ data: expected })
    },
  })

  assert.deepEqual(await api.getResults('id/with space'), expected)
  assert.equal(
    requestedUrl,
    'http://localhost:3000/api/submissions/id%2Fwith%20space/results',
  )
})

test('surfaces configuration, network, HTTP, and invalid-response errors', async () => {
  const unconfiguredApi = createQuizApi({ baseUrl: '' })
  await assert.rejects(
    unconfiguredApi.submitAnswers(questionAnswers),
    /VITE_API_URL is not configured/,
  )

  const networkApi = createQuizApi({
    baseUrl: 'http://localhost:3000',
    fetchImpl: async () => {
      throw new Error('connection refused')
    },
  })
  await assert.rejects(networkApi.submitAnswers(questionAnswers), /connection refused/)

  const httpApi = createQuizApi({
    baseUrl: 'http://localhost:3000',
    fetchImpl: async () => jsonResponse(
      { message: 'Backend unavailable' },
      { ok: false, status: 503 },
    ),
  })
  await assert.rejects(httpApi.submitAnswers(questionAnswers), /Backend unavailable/)

  const malformedApi = createQuizApi({
    baseUrl: 'http://localhost:3000',
    fetchImpl: async () => jsonResponse({ data: {} }),
  })
  await assert.rejects(malformedApi.submitAnswers(questionAnswers), /did not include an ID/)
  await assert.rejects(malformedApi.getResults('submission-1'), /missing carTripsAroundTheWorld/)
})
