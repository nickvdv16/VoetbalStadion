import * as THREE from 'three'
import { createSecondQuestionCamera, fitSecondQuestionCamera } from './second-question-camera.js'
import { createSecondQuestionLighting } from './second-question-lighting.js'
import { createThirdQuestionModels } from './third-question-models.js'
import { createThirdQuestionWaterAnimation } from './third-question-water-animation.js'

function createRenderer() {
  return new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
  })
}

function createSceneResizeObserver(callback) {
  return new ResizeObserver(callback)
}

function requestSceneFrame(callback) {
  return window.requestAnimationFrame(callback)
}

function cancelSceneFrame(animationFrameId) {
  window.cancelAnimationFrame(animationFrameId)
}

export function mountThirdQuestionScene(
  viewport,
  assetScenes,
  {
    createRenderer: createRendererInstance = createRenderer,
    createResizeObserver = createSceneResizeObserver,
    requestAnimationFrame: requestFrame = requestSceneFrame,
    cancelAnimationFrame: cancelFrame = cancelSceneFrame,
  } = {},
) {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#f4f5f2')
  const camera = createSecondQuestionCamera()
  let renderer
  let models
  let water
  let ground
  let resizeObserver
  let animationFrameId
  let previousFrameTime
  let disposed = false

  function dispose() {
    if (disposed) return
    disposed = true
    if (animationFrameId !== undefined) cancelFrame(animationFrameId)
    resizeObserver?.disconnect()
    water?.dispose()
    models?.dispose()
    if (ground) {
      ground.geometry.dispose()
      ground.material.dispose()
      ground = undefined
    }
    scene.clear()
    if (renderer) {
      const canvas = renderer.domElement
      renderer.dispose()
      canvas.remove()
      renderer = undefined
    }
  }

  function animate(timestamp) {
    if (disposed) return

    let frameDelta = 0
    if (previousFrameTime !== undefined && Number.isFinite(timestamp)) {
      frameDelta = Math.min(
        Math.max(0, (timestamp - previousFrameTime) / 1000),
        0.05,
      )
    }
    previousFrameTime = timestamp
    water.update(frameDelta)
    renderer.render(scene, camera)
    animationFrameId = requestFrame(animate)
  }

  function resizeAndRender() {
    if (disposed || !renderer || !models) return
    const { width, height } = viewport.getBoundingClientRect()
    if (!width || !height) return

    const pixelRatio = typeof window === 'undefined'
      ? 1
      : Math.min(window.devicePixelRatio || 1, 1.5)
    renderer.setPixelRatio(pixelRatio)
    renderer.setSize(width, height, false)
    fitSecondQuestionCamera(camera, models.bounds, width / height)
    renderer.render(scene, camera)
  }

  try {
    renderer = createRendererInstance()
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.08
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    renderer.domElement.style.display = 'block'
    renderer.domElement.style.width = '100%'
    renderer.domElement.style.height = '100%'
    viewport.appendChild(renderer.domElement)

    createSecondQuestionLighting(scene)
    models = createThirdQuestionModels(assetScenes)
    const sceneSize = models.bounds.getSize(new THREE.Vector3())
    ground = new THREE.Mesh(
      new THREE.PlaneGeometry(
        Math.max(sceneSize.x + 3, 10),
        Math.max(sceneSize.z + 3, 8),
      ),
      new THREE.MeshStandardMaterial({
        color: '#f4f5f2',
        roughness: 1,
      }),
    )
    ground.name = 'scene-ground'
    ground.rotation.x = -Math.PI / 2
    ground.position.y = -0.02
    ground.receiveShadow = true
    scene.add(ground, models.root)

    water = createThirdQuestionWaterAnimation(models.emitterPoints, models.trayY)
    scene.add(water.mesh)
    resizeObserver = createResizeObserver(resizeAndRender)
    resizeObserver.observe(viewport)
    resizeAndRender()
    animationFrameId = requestFrame(animate)
  } catch (error) {
    dispose()
    throw error
  }

  return dispose
}
