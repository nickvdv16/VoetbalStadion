import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import {
  createThirdQuestionModels,
  findShowerheadEmitterPoints,
  findShowerTrayHeight,
} from './third-question-models.js'

function createShower({ includeTray = true } = {}) {
  const shower = new THREE.Group()
  const material = new THREE.MeshStandardMaterial({ color: '#417ca0' })
  const pole = new THREE.Mesh(new THREE.BoxGeometry(0.2, 4, 0.2), material)
  pole.position.y = 2
  const showerhead = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 2.5), material)
  showerhead.position.y = 3.9
  shower.add(pole, showerhead)

  if (includeTray) {
    const tray = new THREE.Mesh(
      new THREE.BoxGeometry(2, 0.15, 1.5),
      material,
    )
    tray.name = 'existing-shower-tray'
    tray.position.y = 0.075
    shower.add(tray)
  }

  return { shower, material }
}

function createCircularShower() {
  const shower = new THREE.Group()
  const material = new THREE.MeshStandardMaterial()
  const pole = new THREE.Mesh(new THREE.BoxGeometry(0.12, 4, 0.12), material)
  pole.position.y = 2
  const horizontalPipe = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.2, 2.4),
    material,
  )
  horizontalPipe.position.y = 3.85
  const headGeometry = new THREE.CircleGeometry(1, 64)
  headGeometry.rotateX(Math.PI / 2)
  const showerhead = new THREE.Mesh(headGeometry, material)
  showerhead.position.y = 3.1
  shower.add(pole, horizontalPipe, showerhead)
  return shower
}

test('shower is uniformly normalized, grounded and keeps its source materials', () => {
  const { shower, material } = createShower()
  const sourceGeometries = []
  shower.traverse((object) => {
    if (object.isMesh) sourceGeometries.push(object.geometry)
  })

  const models = createThirdQuestionModels({ shower })
  const size = models.bounds.getSize(new THREE.Vector3())
  const center = models.bounds.getCenter(new THREE.Vector3())
  const orientation = models.root.getObjectByName('shower-orientation')

  assert.ok(Math.abs(size.y - 5.2) < 1e-6)
  assert.ok(Math.abs(models.bounds.min.y) < 1e-6)
  assert.ok(Math.abs(center.x) < 1e-6)
  assert.ok(Math.abs(center.z) < 1e-6)
  assert.ok(Math.abs(orientation.rotation.y - THREE.MathUtils.degToRad(20)) < 1e-6)
  assert.equal(shower.children[0].material, material)
  assert.ok(models.emitterPoints.length > 1)
  assert.ok(models.emitterPoints.every((point) => point.y > models.trayY))
  assert.ok(models.emitterPoints.every((point) => models.bounds.containsPoint(point)))
  assert.ok(Math.max(...models.emitterPoints.map((point) => point.x))
    - Math.min(...models.emitterPoints.map((point) => point.x)) > 0.2)
  assert.ok(Math.abs(
    Math.max(...models.emitterPoints.map((point) => point.z))
      - Math.min(...models.emitterPoints.map((point) => point.z)),
  ) > 1)
  assert.ok(models.trayY > 0)
  assert.ok(models.root.getObjectByName('existing-shower-tray'))

  let sharedDisposals = 0
  sourceGeometries.forEach((geometry) => {
    geometry.dispose = () => {
      sharedDisposals += 1
    }
  })
  material.dispose = () => {
    sharedDisposals += 1
  }

  models.dispose()
  models.dispose()
  assert.equal(sharedDisposals, 0)
  assert.equal(models.root.children.length, 0)
})

test('showerhead emitters use downward-facing geometry and tray detection ignores support legs', () => {
  const { shower } = createShower()
  const emitters = findShowerheadEmitterPoints(shower, 8)
  const trayY = findShowerTrayHeight(shower)
  const showerBounds = new THREE.Box3().setFromObject(shower)

  assert.equal(emitters.length, 8)
  assert.ok(emitters.every((point) => (
    Math.abs(point.y - (3.8 - showerBounds.getSize(new THREE.Vector3()).y * 0.012)) < 0.02
  )))
  assert.ok(emitters.every((point) => point.y > trayY))
  assert.ok(trayY > 0.1)
  assert.ok(trayY < 0.2)
})

test('water emitters sample the broad showerhead surface below the overhead pipe', () => {
  const shower = createCircularShower()
  const root = new THREE.Group()
  const orientation = new THREE.Group()
  orientation.rotation.y = THREE.MathUtils.degToRad(20)
  orientation.add(shower)
  root.add(orientation)
  root.scale.setScalar(1.3)
  root.position.set(2, 1, -1)

  const emitters = findShowerheadEmitterPoints(root, 16)
  const average = emitters.reduce(
    (center, point) => center.add(point),
    new THREE.Vector3(),
  ).divideScalar(emitters.length)
  const worldPipeUnderside = 1 + 3.75 * 1.3
  const xRange = Math.max(...emitters.map((point) => point.x))
    - Math.min(...emitters.map((point) => point.x))
  const zRange = Math.max(...emitters.map((point) => point.z))
    - Math.min(...emitters.map((point) => point.z))

  assert.ok(emitters.every((point) => point.y < worldPipeUnderside - 0.5))
  assert.ok(Math.abs(average.y - (1 + 3.1 * 1.3 - 5.33 * 0.012)) < 0.02)
  assert.ok(Math.abs(average.x - 2) < 0.2)
  assert.ok(Math.abs(average.z + 1) < 0.2)
  assert.ok(xRange > 1)
  assert.ok(zRange > 1)
})

test('a simple tray is created only when the model has no detectable tray surface', () => {
  const { shower } = createShower({ includeTray: false })
  const models = createThirdQuestionModels({ shower })
  const tray = models.root.getObjectByName('shower-tray')

  assert.ok(tray)
  assert.equal(tray.geometry.type, 'BoxGeometry')
  assert.ok(Math.abs(models.trayY - 0.08) < 1e-6)
  models.dispose()
})

test('missing showerhead geometry fails explicitly', () => {
  const model = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 4, 0.2),
    new THREE.MeshStandardMaterial(),
  )

  assert.throws(
    () => findShowerheadEmitterPoints(model),
    /Unable to locate the showerhead underside/,
  )
})
