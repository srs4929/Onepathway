import { test, expect } from '@playwright/test';
import { student } from '../helpers/students';

// Run against a production build with a non-live backend origin; no real student writes.
test.skip(!process.env.ONEPATH_TEST_API_ORIGIN, 'Requires the production-build API fixture');

test('all four API clients use the configured backend in a production build', async ({ page }) => {
  const calls = [];
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/api/**', async route => {
    const url = new URL(route.request().url());
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'GET,POST,OPTIONS' };
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    calls.push(url);
    if (url.pathname === '/api/students/login') return route.fulfill({ json: student, headers });
    if (url.pathname === '/api/directions/options') return route.fulfill({ json: { discovery: {} }, headers });
    if (url.pathname.startsWith('/api/directions/students/')) return route.fulfill({ json: { finder_data: null, saved_directions: [], experiments: [] }, headers });
    if (url.pathname === '/api/goals/options') return route.fulfill({ json: { outcomes: [], skill_levels: [], saved_directions: [], topic_examples: [], examples: {} }, headers });
    if (url.pathname.startsWith('/api/goals/students/')) return route.fulfill({ json: { goals: [] }, headers });
    if (url.pathname.startsWith('/api/opportunity-finder/')) return route.fulfill({ json: { recommendations: [], saved: [], skill_levels: [], stale: true, generated: false }, headers });
    return route.fulfill({ status: 404, json: { detail: 'Unexpected test request' }, headers });
  });
  await page.goto('/#login');
  await page.getByLabel('Email').fill(student.email);
  await page.getByRole('button', { name: 'Continue to dashboard' }).click();
  await expect(page).toHaveURL(/#dashboard$/);
  await page.getByRole('button', { name: 'Direction Finder', exact: true }).click();
  await expect.poll(() => calls.some(url => url.pathname === '/api/directions/options')).toBe(true);
  await page.getByRole('button', { name: 'Goals', exact: true }).click();
  await expect.poll(() => calls.some(url => url.pathname === '/api/goals/options')).toBe(true);
  await page.getByRole('button', { name: 'Opportunities', exact: true }).click();
  await expect.poll(() => calls.some(url => url.pathname.startsWith('/api/opportunity-finder/'))).toBe(true);
  expect(calls.length).toBeGreaterThanOrEqual(4);
  for (const url of calls) expect(url.origin).toBe(process.env.ONEPATH_TEST_API_ORIGIN);
  expect(errors).toEqual([]);
});