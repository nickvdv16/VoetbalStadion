import * as THREE from 'three'

const maximumTreeInstances = 200
const maximumAnswer = 10000
const crownRadii = [0.34, 0.27, 0.19]

const crownColors = ['#416b45', '#527b4c', '#668b53']

function radicalInverse(value, base) {
  let factor = 1 / base
  let result = 0
  while (value > 0) {
    result += (value % base) * factor
    value = Math.floor(value / base)
    factor /= base
  }
  return result
}

function createTreePositions() {
  return Array.from({ length: maximumTreeInstances }, (_, index) => [
    (radicalInverse(index + 1, 2) - 0.5) * 11.6,
    (radicalInverse(index + 1, 3) - 0.5) * 7.2,
  ])
}

export function createFourthQuestionModels() {
  const root = new THREE.Group()
  root.name = 'forest-root'
  const treePositions = createTreePositions()

  const trunkGeometry = new THREE.CylinderGeometry(0.1, 0.14, 1, 6)
  const crownGeometry = new THREE.ConeGeometry(1, 1, 5)
  const trunkMaterial = new THREE.MeshStandardMaterial({
    color: '#76543b',
    roughness: 1,
  })
  const crownMaterials = crownColors.map((color) => new THREE.MeshStandardMaterial({
    color,
    roughness: 1,
  }))
  const trunks = new THREE.InstancedMesh(
    trunkGeometry,
    trunkMaterial,
    maximumTreeInstances,
  )
  trunks.name = 'forest-trunks'
  trunks.castShadow = true
  trunks.receiveShadow = true
  trunks.count = 0
  root.add(trunks)

  const crowns = crownMaterials.map((material, layer) => {
    const instances = new THREE.InstancedMesh(
      crownGeometry,
      material,
      maximumTreeInstances,
    )
    instances.name = `forest-crowns-${layer + 1}`
    instances.castShadow = true
    instances.receiveShadow = true
    instances.count = 0
    root.add(instances)
    return instances
  })

  const transform = new THREE.Object3D()
  treePositions.forEach(([baseX, baseZ], index) => {
    const variation = index % 5
    const height = 3 + variation * 0.35
    const x = baseX
    const z = baseZ

    transform.position.set(x, height * 0.14, z)
    transform.rotation.set(0, (index % 6) * 0.17, 0)
    transform.scale.set(1, height * 0.28, 1)
    transform.updateMatrix()
    trunks.setMatrixAt(index, transform.matrix)

    crowns.forEach((instances, layer) => {
      const crownHeight = height * 0.42
      const crownRadius = height * [0.34, 0.27, 0.19][layer]
      transform.position.set(x, height * (0.38 + layer * 0.18), z)
      transform.scale.set(crownRadius, crownHeight, crownRadius)
      transform.updateMatrix()
      instances.setMatrixAt(index, transform.matrix)
    })
  })

  trunks.instanceMatrix.needsUpdate = true
  crowns.forEach((instances) => {
    instances.instanceMatrix.needsUpdate = true
  })

  let visibleTreeCount = 0
  function setAnswer(answer) {
    if (!Number.isFinite(answer)) {
      throw new TypeError('The forest answer must be a finite number.')
    }

    const boundedAnswer = THREE.MathUtils.clamp(answer, 0, maximumAnswer)
    const nextVisibleTreeCount = Math.ceil(
      (boundedAnswer / maximumAnswer) * maximumTreeInstances,
    )
    if (nextVisibleTreeCount === visibleTreeCount) return false

    visibleTreeCount = nextVisibleTreeCount
    trunks.count = visibleTreeCount
    crowns.forEach((instances) => {
      instances.count = visibleTreeCount
    })
    return true
  }

  let disposed = false
  return {
    root,
    bounds: new THREE.Box3(
      new THREE.Vector3(-7.5, 0, -5.2),
      new THREE.Vector3(7.5, 5.2, 5.2),
    ),
    setAnswer,
    dispose() {
      if (disposed) return
      disposed = true
      trunkGeometry.dispose()
      crownGeometry.dispose()
      trunkMaterial.dispose()
      crownMaterials.forEach((material) => material.dispose())
      root.clear()
    },
  }
}
