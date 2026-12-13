import * as THREE from 'three'

const roadThickness = 0.035
const roadSegments = 192
const markingSpacing = 0.24
const markingWidth = 0.018
const markingThickness = 0.006

function addQuad(positions, a, b, c, d) {
  positions.push(...a, ...b, ...c, ...a, ...c, ...d)
}

function createRoadGeometry(innerRadius, outerRadius) {
  const positions = []
  const bottomY = 0
  const topY = roadThickness

  for (let index = 0; index < roadSegments; index += 1) {
    const angle = (index / roadSegments) * Math.PI * 2
    const nextAngle = ((index + 1) / roadSegments) * Math.PI * 2
    const sin = Math.sin(angle)
    const cos = Math.cos(angle)
    const nextSin = Math.sin(nextAngle)
    const nextCos = Math.cos(nextAngle)

    const outerTop = [outerRadius * sin, topY, outerRadius * cos]
    const outerBottom = [outerRadius * sin, bottomY, outerRadius * cos]
    const nextOuterTop = [outerRadius * nextSin, topY, outerRadius * nextCos]
    const nextOuterBottom = [outerRadius * nextSin, bottomY, outerRadius * nextCos]
    const innerTop = [innerRadius * sin, topY, innerRadius * cos]
    const innerBottom = [innerRadius * sin, bottomY, innerRadius * cos]
    const nextInnerTop = [innerRadius * nextSin, topY, innerRadius * nextCos]
    const nextInnerBottom = [innerRadius * nextSin, bottomY, innerRadius * nextCos]

    addQuad(positions, outerTop, nextOuterTop, nextInnerTop, innerTop)
    addQuad(positions, innerBottom, nextInnerBottom, nextOuterBottom, outerBottom)
    addQuad(positions, outerTop, outerBottom, nextOuterBottom, nextOuterTop)
    addQuad(positions, innerTop, nextInnerTop, nextInnerBottom, innerBottom)
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.computeVertexNormals()
  return geometry
}

export function createFirstQuestionRoad(radius, width) {
  const innerRadius = radius - width / 2
  const outerRadius = radius + width / 2
  const road = new THREE.Group()
  const roadSurface = new THREE.Mesh(
    createRoadGeometry(innerRadius, outerRadius),
    new THREE.MeshStandardMaterial({
      color: '#333634',
      roughness: 0.96,
      metalness: 0,
    }),
  )
  roadSurface.castShadow = true
  roadSurface.receiveShadow = true
  road.add(roadSurface)

  const circumference = Math.PI * 2 * radius
  const markingCount = Math.max(24, Math.round(circumference / markingSpacing))
  const dashLength = (circumference / markingCount) * 0.58
  const markings = new THREE.InstancedMesh(
    new THREE.BoxGeometry(dashLength, markingThickness, markingWidth),
    new THREE.MeshStandardMaterial({
      color: '#f4f5f2',
      roughness: 0.72,
      metalness: 0,
    }),
    markingCount,
  )
  const dashTransform = new THREE.Object3D()

  for (let index = 0; index < markingCount; index += 1) {
    const angle = (index / markingCount) * Math.PI * 2
    dashTransform.position.set(
      radius * Math.sin(angle),
      roadThickness + markingThickness / 2,
      radius * Math.cos(angle),
    )
    dashTransform.rotation.set(0, angle, 0)
    dashTransform.updateMatrix()
    markings.setMatrixAt(index, dashTransform.matrix)
  }

  markings.instanceMatrix.needsUpdate = true
  markings.castShadow = false
  markings.receiveShadow = false
  road.add(markings)

  return {
    root: road,
    surfaceY: roadThickness,
    outerRadius,
  }
}
