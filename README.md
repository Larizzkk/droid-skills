# droid-skills

An unofficial skill report for [osu!droid](https://new.osudroid.moe/) profiles. The site loads a public player profile, names the play style behind the numbers, scores six skill axes, draws a radar, an accuracy trend, and a grade donut, breaks down judgements, PP decay and recent activity, lists the top 50 plays or every score on record, and explains the method.

The project is static. It can be hosted on GitHub Pages with no server, database, or API key.

## Features

- Search by username or numeric ID through `GET /profile-username/{username}` and `GET /profile-uid/{id}`.
- Six axes: Aim, Speed, Stamina, Reading, Precision, and Consistency. The index is the mean of the axes times 10, from 0 to 1000.
- Interactive radar. Vertices and skill rows work with a mouse, touch, and keyboard.
- Accuracy chart for recent plays. Hover, tap, or use the arrow keys, `Home`, and `End`.
- Grade mix for the top 50, the share of PP from the five best plays, and mod usage.
- Play style: one named read on the player, from a catalogue of 35 types such as The HD Ghost, The Career Grinder, or The Blank Slate, with the two or three numbers that earned it.
- Play patterns: a hit breakdown from the judgement counters, a PP decay curve with the top 1, 5, 10, and 25 share of the pool, and an activity panel with freshness, weekly pace, effective clock, and mod-family distribution.
- Touchable charts: the decay bars, the judgement bar, and the grade ring answer a drag, a tap, or the arrow keys, and a readout under each chart spells out the selected slice. Tapping a mod row filters the list below it.
- Top 50 plays or every score on record: the `All scores` button unions the ranked window with the last 50 played, then a table on desktop and cards on phones, with a toggle between 10 and all rows, sorting by PP, accuracy, combo, or date, and mod-family filters.
- Shareable URL state: `?player=Rian8337` or `?player=177955` opens the same report.
- Profile cache in `localStorage` for 15 minutes. Refresh always requests live data.
- Black and soft-pink theme, responsive from 320 px, visible focus, reduced motion support, semantic tables, and labelled charts. On phones the section links drop out of the header so it stays one line.
- When the API fails, the site shows a plain error and keeps the demo profile one click away.

## Quick start

Use Node.js 22.12 or newer.

```bash
npm ci
npm run dev
```

Vite prints a local address, usually `http://localhost:5173`.

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Local development with hot reload |
| `npm run build` | Type check and production build into `dist/` |
| `npm run preview` | Serve the built site locally |
| `npm run lint` | ESLint with TypeScript, React Hooks, Refresh, and jsx-a11y |
| `npm test` | Vitest: 98 tests |
| `npm run test:watch` | Tests in watch mode |
| `npm run check` | Lint, tests, and build in one command |

## API and data

The site uses the [osu!droid Public API 2.3.0](https://new.osudroid.moe/api2/docs) at `https://new.osudroid.moe/api2/frontend`.

| Purpose | Request |
| --- | --- |
| Profile by username | `/profile-username/{username}` |
| Profile by ID | `/profile-uid/{id}` |
| Avatar | `/avatar/userid/{userId}?size=256` |
| Banner | `/banner/userid/{userId}?v={BannerHash}` |

The API needs no key and allows CORS, so the browser calls it directly. droid-skills does not use `score-search` because the profile already includes `Top50Plays` and `Last50Scores`. Rank and stats come from those fields unchanged.

The demo profile `floemiauwu` is a real public snapshot from December 18, 2026, stored in `src/data/demoProfile.json`. It lets the site show charts and work offline on first load. Refresh loads live data.

Cache keys use `droid-skills:profile:<lowercase query>` and expire after 15 minutes. If storage is full or blocked, the site keeps working without a cache.

## How the index works

The public API does not return beatmap stars, BPM, or length. droid-skills is an estimate from the data that is available, not an official rating and not a replay analysis.

1. Base: `base = 100 × (1 − e^−(OverallPP / 3200)^0.72)`.
2. Up to 25 top plays with PP are used. Each lower play is weighted by 0.94 per rank.
3. Axes:
   - **Aim**: base, accuracy in top plays, HR and HD bonuses, a small EZ penalty.
   - **Speed**: average rate (CS `rateMultiplier`, otherwise DT/NC = 1.5 and HT/DC = 0.75) and the share of faster plays.
   - **Stamina**: share of plays without misses and how much combo is kept.
   - **Reading**: HD, HR, FL, and higher rates; EZ lowers the score.
   - **Precision**: weighted accuracy across the top 25, miss rate, and a small EZ penalty.
   - **Consistency**: accuracy spread and the share of plays without misses.
4. With fewer than ten rated plays, signals mix with a neutral 0.5.
5. Each axis is rounded to a whole number from 0 to 100. The index is the mean of the six rounded axes times 10.

The formulas and tests live in `src/lib/skills.ts` and `src/lib/skills.test.ts`. The 3200 scale was tuned on real profiles of different levels: about 900 PP gives roughly 33/100 on the base, and 18,000 PP gives about 97/100.

## Tests

```bash
npm test
```

- `skills.test.ts`: axes, index, empty profile, growth with PP, mod effects, EZ, misses, and a single play.
- `mods.test.ts`: CS, DT, NC, HT, mod chips, and families.
- `charts.test.ts`: map title parsing, grades, trend, mods, PP concentration, and the accuracy scale.
- `playFilters.test.ts`: top-50 sorting, mod-family filters, the score pool as top or all, and the list labels they produce.
- `playerType.test.ts`: catalogue variety, the priority order, and one style per habit.
- `insights.test.ts`: judgement ratios, PP decay shares, freshness buckets, overlap, and clock and mod-family distributions.
- `api.test.ts`: query validation, URLs, 404/429/5xx/network/abort errors, cache, and TTL.
- `format.test.ts`: numbers, dates, regions, percents, and plural forms.
- `App.test.tsx`: demo, search by name and ID, errors, URL loading, fallback, radar, play patterns, decay scrubbing, the top list toggle and filters, the all-scores switch, and sharing.

## Deploy to GitHub Pages

1. Create a repository and push the project to the `main` branch.
2. Open **Settings → Pages**.
3. Under **Build and deployment → Source**, choose **GitHub Actions**.
4. Push to `main` or run the **Deploy to GitHub Pages** workflow manually.

The workflow in `.github/workflows/deploy.yml` runs `npm ci`, lint, tests, and the build, then publishes `dist/`. No `base` change is needed: `vite.config.ts` sets `base: './'`, so assets work at a domain root and under `/repository-name/`. `public/.nojekyll` is included.

The site is static and uses relative paths, so it also runs on Cloudflare Pages, Netlify, or any static host without code changes.

## Structure

```text
src/
  App.tsx                 state, search, URL, cache, sharing
  components/             header, hero, player card, radar, charts, play patterns, top plays, method
  data/                   demo profile snapshot
  lib/
    api.ts                API client, validation, cache
    skills.ts             six axes and index
    insights.ts           judgement, PP decay, and activity math
    mods.ts               mod parsing and rates
    charts.ts             chart and table data
    playerType.ts         play-style classifier
    playerStyles.ts       play-style catalogue and matchers
    playFilters.ts        score pool, sorting, filters, and list labels
    format.ts             Intl formatting
  test/                   setup and factories
  styles.css              design system and responsive rules
.github/workflows/        GitHub Pages deploy
public/                   favicon, robots.txt, .nojekyll
```

## Limits and disclaimer

droid-skills is a fan project. It is not affiliated with osu!droid, osu!, or ppy Pty Ltd. Names and logos belong to their owners. Skill scores describe play habits from public data. They do not replace the official profile, PP, or a replay review.

## Third-party assets

Fonts [Bricolage Grotesque](https://fonts.google.com/specimen/Bricolage+Grotesque), [IBM Plex Sans](https://fonts.google.com/specimen/IBM+Plex+Sans), and [IBM Plex Mono](https://fonts.google.com/specimen/IBM+Plex+Mono) are loaded from Google Fonts under the SIL Open Font License. Interface icons were drawn for this project.
