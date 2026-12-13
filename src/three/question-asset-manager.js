import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js'
import {
  getAssetDescriptor,
  getNextQuestionId,
  getQuestionAssetIds,
} from './question-asset-registry.js'

function disposeGLTFResources(gltf) {
  if (!gltf?.scene) return

  const geometries = new Set()
  const materials = new Set()
  const textures = new Set()
  const scenes = gltf.scenes?.length ? gltf.scenes : [gltf.scene]

  for (const scene of scenes) {
    scene.traverse((object) => {
      if (object.geometry && !geometries.has(object.geometry)) {
        geometries.add(object.geometry)
        object.geometry.dispose()
      }

      const objectMaterials = Array.isArray(object.material)
        ? object.material
        : [object.material]
      for (const material of objectMaterials) {
        if (!material || materials.has(material)) continue
        materials.add(material)

        for (const value of Object.values(material)) {
          if (value?.isTexture && !textures.has(value)) {
            textures.add(value)
            value.dispose()
          }
        }
        material.dispose()
      }
    })
  }
}

const defaultLoader = new GLTFLoader()

function loadGLTFAsset(descriptor) {
  if (descriptor.type !== 'gltf') {
    throw new Error(`Unsupported 3D asset type "${descriptor.type}".`)
  }
  return defaultLoader.loadAsync(descriptor.url)
}

