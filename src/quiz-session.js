import { ref } from 'vue'

function messageFor(error) {
  if (error instanceof Error && error.message.trim()) return error.message
  return 'An unexpected API error occurred.'
}

export function createQuizSession({ api }) {
  if (!api || typeof api.submitAnswers !== 'function' || typeof api.getResults !== 'function') {
    throw new TypeError('A quiz API with submitAnswers and getResults methods is required.')
  }

  const submissionId = ref(null)
  const results = ref(null)
  const status = ref('idle')
  const error = ref('')
  const isSubmitting = ref(false)
  const isLoadingResults = ref(false)

  async function loadResults() {
    if (!submissionId.value || isLoadingResults.value) return false

    isLoadingResults.value = true
    status.value = 'loading-results'
    error.value = ''
    try {
      results.value = await api.getResults(submissionId.value)
      status.value = 'complete'
      return true
    } catch (requestError) {
      error.value = messageFor(requestError)
      status.value = 'results-error'
      return false
    } finally {
      isLoadingResults.value = false
    }
  }

  async function submitAnswers(answers) {
    if (isSubmitting.value || submissionId.value) return false

    isSubmitting.value = true
    status.value = 'submitting'
    error.value = ''
    try {
      const submission = await api.submitAnswers(answers)
      if (typeof submission?.id !== 'string' || submission.id.length === 0) {
        throw new Error('The submission response did not include an ID.')
      }
      submissionId.value = submission.id
    } catch (requestError) {
      error.value = messageFor(requestError)
      status.value = 'submit-error'
      return false
    } finally {
      isSubmitting.value = false
    }

    return loadResults()
  }

  function retrySubmission(answers) {
    if (status.value !== 'submit-error') return Promise.resolve(false)
    return submitAnswers(answers)
  }

  function retryResults() {
    if (status.value !== 'results-error') return Promise.resolve(false)
    return loadResults()
  }

  function reset() {
    if (isSubmitting.value || isLoadingResults.value) {
      throw new Error('A quiz cannot be reset while an API request is in progress.')
    }

    submissionId.value = null
    results.value = null
    error.value = ''
    status.value = 'idle'
  }

  return {
    submissionId,
    results,
    status,
    error,
    isSubmitting,
    isLoadingResults,
    submitAnswers,
    retrySubmission,
    retryResults,
    reset,
  }
}
