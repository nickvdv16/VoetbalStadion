import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createFirstQuestionRoad } from './first-question-road.js'

const earthDiameter = 2.7
const carLengthRatio = 0.24
const ringRadiusRatio = 1.34

function getModelBounds(model) {
  model.updateWorldMatrix(true, true)
  return new THREE.Box3().setFromObject(model)
}

function centerModel(model, bounds, baseAtGround = false) {
  const center = bounds.getCenter(new THREE.Vector3())
  model.position.x -= center.x
  model.position.z -= center.z
  model.position.y -= baseAtGround ? bounds.min.y : center.y
  model.updateWorldMatrix(true, true)
}

function enableModelShadows(model) {
  model.traverse((object) => {
    if (!object.isMesh) return

    object.castShadow = true
    object.receiveShadow = true
  })
}

function normalizeModel(model, targetLength, baseAtGround) {
  enableModelShadows(model)

  const normalizedRoot = new THREE.Group()
  normalizedRoot.add(model)
  const initialBounds = getModelBounds(normalizedRoot)
  const initialSize = initialBounds.getSize(new THREE.Vector3())
  const scale = targetLength / Math.max(initialSize.x, initialSize.z)
  normalizedRoot.scale.setScalar(scale)
  normalizedRoot.updateWorldMatrix(true, true)

  const scaledBounds = getModelBounds(normalizedRoot)
  centerModel(normalizedRoot, scaledBounds, baseAtGround)
  return {
    root: normalizedRoot,
    bounds: getModelBounds(normalizedRoot),
    unscaledSize: initialSize,
  }
}

function disposeMaterial(material, disposedMaterials, disposedTextures) {
  if (!material || disposedMaterials.has(material)) return

  disposedMaterials.add(material)
  for (const value of Object.values(material)) {
    if (value?.isTexture && !disposedTextures.has(value)) {
      disposedTextures.add(value)
      value.dispose()
    }
  }
  material.dispose()
}

function disposeModelResources(root) {
  const disposedMaterials = new Set()
  const disposedTextures = new Set()
  const disposedGeometries = new Set()

  root.traverse((object) => {
    if (!object.isMesh) return

    if (object.geometry && !disposedGeometries.has(object.geometry)) {
      disposedGeometries.add(object.geometry)
      object.geometry.dispose()
    }
    const materials = Array.isArray(object.material) ? object.material : [object.material]
    materials.forEach((material) => disposeMaterial(material, disposedMaterials, disposedTextures))
  })

}

function disposeGltf(gltf) {
  if (!gltf?.scene) return
  disposeModelResources(gltf.scene)
}

export async function loadFirstQuestionModels({
  carAngularSpeed,
  roadWidth,
  globeFloatAmplitude,
  globeFloatAngularSpeed,
}) {
  const loader = new GLTFLoader()
  const results = await Promise.allSettled([
    loader.loadAsync('/models/earth.glb'),
    loader.loadAsync('/models/beetle.glb'),
  ])
  const failed = results.find((result) => result.status === 'rejected')

  if (failed) {
    results.forEach((result) => {
      if (result.status === 'fulfilled') disposeGltf(result.value)
    })
    throw failed.reason
  }

  const earthGltf = results[0].value
  const beetleGltf = results[1].value
  const root = new THREE.Group()
  let earth
  let beetle
  let road

  try {
    const earthInfo = normalizeModel(earthGltf.scene, earthDiameter, false)
    earth = earthInfo.root
    const earthRadius = Math.max(
      earthInfo.bounds.getSize(new THREE.Vector3()).x,
      earthInfo.bounds.getSize(new THREE.Vector3()).y,
      earthInfo.bounds.getSize(new THREE.Vector3()).z,
    ) / 2
    const ringRadius = earthRadius * ringRadiusRatio
    road = createFirstQuestionRoad(ringRadius, roadWidth)
    const carPathRadius = ringRadius

    const carLength = earthDiameter * carLengthRatio
    const beetleInfo = normalizeModel(beetleGltf.scene, carLength, true)
    beetle = beetleInfo.root
    const longAxisIsX = beetleInfo.unscaledSize.x >= beetleInfo.unscaledSize.z
    const longAxisCorrection = longAxisIsX ? 0 : Math.PI / 2
    const forwardAxisCorrection = longAxisCorrection + Math.PI
    const reverseTravelRotation = Math.PI
    beetle.rotation.y = forwardAxisCorrection + reverseTravelRotation
    beetle.position.set(0, road.surfaceY, carPathRadius)
    beetle.updateWorldMatrix(true, true)

    root.add(earth, road.root, beetle)
    root.updateWorldMatrix(true, true)
    const beetleBounds = getModelBounds(beetle)
    const beetleSphere = beetleBounds.getBoundingSphere(new THREE.Sphere())

    let disposed = false
    return {
      root,
      bounds: getModelBounds(root),
      fitSpheres: [
        {
          center: earthInfo.bounds.getCenter(new THREE.Vector3()),
          radius: earthRadius,
        },
        {
          center: new THREE.Vector3(0, road.surfaceY / 2, 0),
          radius: road.outerRadius + road.surfaceY,
        },
        {
          center: beetleSphere.center,
          radius: beetleSphere.radius,
        },
      ],
      dispose() {
        if (disposed) return
        disposed = true
        disposeModelResources(root)
      },
      updateAnimation(elapsedTime) {
        const carAngle = (-elapsedTime * carAngularSpeed) % (Math.PI * 2)
        beetle.position.set(
          carPathRadius * Math.sin(carAngle),
          road.surfaceY,
          carPathRadius * Math.cos(carAngle),
        )
        beetle.rotation.y = carAngle + forwardAxisCorrection + reverseTravelRotation
        earth.position.y = globeFloatAmplitude * Math.sin(elapsedTime * globeFloatAngularSpeed)
        root.updateMatrixWorld(true)
      },
    }
  } catch (error) {
    root.add(earth ?? earthGltf.scene)
    if (road) root.add(road.root)
    root.add(beetle ?? beetleGltf.scene)
    disposeModelResources(root)
    throw error
  }
}
