const numberFormatter = new Intl.NumberFormat('nl-BE', {
  maximumFractionDigits: 2,
})

export function formatNumber(value) {
  return numberFormatter.format(value)
}

export function parseFormattedInteger(value) {
  if (typeof value !== 'string' || value === '') return null

  const digits = value.replace(/\./g, '')
  if (!/^\d+$/.test(digits)) return null

  const parsedValue = Number(digits)
  return Number.isSafeInteger(parsedValue) ? parsedValue : null
}
