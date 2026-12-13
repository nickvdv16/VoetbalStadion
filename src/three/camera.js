import * as THREE from 'three'

export function createLandingCamera() {
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 500)
  camera.position.set(0, 6.5, 70)
  camera.lookAt(0, 6.5, 0)
  return camera
}

export function fitCameraToModel(camera, modelInfo) {
  if (!modelInfo) return

  const { facade, portal, complete } = modelInfo
  const target = facade?.center?.clone() ?? portal?.center?.clone() ?? complete.center.clone()
  const modelWidth = Math.max(
    complete.size.x,
    facade?.size.x ?? complete.size.x,
  )

  camera.position.set(
    target.x - modelWidth * 0.18,
    Math.max(5.2, target.y - complete.size.y * 0.08),
    target.z + 34,
  )
  const lookTarget = new THREE.Vector3(
    target.x + modelWidth * 0.12,
    target.y - complete.size.y * 0.04,
    target.z - 2,
  )
  camera.lookAt(lookTarget)
  camera.updateProjectionMatrix()
  return lookTarget
}
