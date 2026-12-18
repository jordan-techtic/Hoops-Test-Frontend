import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { MarketingCalendarHeader } from './MarketingCalendarHeader'

vi.mock('../../auth/authStore', () => ({
  useAuthStore: (selector: (state: { signOut: () => void }) => unknown) =>
    selector({ signOut: vi.fn() }),
}))

vi.mock('../../auth/permissions', () => ({
  useManageUsersPermission: () => false,
}))

describe('MarketingCalendarHeader', () => {
  it('names the account menu trigger for assistive technology', () => {
    render(
      <MemoryRouter>
        <MarketingCalendarHeader />
      </MemoryRouter>,
    )

    expect(screen.getByRole('button', { name: 'Account menu' })).toBeInTheDocument()
  })
})