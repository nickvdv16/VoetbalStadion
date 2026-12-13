import * as THREE from 'three'
import { createFirstQuestionCamera, fitFirstQuestionCamera } from './first-question-camera.js'
import { createFirstQuestionLighting } from './first-question-lighting.js'
import { loadFirstQuestionModels } from './first-question-models.js'

const animationSettings = Object.freeze({
  carAngularSpeed: 0.6,
  roadWidth: 0.5,
  globeFloatAmplitude: 0.12,
  globeFloatAngularSpeed: 1.2,
})
const maximumFrameDelta = 0.05

export function mountFirstQuestionScene(viewport) {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#f4f5f2')

  const camera = createFirstQuestionCamera()
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
  })
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.08
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.domElement.style.display = 'block'
  renderer.domElement.style.width = '100%'
  renderer.domElement.style.height = '100%'
  viewport.appendChild(renderer.domElement)

  createFirstQuestionLighting(scene)

  let disposed = false
  let models
  let animationFrameId
  let previousFrameTime
  let elapsedTime = 0

  function resize() {
    if (disposed) return
    const { width, height } = viewport.getBoundingClientRect()
    if (!width || !height) return

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
    renderer.setSize(width, height, false)
    if (models) fitFirstQuestionCamera(camera, models.bounds, models.fitSpheres, width / height)
    renderer.render(scene, camera)
  }

  function animate(timestamp) {
    if (disposed) return

    if (previousFrameTime !== undefined) {
      const frameDelta = Math.max(0, (timestamp - previousFrameTime) / 1000)
      elapsedTime += Math.min(frameDelta, maximumFrameDelta)
    }
    previousFrameTime = timestamp

    models?.updateAnimation(elapsedTime)
    renderer.render(scene, camera)
    animationFrameId = window.requestAnimationFrame(animate)
  }

  const resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(viewport)
  resize()
  animationFrameId = window.requestAnimationFrame(animate)

  loadFirstQuestionModels(animationSettings)
    .then((loadedModels) => {
      if (disposed) {
        loadedModels.dispose()
        return
      }

      models = loadedModels
      scene.add(models.root)
      resize()
    })
    .catch((error) => {
      console.error('Unable to load the first-question GLB models:', error)
    })

  return function dispose() {
    if (disposed) return
    disposed = true
    window.cancelAnimationFrame(animationFrameId)
    resizeObserver.disconnect()
    models?.dispose()
    models = undefined
    scene.clear()
    renderer.dispose()
    renderer.domElement.remove()
  }
}
