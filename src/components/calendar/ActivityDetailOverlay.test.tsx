import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { CalendarActivityDetailResponse } from '../../api/types'
import { ActivityDetailOverlay } from './ActivityDetailOverlay'

const baseDetail: CalendarActivityDetailResponse = {
  id: 'a1',
  title: 'Summer sale',
  start_date: '2026-06-01',
  end_date: null,
  campaign_code: 'C1',
  activity_type: 'promotion',
  detail: {
    description: null,
    event_cover_url: null,
    event: null,
    ab_testing: null,
    disabled: false,
    active_subscribers: null,
    estimated_recipients: null,
    estimated_revenue: null,
    conversion_metric: null,
  },
}

describe('ActivityDetailOverlay', () => {
  it('keeps a dialog title while details are loading', () => {
    render(
      <ActivityDetailOverlay open state={{ kind: 'loading' }} onClose={vi.fn()} />,
    )
    const dialog = screen.getByRole('dialog', { name: 'Activity details' })
    expect(dialog).toBeInTheDocument()
  })

  it('always shows metric labels with unavailable placeholders', () => {
    render(
      <ActivityDetailOverlay
        open
        state={{ kind: 'ready', data: baseDetail }}
        onClose={vi.fn()}
      />,
    )
    expect(screen.getByText('Active subscribers')).toBeInTheDocument()
    expect(screen.getByText('Est. recipients')).toBeInTheDocument()
    expect(screen.getByText('Est. revenue')).toBeInTheDocument()
    expect(screen.getByText('Conversion')).toBeInTheDocument()
    expect(screen.getAllByText('Unavailable').length).toBeGreaterThanOrEqual(4)
    expect(screen.queryByText('Open rate')).not.toBeInTheDocument()
  })

  it('renders disabled as readable yes/no text', () => {
    render(
      <ActivityDetailOverlay
        open
        state={{
          kind: 'ready',
          data: {
            ...baseDetail,
            detail: { ...baseDetail.detail!, disabled: true },
          },
        }}
        onClose={vi.fn()}
      />,
    )
    expect(screen.getByText('Disabled')).toBeInTheDocument()
    expect(screen.getByText('Yes')).toBeInTheDocument()
  })
})