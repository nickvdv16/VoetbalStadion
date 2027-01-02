<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import * as THREE from 'three'
import { loadStadiumModel } from './three/stadium-model'
import { createLandingCamera, fitCameraToModel } from './three/camera'
import {
  createEntranceTransition,
  ENTRANCE_TRANSITION_DURATION_MS,
} from './three/entrance-transition'
import { createLighting } from './three/lighting'
import {
  preloadNextQuestionAssets,
  releaseQuestionAssetPreloads,
} from './three/question-asset-manager.js'
import {
  FOURTH_QUESTION_ID,
  FIRST_QUESTION_ID,
  FIFTH_QUESTION_ID,
  THIRD_QUESTION_ID,
  getNextQuestionId,
} from './three/question-asset-registry.js'
import { createQuestionFlow } from './question-flow.js'
import { createQuizApi } from './quiz-api.js'
import { createQuizSession } from './quiz-session.js'
import FirstQuestion from './components/FirstQuestion.vue'
import SecondQuestion from './components/SecondQuestion.vue'
import ThirdQuestion from './components/ThirdQuestion.vue'
import FourthQuestion from './components/FourthQuestion.vue'
import FifthQuestion from './components/FifthQuestion.vue'
import ResultsPlaceholder from './components/ResultsPlaceholder.vue'

const viewport = ref(null)
const questionFlow = createQuestionFlow()
const { activeQuestionId, answers, enterQuestion, submitAnswer } = questionFlow
const quizApi = createQuizApi()
const quizSession = createQuizSession({ api: quizApi })
const {
  error: quizError,
  isSubmitting: isSubmittingQuiz,
  results: quizResults,
  submissionId,
  status: quizStatus,
  retryResults,
  retrySubmission,
  reset: resetQuizSession,
  submitAnswers,
} = quizSession
const showResults = ref(false)
const questionViews = {
  'question-1': { component: FirstQuestion, defaultAnswer: 50 },
  'question-2': { component: SecondQuestion, defaultAnswer: 250 },
  [THIRD_QUESTION_ID]: { component: ThirdQuestion, defaultAnswer: 125000 },
  [FOURTH_QUESTION_ID]: { component: FourthQuestion, defaultAnswer: 0 },
  [FIFTH_QUESTION_ID]: { component: FifthQuestion, defaultAnswer: 0 },
}
const activeQuestion = computed(() => {
  const questionId = activeQuestionId.value
  if (!questionId) return null
  const questionView = questionViews[questionId]
  return {
    id: questionId,
    component: questionView.component,
    defaultAnswer: questionView.defaultAnswer,
    hasNextQuestion: getNextQuestionId(questionId) !== null,
    props: {},
  }
})

function submitQuestionAnswer(questionId, answer) {
  if (showResults.value) return

  const nextQuestionId = submitAnswer(questionId, answer)
  if (questionId === FIFTH_QUESTION_ID && nextQuestionId === null) {
    showResults.value = true
    submitAnswers({ ...answers })
  }
}

function retryQuizSubmission() {
  retrySubmission({ ...answers })
}

function retryQuizResults() {
  retryResults()
}

function refreshCommunityResults(currentSubmissionId) {
  return quizApi.getResults(currentSubmissionId)
}

function startNewQuiz() {
  resetQuizSession()
  questionFlow.reset()
  showResults.value = false
  enterQuestion(FIRST_QUESTION_ID)
}

const introFading = ref(false)
const showWhiteOverlay = ref(false)
const whiteOverlayOpacity = ref(0)
const transitionQueued = ref(false)
const transitionStarted = ref(false)

let scene
let camera
let renderer
let stadium
let modelInfo
let landingLookTarget
let entranceTransition
let resizeObserver
let animationFrame
let transitionStartTime = 0
let landingDisposed = false
let appDisposed = false
let questionAssetPreload
let preloadFrame
let preloadIdleCallback
let preloadFallbackTimeout
const clock = new THREE.Clock()
let metricsFrameCount = 0
let metricsElapsed = 0

