import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from '../context/AuthContext'
import Landing from './Landing'
import { Login } from './Auth'
import Explore from './Explore'

function renderAt(path: string) {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/explore" element={<Explore />} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  )
}

describe('public pages render', () => {
  it('landing page shows the product name', () => {
    renderAt('/')
    expect(screen.getAllByText(/CampusFlow/).length).toBeGreaterThan(0)
  })

  it('login page renders email + password fields', () => {
    renderAt('/login')
    expect(document.querySelector('input[type="email"]')).toBeTruthy()
    expect(document.querySelector('input[type="password"]')).toBeTruthy()
  })

  it('explore page renders without crashing', () => {
    const { container } = renderAt('/explore')
    expect(container.querySelector('main, body, div')).toBeTruthy()
  })
})
