import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { CalendarActivityDetailResponse } from '../../api/types'
import { ActivityDetailOverlay } from './ActivityDetailOverlay'

const detail: CalendarActivityDetailResponse = {
  id: 'act-1',
  title: 'Sample activity',
  start_date: '2026-09-01',
  end_date: null,
  campaign_code: 'C1',
  activity_type: 'promotion',
  detail: {
    event: 'Event',
    event_cover_url: null,
    description: null,
    ab_testing: null,
    disabled: true,
    active_subscribers: 1200,
    estimated_recipients: null,
    estimated_revenue: null,
    conversion_metric: { value: '5.5', unit: 'percent' },
  },
}

describe('ActivityDetailOverlay', () => {
  it('renders boolean disabled for A/B testing without crashing', () => {
    render(
      <ActivityDetailOverlay
        open
        onClose={vi.fn()}
        loadState="ready"
        errorMessage={null}
        detail={detail}
      />,
    )

    expect(screen.getByText('Disabled')).toBeInTheDocument()
    expect(screen.getByText('Conversion')).toBeInTheDocument()
    expect(screen.getByText('5.5%')).toBeInTheDocument()
    expect(screen.getByText('1,200')).toBeInTheDocument()
    expect(screen.getAllByText('—').length).toBeGreaterThan(0)
  })

  it('keeps a close control while loading', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(
      <ActivityDetailOverlay
        open
        onClose={onClose}
        loadState="loading"
        errorMessage={null}
        detail={null}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalled()
  })
})