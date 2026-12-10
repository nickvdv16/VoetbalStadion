import * as THREE from 'three'

export function createLighting(scene) {
  scene.add(new THREE.HemisphereLight('#ffffff', '#e7e8e2', 0.96))

  const key = new THREE.DirectionalLight('#fffdf7', 1.22)
  key.position.set(-55, 90, 75)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  key.shadow.camera.left = -145
  key.shadow.camera.right = 145
  key.shadow.camera.top = 145
  key.shadow.camera.bottom = -145
  key.shadow.camera.near = 20
  key.shadow.camera.far = 260
  key.shadow.bias = -0.00008
  scene.add(key)

  const fill = new THREE.DirectionalLight('#f4f5f1', 0.62)
  fill.position.set(100, 45, -40)
  scene.add(fill)

  const tunnelFill = new THREE.PointLight('#fffaf0', 18, 38, 2)
  tunnelFill.position.set(0, 6, 8)
  scene.add(tunnelFill)
}
