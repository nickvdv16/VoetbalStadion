import * as THREE from 'three'

const defaultDropsPerStream = 6
const dropFallSpeed = 2
const dropRadius = 0.018
const trayClearance = 0.045

export function createThirdQuestionWaterAnimation(
  emitterPoints,
  trayY,
  { dropsPerStream = defaultDropsPerStream, fallSpeed = dropFallSpeed } = {},
) {
  if (!emitterPoints?.length) {
    throw new Error('At least one showerhead emitter point is required.')
  }
  if (!Number.isFinite(trayY)) {
    throw new TypeError('A finite shower tray height is required.')
  }
  if (!Number.isInteger(dropsPerStream) || dropsPerStream < 1) {
    throw new RangeError('The water drops per stream must be a positive integer.')
  }
  if (!Number.isFinite(fallSpeed) || fallSpeed <= 0) {
    throw new RangeError('The water fall speed must be a positive number.')
  }

  const streamCount = emitterPoints.length
  const dropCount = streamCount * dropsPerStream
  const phases = Array.from(
    { length: dropCount },
    (_, index) => Math.floor(index / streamCount) / dropsPerStream,
  )
  const startHeights = emitterPoints.map((point) => point.y - dropRadius)
  const endHeight = trayY + dropRadius + trayClearance
  const travelDistances = startHeights.map((height) => height - endHeight)
  if (travelDistances.some((distance) => distance <= 0)) {
    throw new RangeError('The showerhead must be above the shower tray.')
  }

  const geometry = new THREE.SphereGeometry(1, 5, 6)
  const material = new THREE.MeshBasicMaterial({
    color: '#91cfe8',
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
    toneMapped: false,
  })
  const droplets = new THREE.InstancedMesh(geometry, material, dropCount)
  droplets.name = 'shower-water-droplets'
  droplets.frustumCulled = false
  const matrix = new THREE.Matrix4()
  const transform = new THREE.Object3D()
  let disposed = false

  function update(deltaSeconds) {
    if (disposed) return
    const delta = Number.isFinite(deltaSeconds) ? Math.max(0, deltaSeconds) : 0

    for (let index = 0; index < dropCount; index += 1) {
      const streamIndex = index % streamCount
      const point = emitterPoints[streamIndex]
      const travelDistance = travelDistances[streamIndex]
      const duration = travelDistance / fallSpeed
      phases[index] = (phases[index] + delta / duration) % 1

      transform.position.set(
        point.x,
        startHeights[streamIndex] - phases[index] * travelDistance,
        point.z,
      )
      transform.scale.set(dropRadius, dropRadius * 2.8, dropRadius)
      transform.updateMatrix()
      droplets.setMatrixAt(index, transform.matrix)
    }

    droplets.instanceMatrix.needsUpdate = true
  }

  update(0)

  return {
    mesh: droplets,
    streamCount,
    dropCount,
    update,
    dispose() {
      if (disposed) return
      disposed = true
      geometry.dispose()
      material.dispose()
    },
  }
}
