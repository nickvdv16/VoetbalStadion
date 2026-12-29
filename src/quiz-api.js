const QUESTION_FIELDS = Object.freeze({
  'question-1': 'carTripsAroundTheWorld',
  'question-2': 'oneWayFlightsBrusselsToNewYork',
  'question-3': 'hotShowers',
  'question-4': 'trees',
  'question-5': 'fullSmartphoneCharges',
})

const fieldNames = Object.values(QUESTION_FIELDS)

function getBaseUrl(value) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error('VITE_API_URL is not configured.')
  }

  return value.trim().replace(/\/+$/, '')
}

function validateNumber(value, name) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new TypeError(`${name} must be a non-negative safe integer.`)
  }
}

export function mapAnswersToApiFields(answers) {
  if (!answers || typeof answers !== 'object') {
    throw new TypeError('All five quiz answers are required.')
  }

  const mappedAnswers = {}
  for (const [questionId, fieldName] of Object.entries(QUESTION_FIELDS)) {
    if (!Object.hasOwn(answers, questionId)) {
      throw new TypeError(`Missing answer for ${questionId}.`)
    }

    const answer = answers[questionId]
    validateNumber(answer, fieldName)
    mappedAnswers[fieldName] = answer
  }

  return mappedAnswers
}

function getErrorMessage(body, fallback) {
  if (typeof body?.message === 'string' && body.message.trim()) {
    return body.message
  }
  if (typeof body?.error === 'string' && body.error.trim()) {
    return body.error
  }
  return fallback
}

async function readResponse(response, operation) {
  let body
  try {
    body = await response.json()
  } catch {
    throw new Error(`${operation} returned an invalid JSON response.`)
  }

  if (!response.ok) {
    throw new Error(
      getErrorMessage(body, `${operation} failed (HTTP ${response.status}).`),
    )
  }

  return body
}

function validateResults(data) {
  if (!data || typeof data !== 'object') {
    throw new Error('The results response is missing its data object.')
  }

  for (const fieldName of fieldNames) {
    const result = data[fieldName]
    if (!result || typeof result !== 'object') {
      throw new Error(`The results response is missing ${fieldName}.`)
    }
    for (const valueName of ['submittedValue', 'averageValue', 'correctValue']) {
      if (typeof result[valueName] !== 'number' || !Number.isFinite(result[valueName])) {
        throw new Error(`The results response has an invalid ${fieldName}.${valueName}.`)
      }
    }
  }

  return data
}

export function createQuizApi({
  baseUrl = import.meta.env?.VITE_API_URL,
  fetchImpl = globalThis.fetch,
} = {}) {
  if (typeof fetchImpl !== 'function') {
    throw new Error('Fetch is not available in this environment.')
  }

  function apiUrl(path) {
    return `${getBaseUrl(baseUrl)}${path}`
  }

  async function submitAnswers(answers) {
    const body = { answers: mapAnswersToApiFields(answers) }
    const response = await fetchImpl(apiUrl('/api/submissions'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const payload = await readResponse(response, 'Submitting answers')
    const submission = payload?.data
    if (!submission || typeof submission.id !== 'string' || !submission.id) {
      throw new Error('The submission response did not include an ID.')
    }
    return submission
  }

  async function getResults(submissionId) {
    if (typeof submissionId !== 'string' || submissionId.length === 0) {
      throw new TypeError('A submission ID is required to retrieve results.')
    }

    const response = await fetchImpl(
      apiUrl(`/api/submissions/${encodeURIComponent(submissionId)}/results`),
    )
    const payload = await readResponse(response, 'Retrieving results')
    return validateResults(payload?.data)
  }

  return { submitAnswers, getResults }
}
