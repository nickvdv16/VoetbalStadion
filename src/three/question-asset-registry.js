const assetDescriptors = Object.freeze({
  earth: Object.freeze({
    id: 'earth',
    type: 'gltf',
    url: '/models/earth.glb',
  }),
  beetle: Object.freeze({
    id: 'beetle',
    type: 'gltf',
    url: '/models/beetle.glb',
  }),
  atomium: Object.freeze({
    id: 'atomium',
    type: 'gltf',
    url: '/models/atomium.glb',
  }),
  'statue-of-liberty': Object.freeze({
    id: 'statue-of-liberty',
    type: 'gltf',
    url: '/models/statue-of-liberty.glb',
  }),
  airplane: Object.freeze({
    id: 'airplane',
    type: 'gltf',
    url: '/models/airplane.glb',
  }),
  shower: Object.freeze({
    id: 'shower',
    type: 'gltf',
    url: '/models/shower.glb',
  }),
  iphone: Object.freeze({
    id: 'iphone',
    type: 'gltf',
    url: '/models/iphone.glb',
  }),
})

const questions = Object.freeze({
  'question-1': Object.freeze({
    id: 'question-1',
    assetIds: Object.freeze(['earth', 'beetle']),
  }),
  'question-2': Object.freeze({
    id: 'question-2',
    assetIds: Object.freeze(['atomium', 'statue-of-liberty', 'airplane']),
  }),
  'question-3': Object.freeze({
    id: 'question-3',
    assetIds: Object.freeze(['shower']),
  }),
  'question-4': Object.freeze({
    id: 'question-4',
    assetIds: Object.freeze([]),
  }),
  'question-5': Object.freeze({
    id: 'question-5',
    assetIds: Object.freeze(['iphone']),
  }),
})

export const QUESTION_ORDER = Object.freeze([
  'question-1',
  'question-2',
  'question-3',
  'question-4',
  'question-5',
])
export const FIRST_QUESTION_ID = QUESTION_ORDER[0]
export const THIRD_QUESTION_ID = QUESTION_ORDER[2]
export const FOURTH_QUESTION_ID = QUESTION_ORDER[3]
export const FIFTH_QUESTION_ID = QUESTION_ORDER[4]

export function getAssetDescriptor(assetId) {
  const descriptor = Object.hasOwn(assetDescriptors, assetId)
    ? assetDescriptors[assetId]
    : undefined
  if (!descriptor) {
    throw new Error(`No 3D asset is registered with ID "${assetId}".`)
  }
  return descriptor
}

export function getQuestionAssetIds(questionId) {
  const question = Object.hasOwn(questions, questionId)
    ? questions[questionId]
    : undefined
  if (!question) {
    throw new Error(`No question is registered with ID "${questionId}".`)
  }
  return question.assetIds
}

export function getNextQuestionId(currentQuestionId) {
  if (currentQuestionId === null || currentQuestionId === undefined) {
    return QUESTION_ORDER[0] ?? null
  }

  const currentIndex = QUESTION_ORDER.indexOf(currentQuestionId)
  if (currentIndex === -1) {
    throw new Error(`Question "${currentQuestionId}" is not in the question order.`)
  }
  return QUESTION_ORDER[currentIndex + 1] ?? null
}