export function createQuestionAssetManager({
  loadGLTF = loadGLTFAsset,
  cloneScene = cloneSkeleton,
  disposeGLTF = disposeGLTFResources,
} = {}) {
  const cache = new Map()
  const preloadHandles = new Map()
  const retryPins = new Map()

  function disposeEntryIfUnused(entry) {
    if (
      entry.status !== 'ready'
      || entry.preloadPins.size
      || entry.sceneLeases.size
      || cache.get(entry.cacheKey) !== entry
    ) return

    cache.delete(entry.cacheKey)
    const gltf = entry.gltf
    entry.gltf = undefined
    entry.promise = undefined
    disposeGLTF(gltf)
  }

  function getOrLoadEntry(assetId) {
    const descriptor = getAssetDescriptor(assetId)
    const cacheKey = descriptor.url
    const cachedEntry = cache.get(cacheKey)
    if (cachedEntry) return cachedEntry

    const entry = {
      assetId,
      cacheKey,
      descriptor,
      status: 'pending',
      gltf: undefined,
      preloadPins: new Set(),
      sceneLeases: new Set(),
      promise: undefined,
    }
    cache.set(cacheKey, entry)
    entry.promise = Promise.resolve()
      .then(() => loadGLTF(descriptor))
      .then((gltf) => {
        entry.gltf = gltf
        entry.status = 'ready'
        disposeEntryIfUnused(entry)
        return gltf
      })
      .catch((error) => {
        entry.status = 'failed'
        if (cache.get(cacheKey) === entry) cache.delete(cacheKey)
        throw error
      })

    return entry
  }

  function releasePreloadHandle(handle) {
    if (handle.released) return
    handle.released = true
    if (preloadHandles.get(handle.questionId) === handle) {
      preloadHandles.delete(handle.questionId)
    }
    const entries = handle.entries
    handle.entries = []
    for (const entry of entries) {
      entry.preloadPins.delete(handle.token)
      disposeEntryIfUnused(entry)
    }
  }

  function releasePreloadForQuestion(questionId) {
    preloadHandles.get(questionId)?.release()
  }

  function releaseRetryPins(questionId) {
    const retryPin = retryPins.get(questionId)
    if (!retryPin) return
    retryPins.delete(questionId)
    for (const entry of retryPin.entries) {
      entry.preloadPins.delete(retryPin.token)
      disposeEntryIfUnused(entry)
    }
  }

  function retainReadyEntriesForRetry(questionId, entries) {
    const readyEntries = entries.filter(
      (entry) => entry.status === 'ready' && cache.get(entry.cacheKey) === entry,
    )
    if (!readyEntries.length) return

    const token = Symbol(`retry:${questionId}`)
    readyEntries.forEach((entry) => entry.preloadPins.add(token))
    const previousPin = retryPins.get(questionId)
    retryPins.set(questionId, { token, entries: readyEntries })

    if (previousPin) {
      for (const entry of previousPin.entries) {
        entry.preloadPins.delete(previousPin.token)
        disposeEntryIfUnused(entry)
      }
    }
  }

  function preloadQuestionAssets(questionId) {
    const existingHandle = preloadHandles.get(questionId)
    if (existingHandle && !existingHandle.released) return existingHandle

    const assetIds = getQuestionAssetIds(questionId)
    if (assetIds.length === 0) return null

    const entries = assetIds.map(getOrLoadEntry)
    const token = Symbol(`preload:${questionId}`)
    entries.forEach((entry) => entry.preloadPins.add(token))

    const handle = {
      questionId,
      entries,
      token,
      released: false,
      promise: undefined,
      release() {
        releasePreloadHandle(handle)
      },
    }
    preloadHandles.set(questionId, handle)
    handle.promise = Promise.allSettled(entries.map((entry) => entry.promise))
      .then((results) => {
        const failed = results.find((result) => result.status === 'rejected')
        if (!failed) return

        retainReadyEntriesForRetry(questionId, entries)
        throw failed.reason
      })
      .catch((error) => {
        handle.release()
        throw error
      })

    return handle
  }

  async function acquireQuestionAssets(questionId, { signal } = {}) {
    const assetIds = getQuestionAssetIds(questionId)
    const entries = assetIds.map(getOrLoadEntry)
    const token = Symbol(`scene:${questionId}`)
    entries.forEach((entry) => entry.sceneLeases.add(token))

    let released = false
    let lease
    const onAbort = () => release()
    const release = () => {
      if (released) return
      released = true
      signal?.removeEventListener('abort', onAbort)
      for (const entry of entries) {
        entry.sceneLeases.delete(token)
        disposeEntryIfUnused(entry)
      }
      if (lease) lease.assets = undefined
    }

    signal?.addEventListener('abort', onAbort, { once: true })

    try {
      if (signal?.aborted) {
        const error = new Error('Question asset acquisition was cancelled.')
        error.name = 'AbortError'
        throw error
      }

      const gltfs = await Promise.all(entries.map((entry) => entry.promise))
      if (signal?.aborted) {
        const error = new Error('Question asset acquisition was cancelled.')
        error.name = 'AbortError'
        throw error
      }
      const assets = Object.fromEntries(
        gltfs.map((gltf, index) => [
          assetIds[index],
          cloneScene(gltf.scene),
        ]),
      )

      releasePreloadForQuestion(questionId)
      releaseRetryPins(questionId)
      lease = {
        questionId,
        assets,
        release,
      }
      return lease
    } catch (error) {
      if (!signal?.aborted) retainReadyEntriesForRetry(questionId, entries)
      release()
      if (!signal?.aborted) releasePreloadForQuestion(questionId)
      throw error
    }
  }

  function releaseAllPreloads() {
    for (const handle of [...preloadHandles.values()]) handle.release()
    for (const questionId of [...retryPins.keys()]) releaseRetryPins(questionId)
  }

  function releaseQuestionAssetPins(questionId) {
    releasePreloadForQuestion(questionId)
    releaseRetryPins(questionId)
  }

  return {
    acquireQuestionAssets,
    preloadQuestionAssets,
    releaseAllPreloads,
    releaseQuestionAssetPins,
  }
}

const questionAssetManager = createQuestionAssetManager()

export function acquireQuestionAssets(questionId, options) {
  return questionAssetManager.acquireQuestionAssets(questionId, options)
}

export function preloadNextQuestionAssets(currentQuestionId) {
  const nextQuestionId = getNextQuestionId(currentQuestionId)
  return nextQuestionId
    ? questionAssetManager.preloadQuestionAssets(nextQuestionId)
    : null
}

export function releaseQuestionAssetPreloads() {
  questionAssetManager.releaseAllPreloads()
}

export function releaseQuestionAssetPins(questionId) {
  questionAssetManager.releaseQuestionAssetPins(questionId)
}
