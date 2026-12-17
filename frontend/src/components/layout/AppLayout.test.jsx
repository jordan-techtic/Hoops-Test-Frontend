import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AppLayout } from './AppLayout.jsx'
import { AuthProvider } from '../../auth/AuthContext.jsx'

function renderLayout(initialPath = '/') {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <AuthProvider>
        <AppLayout />
      </AuthProvider>
    </MemoryRouter>,
  )
}

describe('AppLayout', () => {
  it('renders shared chrome and sign-in navigation when logged out', async () => {
    renderLayout()
    expect(screen.getByRole('banner')).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: 'Sign in' })).toBeInTheDocument()
    expect(screen.getByText(/Task management/)).toBeInTheDocument()
  })
})