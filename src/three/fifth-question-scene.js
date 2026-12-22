import * as THREE from 'three'
import { createSecondQuestionCamera, fitSecondQuestionCamera } from './second-question-camera.js'
import { createSecondQuestionLighting } from './second-question-lighting.js'
import { createFifthQuestionModels } from './fifth-question-models.js'
import { createFifthQuestionChargingAnimation } from './fifth-question-charging-animation.js'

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

export function mountFifthQuestionScene(
  viewport,
  assetScenes,
  {
    initialAnswer = 0,
    createRenderer: createRendererInstance = createRenderer,
    createResizeObserver = createSceneResizeObserver,
    requestAnimationFrame: requestFrame = requestSceneFrame,
    cancelAnimationFrame: cancelFrame = cancelSceneFrame,
    createChargingAnimation: createChargingAnimationInstance = createFifthQuestionChargingAnimation,
  } = {},
) {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#f4f5f2')
  const camera = createSecondQuestionCamera()
  let renderer
  let models
  let chargingAnimation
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
    chargingAnimation?.dispose()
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
    chargingAnimation.update(frameDelta)
    renderer.render(scene, camera)
    animationFrameId = requestFrame(animate)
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
    models = createFifthQuestionModels(assetScenes)
    chargingAnimation = createChargingAnimationInstance(models.display, {
      initialAnswer,
    })
    ground = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 10),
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

    resizeObserver = createResizeObserver(resizeAndRender)
    resizeObserver.observe(viewport)
    resizeAndRender()
    animationFrameId = requestFrame(animate)
  } catch (error) {
    dispose()
    throw error
  }

  return {
    setAnswer(answer) {
      if (disposed) return false
      chargingAnimation.setAnswer(answer)
      return true
    },
    dispose,
  }
}
