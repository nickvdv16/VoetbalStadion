import * as THREE from 'three'
import { createSecondQuestionCamera, fitSecondQuestionCamera } from './second-question-camera.js'
import { createSecondQuestionLighting } from './second-question-lighting.js'
import { createFourthQuestionModels } from './fourth-question-models.js'

function createRenderer() {
  return new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
  })
}

function createSceneResizeObserver(callback) {
  return new ResizeObserver(callback)
}

export function mountFourthQuestionScene(
  viewport,
  {
    initialAnswer = 0,
    createRenderer: createRendererInstance = createRenderer,
    createResizeObserver = createSceneResizeObserver,
  } = {},
) {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#f4f5f2')
  const camera = createSecondQuestionCamera()
  camera.zoom = 1.35
  let renderer
  let models
  let ground
  let resizeObserver
  let disposed = false

  function dispose() {
    if (disposed) return
    disposed = true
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
    models = createFourthQuestionModels()
    models.setAnswer(initialAnswer)
    ground = new THREE.Mesh(
      new THREE.PlaneGeometry(17, 12),
      new THREE.MeshStandardMaterial({
        color: '#e5e9df',
        roughness: 1,
      }),
    )
    ground.name = 'scene-ground'
    ground.rotation.x = -Math.PI / 2
    ground.position.y = -0.03
    ground.receiveShadow = true
    scene.add(ground, models.root)

    resizeObserver = createResizeObserver(resizeAndRender)
    resizeObserver.observe(viewport)
    resizeAndRender()
  } catch (error) {
    dispose()
    throw error
  }

  return {
    setAnswer(answer) {
      if (disposed || !models.setAnswer(answer)) return false
      renderer.render(scene, camera)
      return true
    },
    dispose,
  }
}
