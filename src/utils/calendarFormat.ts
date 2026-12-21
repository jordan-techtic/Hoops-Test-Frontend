export function formatIntegerCount(value: number): string {
  return new Intl.NumberFormat('en-US').format(value)
}

export function formatCurrencyAmount(amount: string, currency: string): string {
  const numeric = Number(amount)
  if (!Number.isFinite(numeric)) {
    return ''
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency.toUpperCase(),
  }).format(numeric)
}

export function formatPercentValue(value: string, unit: string): string {
  if (unit !== 'percent') {
    return ''
  }
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) {
    return ''
  }
  return `${new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(numeric)}%`
}