import * as THREE from 'three'

const targetHeight = 5.2
const showerYaw = THREE.MathUtils.degToRad(20)
const showerHeadMinimumHeight = 0.65
const showerHeadBandHeight = 0.06
const showerHeadBucketHeight = 0.01
const emitterClearance = 0.012
const trayHeightRange = 0.4
const minimumTrayAreaRatio = 0.04

function getBounds(root) {
  root.updateWorldMatrix(true, true)
  return new THREE.Box3().setFromObject(root)
}

function forEachTriangle(root, callback) {
  root.updateWorldMatrix(true, true)
  const first = new THREE.Vector3()
  const second = new THREE.Vector3()
  const third = new THREE.Vector3()
  const edgeA = new THREE.Vector3()
  const edgeB = new THREE.Vector3()
  const normal = new THREE.Vector3()
  const center = new THREE.Vector3()

  root.traverse((object) => {
    if (!object.isMesh || !object.geometry?.attributes.position) return

    const geometry = object.geometry
    const positions = geometry.attributes.position
    const indices = geometry.index
    const start = geometry.drawRange.start
    const availableCount = indices ? indices.count : positions.count
    const count = Math.min(geometry.drawRange.count, availableCount - start)
    const end = start + count - (count % 3)

    for (let offset = start; offset < end; offset += 3) {
      const firstIndex = indices ? indices.getX(offset) : offset
      const secondIndex = indices ? indices.getX(offset + 1) : offset + 1
      const thirdIndex = indices ? indices.getX(offset + 2) : offset + 2
      first.set(
        positions.getX(firstIndex),
        positions.getY(firstIndex),
        positions.getZ(firstIndex),
      ).applyMatrix4(object.matrixWorld)
      second.set(
        positions.getX(secondIndex),
        positions.getY(secondIndex),
        positions.getZ(secondIndex),
      ).applyMatrix4(object.matrixWorld)
      third.set(
        positions.getX(thirdIndex),
        positions.getY(thirdIndex),
        positions.getZ(thirdIndex),
      ).applyMatrix4(object.matrixWorld)

      edgeA.subVectors(second, first)
      edgeB.subVectors(third, first)
      normal.crossVectors(edgeA, edgeB)
      const doubleArea = normal.length()
      if (doubleArea === 0) continue

      center.copy(first).add(second).add(third).multiplyScalar(1 / 3)
      callback(
        center,
        normal.y / doubleArea,
        doubleArea / 2,
        first,
        second,
        third,
      )
    }
  })
}

function radicalInverse(value, base) {
  let inverseBase = 1 / base
  let result = 0
  while (value > 0) {
    result += (value % base) * inverseBase
    value = Math.floor(value / base)
    inverseBase /= base
  }
  return result
}

export function findShowerheadEmitterPoints(root, streamCount = 16) {
  if (!Number.isInteger(streamCount) || streamCount < 1) {
    throw new RangeError('The shower water stream count must be a positive integer.')
  }

  const bounds = getBounds(root)
  const size = bounds.getSize(new THREE.Vector3())
  const minimumY = bounds.min.y + size.y * showerHeadMinimumHeight
  const bucketSize = size.y * showerHeadBucketHeight
  const windowSize = Math.max(1, Math.ceil(showerHeadBandHeight / showerHeadBucketHeight))
  const candidateFaces = []
  const buckets = new Map()

  forEachTriangle(root, (center, normalY, area, first, second, third) => {
    if (normalY >= -0.75 || center.y < minimumY) return

    const bucket = Math.floor((center.y - bounds.min.y) / bucketSize)
    const projectedArea = area * Math.abs(normalY)
    const face = {
      center: center.clone(),
      vertices: [first.clone(), second.clone(), third.clone()],
      projectedArea,
      bucket,
    }
    candidateFaces.push(face)
    const bucketArea = buckets.get(bucket) ?? 0
    buckets.set(bucket, bucketArea + projectedArea)
  })

  if (!candidateFaces.length) {
    throw new Error('Unable to locate the showerhead underside in the shower model.')
  }

  let selectedBandStart
  let selectedBandArea = 0
  for (const start of buckets.keys()) {
    let bandArea = 0
    for (let offset = 0; offset < windowSize; offset += 1) {
      bandArea += buckets.get(start + offset) ?? 0
    }
    if (bandArea > selectedBandArea) {
      selectedBandStart = start
      selectedBandArea = bandArea
    }
  }

  const showerheadFaces = candidateFaces
    .filter(({ bucket }) => (
      bucket >= selectedBandStart
      && bucket < selectedBandStart + windowSize
    ))
    .sort((first, second) => first.center.x - second.center.x)
  const totalArea = showerheadFaces.reduce(
    (sum, face) => sum + face.projectedArea,
    0,
  )
  let faceIndex = 0
  let accumulatedArea = showerheadFaces[0].projectedArea
  const verticalOffset = size.y * emitterClearance

  return Array.from({ length: streamCount }, (_, index) => {
    const targetArea = ((index + 0.5) / streamCount) * totalArea
    while (
      faceIndex < showerheadFaces.length - 1
      && accumulatedArea < targetArea
    ) {
      faceIndex += 1
      accumulatedArea += showerheadFaces[faceIndex].projectedArea
    }

    const [first, second, third] = showerheadFaces[faceIndex].vertices
    const rootU = Math.sqrt(radicalInverse(index + 1, 2))
    const v = radicalInverse(index + 1, 3)
    const firstWeight = 1 - rootU
    const secondWeight = rootU * (1 - v)
    const thirdWeight = rootU * v
    return first.clone()
      .multiplyScalar(firstWeight)
      .addScaledVector(second, secondWeight)
      .addScaledVector(third, thirdWeight)
      .add(new THREE.Vector3(0, -verticalOffset, 0))
  })
}

