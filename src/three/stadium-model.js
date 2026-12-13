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

function getModelLocalBounds(object, model) {
  model.updateWorldMatrix(true, true)
  object.updateWorldMatrix(true, true)

  const modelInverse = model.matrixWorld.clone().invert()
  const bounds = new THREE.Box3().makeEmpty()

  object.traverse((child) => {
    if (!child.isMesh) return
    if (!child.geometry.boundingBox) child.geometry.computeBoundingBox()

    const relativeMatrix = modelInverse.clone().multiply(child.matrixWorld)
    bounds.union(child.geometry.boundingBox.clone().applyMatrix4(relativeMatrix))
  })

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
    const lights = model.getObjectByName('Lights')
    const recess = model.getObjectByName('Recess')
    const facade = model.getObjectByName('Facade')

    const portalInfo = portal ? getWorldBounds(portal) : null
    const portalLocalBounds = portal ? getModelLocalBounds(portal, model) : null
    const lightsLocalBounds = lights ? getModelLocalBounds(lights, model) : null
    const recessInfo = recess ? getWorldBounds(recess) : null
    const facadeInfo = facade ? getWorldBounds(facade) : null

    const info = {
      model,
      complete,
      portal: portalInfo,
      portalLocalBounds,
      lightsLocalBounds,
      recess: recessInfo,
      facade: facadeInfo,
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
      portalLocalBounds: portalLocalBounds && {
        min: portalLocalBounds.bounds.min.toArray(),
        max: portalLocalBounds.bounds.max.toArray(),
      },
      lightsLocalBounds: lightsLocalBounds && {
        min: lightsLocalBounds.bounds.min.toArray(),
        max: lightsLocalBounds.bounds.max.toArray(),
      },
      recess: recessInfo && {
        center: recessInfo.center.toArray(),
        size: recessInfo.size.toArray(),
      },
      facade: facadeInfo && {
        center: facadeInfo.center.toArray(),
        size: facadeInfo.size.toArray(),
      },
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
        portalLocalBounds: portalLocalBounds && {
          min: portalLocalBounds.bounds.min.toArray(),
          max: portalLocalBounds.bounds.max.toArray(),
        },
        lightsLocalBounds: lightsLocalBounds && {
          min: lightsLocalBounds.bounds.min.toArray(),
          max: lightsLocalBounds.bounds.max.toArray(),
        },
        recess: recessInfo && {
          center: recessInfo.center.toArray(),
          size: recessInfo.size.toArray(),
        },
      }
    }

    return info
  })
}

