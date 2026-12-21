export function formatIntegerCount(value: number): string {
  return new Intl.NumberFormat('en-US').format(value)
}

export function formatCurrencyAmount(amount: string, currency: string): string {
  const numeric = Number(amount)
  if (Number.isNaN(numeric)) {
    return ''
  }
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
    }).format(numeric)
  } catch {
    return `${amount} ${currency}`
  }
}

export function formatPercentMetric(value: string): string {
  const numeric = Number(value)
  if (Number.isNaN(numeric)) {
    return ''
  }
  return `${new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(numeric)}%`
}

export function formatDisplayDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(date)
}