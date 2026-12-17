import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from './App.jsx'

describe('App', () => {
  it('renders home route in the application skeleton', async () => {
    render(<App />)
    expect(await screen.findByRole('heading', { name: /Welcome to Hoops/i })).toBeInTheDocument()
  })
})