import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

function getWorldBounds(object) {
  object.updateWorldMatrix(true, true)
  const bounds = new THREE.Box3().setFromObject(object)
  return {
    bounds,
    center: bounds.getCenter(new THREE.Vector3()),
    size: bounds.getSize(new THREE.Vector3()),
  }
}

function recolorModel(model) {
  model.traverse((object) => {
    if (!object.isMesh) return

    const nodeName = `${object.name} ${object.parent?.name ?? ''}`.toLowerCase()
    object.castShadow = !nodeName.includes('light') && !nodeName.includes('paving')
    object.receiveShadow = true

    const clayPalette = {
      facade: '#f1f1ec',
      recess: '#e1e2dd',
      paving: '#f0f0eb',
      portal: '#fafaf6',
      structure: '#e8e9e4',
      trees: '#ecece7',
      trim: '#f1f1ec',
    }

    const recolorMaterial = (material) => {
      const cloned = material.clone()
      cloned.roughness = 0.92
      cloned.metalness = 0
      cloned.needsUpdate = true

      if (nodeName.includes('light')) {
        cloned.color?.set('#fffaf0')
        if (cloned.isMeshStandardMaterial) {
          cloned.emissive?.set('#fff1cf')
          cloned.emissiveIntensity = 0.75
        }
      } else if (cloned.isMeshStandardMaterial) {
        let surfaceColor = '#ecece7'
        if (nodeName.includes('facade')) surfaceColor = clayPalette.facade
        else if (nodeName.includes('recess')) surfaceColor = clayPalette.recess
        else if (nodeName.includes('paving')) surfaceColor = clayPalette.paving
        else if (nodeName.includes('portal')) surfaceColor = clayPalette.portal
        else if (nodeName.includes('structure')) surfaceColor = clayPalette.structure
        else if (nodeName.includes('trees')) surfaceColor = clayPalette.trees
        else if (nodeName.includes('trim')) surfaceColor = clayPalette.trim

        cloned.color?.set(surfaceColor)
        if (cloned.emissive) cloned.emissive.set('#000000')
      }

      return cloned
    }

    if (Array.isArray(object.material)) {
      object.material = object.material.map(recolorMaterial)
    } else if (object.material) {
      object.material = recolorMaterial(object.material)
    }
  })
}

export function loadStadiumModel() {
  const loader = new GLTFLoader()

  return loader.loadAsync('/models/stadium.glb').then((gltf) => {
    const model = gltf.scene
    recolorModel(model)

    model.updateMatrixWorld(true)
    const initialBounds = getWorldBounds(model)
    model.position.set(
      -initialBounds.center.x,
      -initialBounds.bounds.min.y,
      -initialBounds.center.z,
    )
    model.rotation.y = -0.08
    model.updateMatrixWorld(true)

    const complete = getWorldBounds(model)
    const portal = model.getObjectByName('Portal')
    const recess = model.getObjectByName('Recess')
    const facade = model.getObjectByName('Facade')

    const portalInfo = portal ? getWorldBounds(portal) : null
    const recessInfo = recess ? getWorldBounds(recess) : null
    const facadeInfo = facade ? getWorldBounds(facade) : null

    let entranceCenter = complete.center.clone()
    let approachDirection = new THREE.Vector3(0, 0, 1)
    let tunnelDirection = new THREE.Vector3(0, 0, -1)

    if (portalInfo) {
      entranceCenter.copy(portalInfo.center)

      if (recessInfo) {
        const recessToPortal = portalInfo.center.clone().sub(recessInfo.center)
        if (Math.abs(recessToPortal.z) >= Math.abs(recessToPortal.x)) {
          tunnelDirection.set(0, 0, Math.sign(recessToPortal.z))
          approachDirection.set(0, 0, -Math.sign(recessToPortal.z))
        } else {
          tunnelDirection.set(Math.sign(recessToPortal.x), 0, 0)
          approachDirection.set(-Math.sign(recessToPortal.x), 0, 0)
        }
      }
    }

    const info = {
      model,
      complete,
      portal: portalInfo,
      recess: recessInfo,
      facade: facadeInfo,
      entranceCenter,
      approachDirection,
      tunnelDirection,
    }

    console.debug('[stadium.glb] bounds', {
      complete: {
        center: complete.center.toArray(),
        size: complete.size.toArray(),
      },
      portal: portalInfo && {
        center: portalInfo.center.toArray(),
        size: portalInfo.size.toArray(),
      },
      recess: recessInfo && {
        center: recessInfo.center.toArray(),
        size: recessInfo.size.toArray(),
      },
      facade: facadeInfo && {
        center: facadeInfo.center.toArray(),
        size: facadeInfo.size.toArray(),
      },
      entranceCenter: entranceCenter.toArray(),
      approachDirection: approachDirection.toArray(),
      tunnelDirection: tunnelDirection.toArray(),
    })

    if (typeof window !== 'undefined') {
      window.__stadiumInfo = {
        complete: {
          center: complete.center.toArray(),
          size: complete.size.toArray(),
        },
        portal: portalInfo && {
          center: portalInfo.center.toArray(),
          size: portalInfo.size.toArray(),
        },
        recess: recessInfo && {
          center: recessInfo.center.toArray(),
          size: recessInfo.size.toArray(),
        },
        entranceCenter: entranceCenter.toArray(),
        approachDirection: approachDirection.toArray(),
        tunnelDirection: tunnelDirection.toArray(),
      }
    }

    return info
  })
}

