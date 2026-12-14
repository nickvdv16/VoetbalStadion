import * as THREE from 'three'

const dashLength = 0.18
const gapLength = 0.12
const dashRadius = 0.025
const dashAxis = new THREE.Vector3(0, 1, 0)

export function createSecondQuestionFlightPath({
  start,
  end,
  peakY,
}) {
  const pathStart = start.clone()
  const pathEnd = end.clone()
  if (pathStart.distanceToSquared(pathEnd) <= Number.EPSILON) {
    throw new Error('The flight path endpoints must be different.')
  }

  const controlFraction = 0.35
  const controlY = (8 * peakY - pathStart.y - pathEnd.y) / 6
  const controlOne = new THREE.Vector3().lerpVectors(pathStart, pathEnd, controlFraction)
  const controlTwo = new THREE.Vector3().lerpVectors(pathStart, pathEnd, 1 - controlFraction)
  controlOne.y = controlY
  controlTwo.y = controlY
  const curve = new THREE.CubicBezierCurve3(pathStart, controlOne, controlTwo, pathEnd)
  const curveLength = curve.getLength()
  if (!Number.isFinite(curveLength) || curveLength <= 0) {
    throw new Error('The flight path must have a positive finite length.')
  }

  const dashCount = Math.ceil(curveLength / (dashLength + gapLength))
  const geometry = new THREE.CylinderGeometry(
    dashRadius,
    dashRadius,
    1,
    8,
  )
  const material = new THREE.MeshStandardMaterial({
    color: '#818681',
    roughness: 0.85,
    metalness: 0,
  })
  const dashes = new THREE.InstancedMesh(geometry, material, dashCount)
  dashes.name = 'flight-path-dashes'
  dashes.castShadow = false
  dashes.receiveShadow = false

  const position = new THREE.Vector3()
  const tangent = new THREE.Vector3()
  const rotation = new THREE.Quaternion()
  const scale = new THREE.Vector3(1, 1, 1)
  const transform = new THREE.Object3D()

  for (let index = 0; index < dashCount; index += 1) {
    const distance = index * (dashLength + gapLength)
    const currentDashLength = Math.min(dashLength, curveLength - distance)
    const normalizedDistance = (distance + currentDashLength / 2) / curveLength
    curve.getPointAt(normalizedDistance, position)
    curve.getTangentAt(normalizedDistance, tangent).normalize()
    rotation.setFromUnitVectors(dashAxis, tangent)
    scale.set(1, currentDashLength, 1)
    transform.position.copy(position)
    transform.quaternion.copy(rotation)
    transform.scale.copy(scale)
    transform.updateMatrix()
    dashes.setMatrixAt(index, transform.matrix)
  }
  dashes.instanceMatrix.needsUpdate = true

  const root = new THREE.Group()
  root.name = 'flight-path'
  root.add(dashes)

  let disposed = false
  return {
    curve,
    root,
    dashCount,
    dashLength,
    gapLength,
    dispose() {
      if (disposed) return
      disposed = true
      geometry.dispose()
      material.dispose()
      root.clear()
    },
  }
}