export function findShowerTrayHeight(root) {
  const bounds = getBounds(root)
  const size = bounds.getSize(new THREE.Vector3())
  const footprint = size.x * size.z
  if (!footprint || !size.y) return undefined

  const bucketSize = size.y * 0.02
  const surfaceBuckets = new Map()
  forEachTriangle(root, (center, normalY, area) => {
    if (normalY < 0.85 || center.y > bounds.min.y + size.y * trayHeightRange) return

    const bucket = Math.round(center.y / bucketSize)
    const surface = surfaceBuckets.get(bucket) ?? { area: 0, weightedHeight: 0 }
    surface.area += area
    surface.weightedHeight += center.y * area
    surfaceBuckets.set(bucket, surface)
  })

  let largestSurface
  for (const surface of surfaceBuckets.values()) {
    if (!largestSurface || surface.area > largestSurface.area) {
      largestSurface = surface
    }
  }

  if (!largestSurface || largestSurface.area < footprint * minimumTrayAreaRatio) {
    return undefined
  }

  return largestSurface.weightedHeight / largestSurface.area
}

function createFallbackTray(root, bounds) {
  const size = bounds.getSize(new THREE.Vector3())
  const width = Math.max(size.x * 0.7, 1.2)
  const depth = Math.max(size.z * 0.7, 1.2)
  const thickness = 0.08
  const geometry = new THREE.BoxGeometry(width, thickness, depth)
  const material = new THREE.MeshStandardMaterial({
    color: '#e5e7e2',
    roughness: 0.9,
  })
  const tray = new THREE.Mesh(geometry, material)
  tray.name = 'shower-tray'
  tray.position.y = thickness / 2
  tray.receiveShadow = true
  root.add(tray)

  return {
    height: thickness,
    dispose() {
      geometry.dispose()
      material.dispose()
    },
  }
}

export function createThirdQuestionModels(assets, { height = targetHeight, streamCount = 16 } = {}) {
  const shower = assets?.shower
  if (!shower?.isObject3D) {
    throw new Error('The shower model asset is required to build Question 3.')
  }
  if (!Number.isFinite(height) || height <= 0) {
    throw new RangeError('The normalized shower height must be a positive number.')
  }

  const root = new THREE.Group()
  root.name = 'shower-root'
  const orientation = new THREE.Group()
  orientation.name = 'shower-orientation'
  orientation.rotation.y = showerYaw
  shower.traverse((object) => {
    if (!object.isMesh) return
    object.castShadow = true
    object.receiveShadow = true
  })
  orientation.add(shower)
  root.add(orientation)
  const originalBounds = getBounds(root)
  const originalSize = originalBounds.getSize(new THREE.Vector3())
  if (!originalSize.y) throw new Error('The shower model has no measurable height.')

  root.scale.setScalar(height / originalSize.y)
  const scaledBounds = getBounds(root)
  const scaledCenter = scaledBounds.getCenter(new THREE.Vector3())
  root.position.set(-scaledCenter.x, -scaledBounds.min.y, -scaledCenter.z)
  root.updateWorldMatrix(true, true)

  const showerBounds = getBounds(root)
  const emitterPoints = findShowerheadEmitterPoints(root, streamCount)
  let trayY = findShowerTrayHeight(root)
  let fallbackTray
  if (trayY === undefined) {
    fallbackTray = createFallbackTray(root, showerBounds)
    trayY = fallbackTray.height
  }

  let disposed = false
  return {
    root,
    bounds: getBounds(root),
    emitterPoints,
    trayY,
    dispose() {
      if (disposed) return
      disposed = true
      fallbackTray?.dispose()
      root.clear()
    },
  }
}