function disposeObject(object) {
  const disposedTextures = new Set()

  object.traverse((child) => {
    if (!child.isMesh) return
    child.geometry.dispose()

    const materials = Array.isArray(child.material)
      ? child.material
      : [child.material]
    materials.forEach((material) => {
      if (!material) return
      Object.values(material).forEach((value) => {
        if (value?.isTexture && !disposedTextures.has(value)) {
          disposedTextures.add(value)
          value.dispose()
        }
      })
      material.dispose()
    })
  })
}

function disposeLandingScene() {
  if (landingDisposed) return
  landingDisposed = true

  if (animationFrame !== undefined) {
    cancelAnimationFrame(animationFrame)
    animationFrame = undefined
  }
  resizeObserver?.disconnect()
  resizeObserver = undefined

  if (scene) {
    disposeObject(scene)
    scene.clear()
    scene = undefined
  }
  if (renderer) {
    const canvas = renderer.domElement
    renderer.dispose()
    canvas.remove()
    renderer = undefined
  }

  camera = undefined
  stadium = undefined
  modelInfo = undefined
  landingLookTarget = undefined
  entranceTransition = undefined
}

function updateSize() {
  if (landingDisposed || !viewport.value || !renderer || !camera) return
  const { clientWidth, clientHeight } = viewport.value
  if (!clientWidth || !clientHeight) return

  camera.aspect = clientWidth / clientHeight
  camera.updateProjectionMatrix()
  renderer.setSize(clientWidth, clientHeight)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
}

function startEntranceTransition() {
  if (
    transitionStarted.value
    || !transitionQueued.value
    || !modelInfo
    || landingDisposed
  ) return

  try {
    entranceTransition = createEntranceTransition(
      modelInfo,
      camera,
      landingLookTarget,
    )
  } catch (error) {
    transitionQueued.value = false
    console.error('Unable to create the stadium entrance transition:', error)
    return
  }

  transitionQueued.value = false
  transitionStarted.value = true
  transitionStartTime = clock.getElapsedTime()
  metricsFrameCount = 0
  metricsElapsed = transitionStartTime
  introFading.value = true
  showWhiteOverlay.value = true
}

function requestEntranceTransition() {
  if (
    transitionQueued.value
    || transitionStarted.value
    || activeQuestionId.value
  ) return

  transitionQueued.value = true
  if (modelInfo) startEntranceTransition()
}

function onQuestionEntered() {
  showWhiteOverlay.value = false
}

function startQuestionAssetPreload() {
  if (appDisposed || questionAssetPreload) return

  questionAssetPreload = preloadNextQuestionAssets(null)
  questionAssetPreload?.promise.catch((error) => {
    console.warn('Unable to preload the next question assets:', error)
  })
}

function scheduleQuestionAssetPreload() {
  preloadFrame = requestAnimationFrame(() => {
    preloadFrame = undefined
    if (appDisposed) return

    if (typeof window.requestIdleCallback === 'function') {
      preloadIdleCallback = window.requestIdleCallback(() => {
        preloadIdleCallback = undefined
        startQuestionAssetPreload()
      }, { timeout: 1500 })
    } else {
      preloadFallbackTimeout = window.setTimeout(startQuestionAssetPreload, 0)
    }
  })
}

function cancelQuestionAssetPreload() {
  if (preloadFrame !== undefined) cancelAnimationFrame(preloadFrame)
  if (
    preloadIdleCallback !== undefined
    && typeof window.cancelIdleCallback === 'function'
  ) {
    window.cancelIdleCallback(preloadIdleCallback)
  }
  if (preloadFallbackTimeout !== undefined) {
    window.clearTimeout(preloadFallbackTimeout)
  }
  questionAssetPreload?.release()
  questionAssetPreload = undefined
}

