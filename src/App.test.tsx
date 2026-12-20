import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { DEMO_PROFILE } from './data/demo';
import { jsonResponse } from './test/fixtures';

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

async function searchFor(user: ReturnType<typeof userEvent.setup>, query: string) {
  const input = screen.getByLabelText('osu!droid username or ID');
  await user.clear(input);
  await user.type(input, query);
  await user.click(screen.getByRole('button', { name: 'Analyze' }));
}

describe('App', () => {
  it('renders the demo profile with radar, trend chart and top plays without fetching', () => {
    render(<App />);

    expect(
      screen.getByRole('heading', { level: 1, name: /See what your plays are made of/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: DEMO_PROFILE.Username })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: /Radar of six skill axes/ })).toBeInTheDocument();
    expect(
      screen.getByRole('slider', { name: 'Accuracy chart for recent plays' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/^Demo snapshot/)).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('searches by username, updates the report, input and URL, and stores the profile in cache', async () => {
    const user = userEvent.setup();
    const liveProfile = { ...DEMO_PROFILE, UserId: 51076, Username: 'Rian8337', OverallPP: 8926.29 };
    fetchMock.mockResolvedValueOnce(jsonResponse(liveProfile));

    render(<App />);
    await searchFor(user, 'Rian8337');

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Rian8337' }),
    ).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      'https://new.osudroid.moe/api2/frontend/profile-username/Rian8337',
    );
    expect(screen.getByLabelText('osu!droid username or ID')).toHaveValue('Rian8337');
    expect(window.location.search).toBe('?player=Rian8337');
    expect(screen.getByText(/^Live API/)).toBeInTheDocument();
    expect(window.localStorage.getItem('droid-skills:profile:rian8337')).toContain('Rian8337');
  });

  it('searches by numeric ID through the profile-uid endpoint', async () => {
    const user = userEvent.setup();
    const liveProfile = { ...DEMO_PROFILE, Username: 'ByIdPlayer' };
    fetchMock.mockResolvedValueOnce(jsonResponse(liveProfile));

    render(<App />);
    await searchFor(user, '177955');

    expect(
      await screen.findByRole('heading', { level: 2, name: 'ByIdPlayer' }),
    ).toBeInTheDocument();
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      'https://new.osudroid.moe/api2/frontend/profile-uid/177955',
    );
    expect(window.location.search).toBe('?player=177955');
  });

  it('shows an inline validation error for an empty query and keeps the current report', async () => {
    const user = userEvent.setup();
    render(<App />);

    await searchFor(user, '   ');

    expect(await screen.findByRole('alert')).toHaveTextContent('Enter a username or player ID.');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { level: 2, name: DEMO_PROFILE.Username })).toBeInTheDocument();
    expect(screen.getByLabelText('osu!droid username or ID')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
  });

  it('keeps the previous report when a new search returns 404 and explains the failure', async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce(jsonResponse({ error: 'User not found' }, 404));

    render(<App />);
    await searchFor(user, 'no_such_player_here');

    expect(await screen.findByRole('alert')).toHaveTextContent('Player not found');
    expect(screen.getByRole('heading', { level: 2, name: DEMO_PROFILE.Username })).toBeInTheDocument();
    expect(window.location.search).toBe('');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('opens a player from ?player=… on first load', async () => {
    const liveProfile = { ...DEMO_PROFILE, Username: 'LivePlayer', UserId: 12345 };
    fetchMock.mockResolvedValueOnce(jsonResponse(liveProfile));
    window.history.replaceState(null, '', '/?player=177955');

    render(<App />);

    expect(
      await screen.findByRole('heading', { level: 2, name: 'LivePlayer' }),
    ).toBeInTheDocument();
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      'https://new.osudroid.moe/api2/frontend/profile-uid/177955',
    );
    expect(screen.getByLabelText('osu!droid username or ID')).toHaveValue('LivePlayer');
    expect(window.location.search).toBe('?player=177955');
  });

  it('shows a full-page fallback when the initial URL profile fails, then can open the demo', async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce(jsonResponse({ error: 'User not found' }, 404));
    window.history.replaceState(null, '', '/?player=ghost_player');

    render(<App />);

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Could not open that profile' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Try again/ })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Open demo profile' }));

    expect(screen.getByRole('heading', { level: 2, name: DEMO_PROFILE.Username })).toBeInTheDocument();
    expect(window.location.search).toBe('');
    expect(
      screen.queryByRole('heading', { name: 'Could not open that profile' }),
    ).not.toBeInTheDocument();
  });

  it('switches the active radar skill when a vertex is selected', async () => {
    const user = userEvent.setup();
    render(<App />);

    const speedVertex = screen.getByRole('button', { name: /^Speed:/ });
    await user.click(speedVertex);

    expect(speedVertex).toHaveAttribute('aria-pressed', 'true');
    expect(
      screen.getByText(/How often your best plays use a faster clock/, {
        selector: '.radar-readout__text',
      }),
    ).toBeInTheDocument();
    expect(document.querySelector('.radar-readout__title')?.textContent).toContain('Speed');
  });

  it('switches the active radar skill when its radar label is selected', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: 'Select Speed skill' }));

    expect(document.querySelector('.radar-readout__title')?.textContent).toContain('Speed');
  });

  it('expands and collapses the mobile-friendly play list', async () => {
    const user = userEvent.setup();
    render(<App />);

    const playList = screen.getByRole('list', { name: 'Top 50 plays by PP' });
    expect(within(playList).getAllByRole('listitem')).toHaveLength(10);

    await user.click(screen.getByRole('button', { name: 'Show all 50' }));
    expect(within(playList).getAllByRole('listitem')).toHaveLength(50);

    await user.click(screen.getByRole('button', { name: /Show top 10/ }));
    expect(within(playList).getAllByRole('listitem')).toHaveLength(10);
  });

  it('summarises judgements, PP decay and recent activity', () => {
    render(<App />);

    expect(
      screen.getByRole('heading', { level: 2, name: 'Play patterns' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'PP decay' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Hit breakdown' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Activity' })).toBeInTheDocument();
    expect(screen.getByRole('slider', { name: /PP by rank/ })).toBeInTheDocument();
    expect(screen.getByText(/of the last \d+ scores already sit in the top 50/)).toBeInTheDocument();
  });

  it('scrubs the PP decay chart with the keyboard', async () => {
    const user = userEvent.setup();
    render(<App />);

    const chart = screen.getByRole('slider', { name: /PP by rank/ });
    expect(chart).toHaveAttribute('aria-valuenow', '1');

    await user.click(chart);
    await user.keyboard('{ArrowRight}');
    expect(chart).toHaveAttribute('aria-valuenow', '2');
    expect(screen.getByText('Rank #2')).toBeInTheDocument();

    await user.keyboard('{End}');
    expect(chart).toHaveAttribute('aria-valuenow', chart.getAttribute('aria-valuemax'));
  });

  it('sorts and filters the top 50 list', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByRole('list', { name: 'Top 50 plays by PP' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Accuracy' }));
    expect(screen.getByRole('list', { name: 'Top 50 plays, accuracy' })).toBeInTheDocument();
    expect(
      screen.getByText('Accuracy, highest first. On phones the list switches to cards.'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Easy' }));
    expect(screen.getByText('Showing 10 of 47')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'No mods' }));
    expect(screen.getByText('No plays match this filter.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByRole('list', { name: 'Top 50 plays by PP' })).toBeInTheDocument();
    expect(screen.getByText('Showing 10 of 50')).toBeInTheDocument();
  });

  it('filters the list when a mod row is tapped', async () => {
    const user = userEvent.setup();
    render(<App />);

    const rows = within(
      screen.getByRole('list', { name: 'Mod usage in the top 50' }),
    ).getAllByRole('button');
    expect(rows.length).toBeGreaterThan(0);
    const firstRow = rows[0]!;

    await user.click(firstRow);
    expect(firstRow).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('list', { name: /with .* mods$/ })).toBeInTheDocument();

    await user.click(firstRow);
    expect(firstRow).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('list', { name: 'Top 50 plays by PP' })).toBeInTheDocument();
  });

  it('inspects a grade from the donut legend', async () => {
    const user = userEvent.setup();
    render(<App />);

    const legend = screen.getByRole('list', { name: 'Grades and counts' });
    const rows = within(legend).getAllByRole('button');
    expect(rows.length).toBeGreaterThan(1);

    await user.click(rows[0]!);
    expect(rows[0]).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(/of the top 50$/)).toBeInTheDocument();

    await user.click(rows[0]!);
    expect(rows[0]).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('Tap a slice or a grade row to inspect it.')).toBeInTheDocument();
  });

  it('switches the list to every score on record', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: 'All scores' }));
    expect(
      screen.getByRole('heading', { level: 2, name: 'Every score on the record' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'All scores by PP' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Top 50' }));
    expect(screen.getByRole('heading', { level: 2, name: 'What builds the top 50' })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Top 50 plays by PP' })).toBeInTheDocument();
  });

  it('copies a share link and shows a confirmation toast', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: undefined,
    });

    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Share' }));

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(expect.stringContaining('?player=floemiauwu'));
    });
    expect(await screen.findByRole('status')).toHaveTextContent('Profile link copied');
  });
});
