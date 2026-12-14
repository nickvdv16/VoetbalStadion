import * as THREE from 'three'
import { createSecondQuestionCamera, fitSecondQuestionCamera } from './second-question-camera.js'
import { createSecondQuestionLighting } from './second-question-lighting.js'
import { createSecondQuestionModels } from './second-question-models.js'
import { createSecondQuestionAirplaneAnimation } from './second-question-airplane-animation.js'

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

export function mountSecondQuestionScene(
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
  let ground
  let resizeObserver
  let animation
  let animationFrameId
  let previousFrameTime
  let disposed = false

  function dispose() {
    if (disposed) return
    disposed = true
    if (animationFrameId !== undefined) cancelFrame(animationFrameId)
    resizeObserver?.disconnect()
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
    animation.update(frameDelta)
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
    models = createSecondQuestionModels(assetScenes)
    const sceneSize = models.bounds.getSize(new THREE.Vector3())
    const sceneCenter = models.bounds.getCenter(new THREE.Vector3())
    ground = new THREE.Mesh(
      new THREE.PlaneGeometry(
        Math.max(sceneSize.x + 3, 10),
        Math.max(sceneSize.z + 5, 9),
      ),
      new THREE.MeshStandardMaterial({
        color: '#f4f5f2',
        roughness: 1,
      }),
    )
    ground.name = 'scene-ground'
    ground.rotation.x = -Math.PI / 2
    ground.position.set(sceneCenter.x, 0, sceneCenter.z)
    ground.receiveShadow = true
    scene.add(ground, models.root)

    animation = createSecondQuestionAirplaneAnimation(models.airplane, models.flightPath, {
      pathOffsetY: models.airplanePathOffsetY,
    })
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
