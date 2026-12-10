import * as THREE from 'three'

const viewDirection = new THREE.Vector3(3.2, 3.2, 8).normalize()

export function createFirstQuestionCamera() {
  return new THREE.PerspectiveCamera(36, 1, 0.1, 100)
}

export function fitFirstQuestionCamera(camera, bounds, fitSpheres, aspect) {
  const sphere = bounds.getBoundingSphere(new THREE.Sphere())
  const verticalFov = THREE.MathUtils.degToRad(camera.fov)
  const horizontalFov = 2 * Math.atan(Math.tan(verticalFov / 2) * aspect)
  const forward = viewDirection.clone().negate()
  const right = forward.clone().cross(new THREE.Vector3(0, 1, 0)).normalize()
  const up = right.clone().cross(forward).normalize()
  const center = sphere.center
  let requiredDistance = 0
  let depthExtent = 0

  for (const fitSphere of fitSpheres) {
    const offset = fitSphere.center.clone().sub(center)
    const depth = offset.dot(viewDirection)
    const horizontal = Math.abs(offset.dot(right))
    const vertical = Math.abs(offset.dot(up))
    const horizontalTan = Math.tan(horizontalFov / 2)
    const verticalTan = Math.tan(verticalFov / 2)
    const horizontalRadius = fitSphere.radius * Math.sqrt(1 + horizontalTan ** 2)
    const verticalRadius = fitSphere.radius * Math.sqrt(1 + verticalTan ** 2)

    requiredDistance = Math.max(
      requiredDistance,
      depth + fitSphere.radius + 0.1,
      depth + (horizontal + horizontalRadius) / horizontalTan,
      depth + (vertical + verticalRadius) / verticalTan,
    )
    depthExtent = Math.max(depthExtent, Math.abs(depth) + fitSphere.radius)
  }

  const previousFitDistance = (sphere.radius / Math.sin(Math.min(verticalFov, horizontalFov) / 2)) * 1.16
  const closerByThirtyPercent = previousFitDistance / 1.3
  const distance = Math.max(requiredDistance * 1.035, closerByThirtyPercent)

  camera.aspect = aspect
  camera.position.copy(center).addScaledVector(viewDirection, distance)
  camera.near = Math.max(0.05, distance - depthExtent - 0.1)
  camera.far = distance + depthExtent + 0.1
  camera.lookAt(center)
  camera.updateProjectionMatrix()
}