function animate() {
  if (landingDisposed) return
  animationFrame = requestAnimationFrame(animate)

  const elapsed = clock.getElapsedTime()
  let transitionComplete = false
  if (transitionStarted.value) {
    const durationSeconds = ENTRANCE_TRANSITION_DURATION_MS / 1000
    const progress = THREE.MathUtils.clamp(
      (elapsed - transitionStartTime) / durationSeconds,
      0,
      1,
    )
    const easedProgress = progress * progress * (3 - 2 * progress)
    whiteOverlayOpacity.value = entranceTransition.update(easedProgress)
    transitionComplete = progress >= 1
  }

  renderer.render(scene, camera)

  metricsFrameCount += 1
  if (elapsed - metricsElapsed >= 1) {
    const metrics = {
      fps: Math.round(metricsFrameCount / (elapsed - metricsElapsed)),
      triangles: renderer.info.render.triangles,
      drawCalls: renderer.info.render.calls,
    }
    console.debug('[renderer] metrics', metrics)
    if (typeof window !== 'undefined') window.__rendererMetrics = metrics
    metricsFrameCount = 0
    metricsElapsed = elapsed
  }

  if (transitionComplete) {
    disposeLandingScene()
    enterQuestion(FIRST_QUESTION_ID)
  }
}

onMounted(() => {
  scene = new THREE.Scene()
  scene.background = new THREE.Color('#f4f5f2')

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(600, 600),
    new THREE.MeshStandardMaterial({
      color: '#f4f5f2',
      roughness: 1,
    }),
  )
  ground.rotation.x = -Math.PI / 2
  ground.position.y = -0.42
  ground.receiveShadow = true
  scene.add(ground)

  camera = createLandingCamera()

  renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
  })
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.08
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  viewport.value.appendChild(renderer.domElement)

  createLighting(scene)

  loadStadiumModel()
    .then((info) => {
      if (landingDisposed) {
        disposeObject(info.model)
        return
      }

      modelInfo = info
      stadium = info.model
      scene.add(stadium)
      landingLookTarget = fitCameraToModel(camera, info)
      if (transitionQueued.value) startEntranceTransition()
    })
    .catch((error) => {
      console.error('Unable to load the stadium GLB:', error)
    })

  resizeObserver = new ResizeObserver(updateSize)
  resizeObserver.observe(viewport.value)
  updateSize()
  animate()
  scheduleQuestionAssetPreload()
})

onBeforeUnmount(() => {
  appDisposed = true
  cancelQuestionAssetPreload()
  releaseQuestionAssetPreloads()
  disposeLandingScene()
})
</script>

<template>
  <main class="landing">
    <section
      class="intro-panel"
      :class="{ 'intro-panel--fading': introFading }"
      aria-labelledby="landing-title"
    >
      <p class="edition">A match-day story</p>
      <h1 id="landing-title">The Other Score</h1>
      <p class="tagline">
        Every match has two scores. One on the pitch, one for the planet.
      </p>
      <p class="introduction">
        Football brings us together. It also leaves an impact beyond the
        pitch. Discover how match-day travel contributes to the planet's story.
      </p>
      <button
        class="start-button"
        type="button"
        :disabled="transitionQueued || transitionStarted || activeQuestionId"
        @click="requestEntranceTransition"
      >
        Start the experience
      </button>
    </section>

    <section class="stadium-panel" aria-label="Three-dimensional football stadium">
      <div
        ref="viewport"
        class="stadium-viewport"
        aria-label="White 3D football stadium"
      ></div>
    </section>
  </main>

  <div
    v-if="showWhiteOverlay"
    class="transition-white-overlay"
    :style="{ opacity: whiteOverlayOpacity }"
    aria-hidden="true"
  ></div>

  <Transition name="question" mode="out-in" @after-enter="onQuestionEntered">
    <ResultsPlaceholder
      v-if="showResults"
      key="results"
      :status="quizStatus"
      :results="quizResults"
      :error="quizError"
      :submission-id="submissionId"
      :refresh-results="refreshCommunityResults"
      @retry-submission="retryQuizSubmission"
      @retry-results="retryQuizResults"
      @start-new-quiz="startNewQuiz"
    />
    <component
      :is="activeQuestion.component"
      v-else-if="activeQuestion"
      :key="activeQuestion.id"
      :question-id="activeQuestion.id"
      :initial-answer="answers[activeQuestion.id] ?? activeQuestion.defaultAnswer"
      :has-next-question="activeQuestion.hasNextQuestion"
      :submission-pending="isSubmittingQuiz"
      v-bind="activeQuestion.props"
      @submit="submitQuestionAnswer"
    />
  </Transition>
</template>
