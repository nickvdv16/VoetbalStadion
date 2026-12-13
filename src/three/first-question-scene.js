import * as THREE from 'three'
import { createFirstQuestionCamera, fitFirstQuestionCamera } from './first-question-camera.js'
import { createFirstQuestionLighting } from './first-question-lighting.js'
import { createFirstQuestionModels } from './first-question-models.js'

const animationSettings = Object.freeze({
  carAngularSpeed: 0.6,
  roadWidth: 0.5,
  globeFloatAmplitude: 0.12,
  globeFloatAngularSpeed: 1.2,
})
const maximumFrameDelta = 0.05

export function mountFirstQuestionScene(viewport, assetScenes) {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#f4f5f2')

  const camera = createFirstQuestionCamera()
  const models = createFirstQuestionModels(assetScenes, animationSettings)
  let renderer
  let disposed = false
  let resizeObserver
  let animationFrameId
  let previousFrameTime
  let elapsedTime = 0

  function dispose() {
    if (disposed) return
    disposed = true
    if (animationFrameId !== undefined) window.cancelAnimationFrame(animationFrameId)
    resizeObserver?.disconnect()
    models.dispose()
    scene.clear()
    if (renderer) {
      renderer.dispose()
      renderer.domElement.remove()
    }
  }

  function resize() {
    if (disposed) return
    const { width, height } = viewport.getBoundingClientRect()
    if (!width || !height) return

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
    renderer.setSize(width, height, false)
    fitFirstQuestionCamera(camera, models.bounds, models.fitSpheres, width / height)
    renderer.render(scene, camera)
  }

  function animate(timestamp) {
    if (disposed) return

    if (previousFrameTime !== undefined) {
      const frameDelta = Math.max(0, (timestamp - previousFrameTime) / 1000)
      elapsedTime += Math.min(frameDelta, maximumFrameDelta)
    }
    previousFrameTime = timestamp

    models.updateAnimation(elapsedTime)
    renderer.render(scene, camera)
    animationFrameId = window.requestAnimationFrame(animate)
  }

  try {
    renderer = new THREE.WebGLRenderer({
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
    scene.add(models.root)
    resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(viewport)
    resize()
    animationFrameId = window.requestAnimationFrame(animate)
  } catch (error) {
    dispose()
    throw error
  }

  return dispose
}
