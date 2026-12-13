import * as THREE from 'three'

const viewDirection = new THREE.Vector3(0.18, 0.2, 1).normalize()

export function createSecondQuestionCamera() {
  return new THREE.PerspectiveCamera(36, 1, 0.1, 100)
}

export function fitSecondQuestionCamera(camera, bounds, aspect) {
  if (!Number.isFinite(aspect) || aspect <= 0) return

  const sphere = bounds.getBoundingSphere(new THREE.Sphere())
  const verticalFov = THREE.MathUtils.degToRad(camera.fov)
  const horizontalFov = 2 * Math.atan(Math.tan(verticalFov / 2) * aspect)
  const limitingFov = Math.min(verticalFov, horizontalFov)
  const distance = (sphere.radius / Math.sin(limitingFov / 2)) * 1.18

  camera.aspect = aspect
  camera.position.copy(sphere.center).addScaledVector(viewDirection, distance)
  camera.near = Math.max(0.05, distance - sphere.radius * 1.5)
  camera.far = distance + sphere.radius * 1.5
  camera.lookAt(sphere.center)
  camera.updateProjectionMatrix()
}
