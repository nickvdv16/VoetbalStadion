<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { formatNumber, parseFormattedInteger } from '../number-format.js'

const props = defineProps({
  id: {
    type: String,
    required: true,
  },
  label: {
    type: String,
    required: true,
  },
  modelValue: {
    type: Number,
    required: true,
  },
  min: {
    type: Number,
    default: 0,
  },
  max: {
    type: Number,
    default: 100,
  },
  step: {
    type: Number,
    default: 1,
  },
})

const emit = defineEmits(['update:modelValue'])
const numberInput = ref(null)
const inputValue = ref(formatNumber(props.modelValue))
const labelId = computed(() => `${props.id}-label`)
const sliderId = computed(() => `${props.id}-slider`)
const progress = computed(() => {
  if (props.max <= props.min) return 0
  const percentage = ((props.modelValue - props.min) / (props.max - props.min)) * 100
  return Math.min(100, Math.max(0, percentage))
})

watch(() => props.modelValue, (value) => {
  inputValue.value = formatNumber(value)
}, { flush: 'sync' })

function clamp(value) {
  return Math.min(props.max, Math.max(props.min, value))
}

function getCaretPosition(value, digitCount) {
  if (digitCount <= 0) return 0

  let digitsFound = 0
  for (let index = 0; index < value.length; index += 1) {
    if (/\d/.test(value[index])) {
      digitsFound += 1
      if (digitsFound === digitCount) return index + 1
    }
  }
  return value.length
}

function updateFromNumber(event) {
  const input = event.target
  inputValue.value = input.value

  const value = parseFormattedInteger(input.value)
  if (value === null) return

  const boundedValue = clamp(value)
  const caret = input.selectionStart ?? input.value.length
  const digitCount = input.value.slice(0, caret).replace(/\./g, '').length
  inputValue.value = formatNumber(boundedValue)
  emit('update:modelValue', boundedValue)
  nextTick(() => {
    if (!numberInput.value) return

    numberInput.value.value = formatNumber(props.modelValue)
    const nextCaret = getCaretPosition(numberInput.value.value, digitCount)
    numberInput.value.setSelectionRange(nextCaret, nextCaret)
  })
}

function updateFromSlider(event) {
  emit('update:modelValue', clamp(Number(event.target.value)))
}

function restoreLastValidValue() {
  inputValue.value = formatNumber(props.modelValue)
}
</script>

<template>
  <div class="answer-control">
    <label :id="labelId" class="answer-label" :for="`${id}-number`">{{ label }}</label>
    <input
      :id="`${id}-number`"
      ref="numberInput"
      class="answer-input"
      type="text"
      inputmode="numeric"
      :value="inputValue"
      :min="min"
      :max="max"
      :step="step"
      @input="updateFromNumber"
      @blur="restoreLastValidValue"
    />

    <input
      :id="sliderId"
      class="answer-slider"
      type="range"
      :value="modelValue"
      :min="min"
      :max="max"
      :step="step"
      :aria-labelledby="labelId"
      :style="{ '--range-progress': `${progress}%` }"
      @input="updateFromSlider"
    />
  </div>
</template>

<style scoped>
.answer-control {
  margin-top: 42px;
}

.answer-label {
  display: block;
  margin-bottom: 10px;
  color: #686d68;
  font-size: 0.72rem;
  font-weight: 760;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.answer-input {
  width: 132px;
  height: 58px;
  padding: 0 16px;
  border: 1px solid #1d211f;
  border-radius: 2px;
  background: #ffffff;
  color: #1d211f;
  font-family: inherit;
  font-size: 1.35rem;
  font-weight: 760;
  line-height: 58px;
  text-align: center;
  appearance: textfield;
}

.answer-input:focus-visible,
.answer-slider:focus-visible {
  outline: 3px solid rgb(29 33 31 / 24%);
  outline-offset: 4px;
}

.answer-slider {
  display: block;
  width: min(100%, 360px);
  height: 22px;
  margin-top: 24px;
  padding: 0;
  appearance: none;
  background: transparent;
  cursor: pointer;
  touch-action: pan-y;
}

.answer-slider::-webkit-slider-runnable-track {
  height: 18px;
  border-radius: 9px;
  background: linear-gradient(
    to right,
    #1d211f 0%,
    #1d211f var(--range-progress),
    #dfe1dc var(--range-progress),
    #dfe1dc 100%
  );
}

.answer-slider::-webkit-slider-thumb {
  width: 22px;
  height: 22px;
  margin-top: -2px;
  border: 2px solid #1d211f;
  border-radius: 50%;
  appearance: none;
  background: #ffffff;
  box-shadow: 0 4px 12px rgb(29 33 31 / 10%);
}

.answer-slider::-moz-range-track {
  height: 18px;
  border-radius: 9px;
  background: #dfe1dc;
}

.answer-slider::-moz-range-progress {
  height: 18px;
  border-radius: 9px 0 0 9px;
  background: #1d211f;
}

.answer-slider::-moz-range-thumb {
  width: 18px;
  height: 18px;
  border: 2px solid #1d211f;
  border-radius: 50%;
  background: #ffffff;
  box-shadow: 0 4px 12px rgb(29 33 31 / 10%);
}

@media (max-width: 520px) {
  .answer-control {
    margin-top: 32px;
  }
}
</style>
