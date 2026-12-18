import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import App from './App'

vi.mock('./auth/authStore', () => ({
  useAuthStore: (selector: (state: { bootstrap: () => void }) => unknown) =>
    selector({ bootstrap: vi.fn() }),
}))

describe('App', () => {
  it('renders the shell home route', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ status: 'healthy', database: 'ok' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    render(<App />)

    expect(await screen.findByRole('heading', { name: /welcome to hoops/i })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: /main/i })).toBeInTheDocument()
  })
})