import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LandingPage } from '../pages/public/LandingPage';
import { formatINR } from '../components/ui';

describe('MedOnly Web UI', () => {
  it('renders landing page tagline and primary CTAs', () => {
    render(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>,
    );
    expect(screen.getAllByText(/Better Healthcare\. Smarter Decisions\. Lower Costs\./i).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: /Get Started/i }).length).toBeGreaterThanOrEqual(1);
  });

  it('formats INR currency consistently', () => {
    expect(formatINR(30000)).toBe('₹30,000');
    expect(formatINR(null)).toBe('—');
  });
});
