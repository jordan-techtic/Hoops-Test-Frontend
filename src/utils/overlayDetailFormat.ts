export function formatOptionalBooleanFlag(value: boolean | null | undefined): string | null {
  if (value === null || value === undefined) {
    return null
  }
  return value ? 'Enabled' : 'Disabled'
}

function formatDisabledCampaignFlag(value: boolean | null | undefined): string | null {
  if (value === null || value === undefined) {
    return null
  }
  return value ? 'Disabled' : 'Enabled'
}

export function formatAbTestingLabel(
  abTesting: string | null | undefined,
  disabled: boolean | null | undefined,
): string | null {
  if (abTesting !== null && abTesting !== undefined && abTesting.trim() !== '') {
    return abTesting.trim()
  }
  return formatDisabledCampaignFlag(disabled)
}