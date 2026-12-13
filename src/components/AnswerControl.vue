<script setup>
import { computed, ref } from 'vue'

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
const labelId = computed(() => `${props.id}-label`)
const sliderId = computed(() => `${props.id}-slider`)
const progress = computed(() => {
  if (props.max <= props.min) return 0
  const percentage = ((props.modelValue - props.min) / (props.max - props.min)) * 100
  return Math.min(100, Math.max(0, percentage))
})

function clamp(value) {
  return Math.min(props.max, Math.max(props.min, value))
}

function updateFromNumber(event) {
  const input = event.target
  if (input.value === '') return

  const value = Number(input.value)
  if (!Number.isInteger(value)) return

  const boundedValue = clamp(value)
  emit('update:modelValue', boundedValue)
  input.value = String(boundedValue)
}

function updateFromSlider(event) {
  emit('update:modelValue', clamp(Number(event.target.value)))
}

function restoreLastValidValue() {
  if (numberInput.value) {
    numberInput.value.value = String(props.modelValue)
  }
}
</script>

<template>
  <div class="answer-control">
    <label :id="labelId" class="answer-label" :for="`${id}-number`">{{ label }}</label>
    <input
      :id="`${id}-number`"
      ref="numberInput"
      class="answer-input"
      type="number"
      inputmode="numeric"
      :value="modelValue"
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

.answer-input::-webkit-inner-spin-button,
.answer-input::-webkit-outer-spin-button {
  margin: 0;
  appearance: none;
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
