<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import * as THREE from 'three'
import { loadStadiumModel } from './three/stadium-model'
import { createLandingCamera, fitCameraToModel } from './three/camera'
import { createLighting } from './three/lighting'
import FirstQuestion from './components/FirstQuestion.vue'

const viewport = ref(null)
const showFirstQuestion = ref(false)

let scene
let camera
let renderer
let stadium
let modelInfo
let resizeObserver
let animationFrame
const clock = new THREE.Clock()
let metricsFrameCount = 0
let metricsElapsed = 0


function disposeObject(object) {
  object.traverse((child) => {
    if (!child.isMesh) return
    child.geometry.dispose()
    if (Array.isArray(child.material)) {
      child.material.forEach((material) => material.dispose())
    } else {
      child.material.dispose()
    }
  })
}

function updateSize() {
  if (!viewport.value || !renderer || !camera) return
  const { clientWidth, clientHeight } = viewport.value
  if (!clientWidth || !clientHeight) return

  camera.aspect = clientWidth / clientHeight
  camera.updateProjectionMatrix()
  renderer.setSize(clientWidth, clientHeight)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
}

function animate() {
  animationFrame = requestAnimationFrame(animate)

  const elapsed = clock.getElapsedTime()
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
      modelInfo = info
      stadium = info.model
      scene.add(stadium)
      fitCameraToModel(camera, info)
    })
    .catch((error) => {
      console.error('Unable to load the stadium GLB:', error)
    })

  resizeObserver = new ResizeObserver(updateSize)
  resizeObserver.observe(viewport.value)
  updateSize()
  animate()
})

onBeforeUnmount(() => {
  cancelAnimationFrame(animationFrame)
  resizeObserver?.disconnect()
  if (scene) disposeObject(scene)
  renderer?.dispose()
  renderer?.domElement.remove()
})
</script>

<template>
  <main class="landing">
    <section class="intro-panel" aria-labelledby="landing-title">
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
        @click="showFirstQuestion = true"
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

  <FirstQuestion v-if="showFirstQuestion" />
</template>
