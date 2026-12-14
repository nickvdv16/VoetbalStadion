import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { createSecondQuestionCamera, fitSecondQuestionCamera } from './second-question-camera.js'

test('fixed camera fits the complete scene bounds at desktop and mobile aspects', () => {
  const bounds = new THREE.Box3(
    new THREE.Vector3(-7, -0.1, -1.5),
    new THREE.Vector3(7, 5, 1.5),
  )
  const corners = []
  for (const x of [bounds.min.x, bounds.max.x]) {
    for (const y of [bounds.min.y, bounds.max.y]) {
      for (const z of [bounds.min.z, bounds.max.z]) {
        corners.push(new THREE.Vector3(x, y, z))
      }
    }
  }

  for (const aspect of [1.4, 0.65]) {
    const camera = createSecondQuestionCamera()
    fitSecondQuestionCamera(camera, bounds, aspect)
    camera.updateMatrixWorld(true)
    for (const corner of corners) {
      const projected = corner.clone().project(camera)
      assert.ok(Math.abs(projected.x) < 1)
      assert.ok(Math.abs(projected.y) < 1)
      assert.ok(projected.z > -1 && projected.z < 1)
    }
  }
})
