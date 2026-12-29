import assert from 'node:assert/strict'
import test from 'node:test'
import { formatNumber, parseFormattedInteger } from './number-format.js'

test('formats values with Belgian Dutch number conventions', () => {
  assert.equal(formatNumber(1000), '1.000')
  assert.equal(formatNumber(14500000), '14.500.000')
  assert.equal(formatNumber(1234.5), '1.234,5')
})

test('parses pasted grouped and ungrouped integers without changing their numeric value', () => {
  assert.equal(parseFormattedInteger('14.500.000'), 14500000)
  assert.equal(parseFormattedInteger('14500000'), 14500000)
  assert.equal(parseFormattedInteger('1.000'), 1000)
})

test('rejects empty, invalid, and unsafe integer input', () => {
  assert.equal(parseFormattedInteger(''), null)
  assert.equal(parseFormattedInteger('1,000'), null)
  assert.equal(parseFormattedInteger('12x3'), null)
  assert.equal(parseFormattedInteger('9007199254740992'), null)
})
