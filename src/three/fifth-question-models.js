import * as THREE from 'three'

const targetPhoneHeight = 7.6
const phoneTilt = new THREE.Euler(
  THREE.MathUtils.degToRad(-4),
  THREE.MathUtils.degToRad(12),
  0,
)

function getBounds(root) {
  root.updateWorldMatrix(true, true)
  return new THREE.Box3().setFromObject(root)
}

function findDisplaySurface(root) {
  root.updateWorldMatrix(true, true)
  let display
  let largestArea = 0

  root.traverse((object) => {
    if (!object.isMesh || !object.geometry?.attributes.position) return

    object.geometry.computeBoundingBox()
    const geometryBounds = object.geometry.boundingBox
    const size = geometryBounds.getSize(new THREE.Vector3())
    const largestDimension = Math.max(size.x, size.y)
    if (
      size.x <= 1
      || size.y <= 1
      || size.z > largestDimension * 0.0001
    ) return

    const center = geometryBounds.getCenter(new THREE.Vector3())
      .applyMatrix4(object.matrixWorld)
    if (center.z <= 0) return

    const area = size.x * size.y
    if (area > largestArea) {
      display = object
      largestArea = area
    }
  })

  if (!display) {
    throw new Error('Unable to locate the iPhone display surface.')
  }
  return display
}

export function createFifthQuestionModels(assets) {
  const iphone = assets?.iphone
  if (!iphone?.isObject3D) {
    throw new Error('The iPhone model asset is required to build Question 5.')
  }
  const display = findDisplaySurface(iphone)

  const root = new THREE.Group()
  root.name = 'fifth-question-models'
  const orientation = new THREE.Group()
  orientation.name = 'iphone-orientation'
  orientation.rotation.copy(phoneTilt)

  iphone.traverse((object) => {
    if (!object.isMesh) return
    object.castShadow = true
    object.receiveShadow = true
  })
  orientation.add(iphone)
  root.add(orientation)

  const initialBounds = getBounds(root)
  const initialHeight = initialBounds.getSize(new THREE.Vector3()).y
  if (!Number.isFinite(initialHeight) || initialHeight <= 0) {
    root.clear()
    throw new Error('The iPhone model has invalid bounds.')
  }

  root.scale.setScalar(targetPhoneHeight / initialHeight)
  const scaledBounds = getBounds(root)
  const scaledCenter = scaledBounds.getCenter(new THREE.Vector3())
  root.position.set(
    -scaledCenter.x,
    -scaledBounds.min.y,
    -scaledCenter.z,
  )
  root.updateWorldMatrix(true, true)

  let disposed = false
  return {
    root,
    display,
    bounds: getBounds(root),
    dispose() {
      if (disposed) return
      disposed = true
      root.clear()
    },
  }
}
