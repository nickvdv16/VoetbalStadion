import { reactive, ref } from 'vue'
import {
  getNextQuestionId,
  getQuestionAssetIds,
} from './three/question-asset-registry.js'
import {
  preloadNextQuestionAssets as preloadNextQuestionAssetsDefault,
} from './three/question-asset-manager.js'

export function createQuestionFlow({
  preloadNextQuestionAssets = preloadNextQuestionAssetsDefault,
} = {}) {
  const activeQuestionId = ref(null)
  const answers = reactive({})

  function enterQuestion(questionId) {
    getQuestionAssetIds(questionId)
    const expectedQuestionId = getNextQuestionId(activeQuestionId.value)
    if (questionId !== expectedQuestionId) {
      throw new Error(
        `Question "${questionId}" cannot be entered; expected "${expectedQuestionId}".`,
      )
    }

    activeQuestionId.value = questionId
    try {
      const preload = preloadNextQuestionAssets(questionId)
      preload?.promise?.catch((error) => {
        console.warn('Unable to preload the next question assets:', error)
      })
    } catch (error) {
      console.warn('Unable to start preloading the next question assets:', error)
    }
  }

  function submitAnswer(questionId, value) {
    if (questionId !== activeQuestionId.value) {
      throw new Error(`Question "${questionId}" is not the active question.`)
    }
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new TypeError('Question answers must be non-negative safe integers.')
    }

    answers[questionId] = value
    const nextQuestionId = getNextQuestionId(questionId)
    if (nextQuestionId !== null) enterQuestion(nextQuestionId)
    return nextQuestionId
  }

  function reset() {
    Object.keys(answers).forEach((questionId) => {
      delete answers[questionId]
    })
    activeQuestionId.value = null
  }

  return {
    activeQuestionId,
    answers,
    enterQuestion,
    submitAnswer,
    reset,
  }
}
