// @vitest-environment jsdom
import React from 'react';
import { afterEach, expect, it } from 'vitest';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import ActivityChart, { chartDays } from '@/components/activity-chart';
afterEach(cleanup);
it('uses consecutive calendar days across timezone and DST boundaries', () => {
  const rows = chartDays([], 'America/New_York', new Date('2026-11-02T05:30:00Z'));
  expect(rows.map((r) => r.day)).toEqual([
    '2026-10-27',
    '2026-10-28',
    '2026-10-29',
    '2026-10-30',
    '2026-10-31',
    '2026-11-01',
    '2026-11-02',
  ]);
  expect(chartDays([], 'Asia/Kolkata', new Date('2026-12-05T22:00:00Z')).at(-1)?.day).toBe(
    '2026-12-06',
  );
});
it('exposes keyboard-accessible daily values and working series controls', () => {
  render(<ActivityChart data={[]} timezone="UTC" />);
  const opens = screen.getByRole('button', { name: 'Opens 0' });
  expect(opens.getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(opens);
  expect(opens.getAttribute('aria-pressed')).toBe('false');
  const day = screen.getAllByRole('button', { name: /0 opens, 0 clicks/ })[0];
  fireEvent.focus(day);
  expect(day.getAttribute('aria-pressed')).toBe('true');
  expect(screen.getByText('View data table')).toBeTruthy();
});
