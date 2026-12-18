import rawProfile from './demoProfile.json';
import type { DroidProfile } from '../types/osudroid';
import { normalizeProfile } from '../lib/api';

export const DEMO_CAPTURED_AT = '2026-12-18T15:00:00.000Z';
export const DEMO_PROFILE: DroidProfile = normalizeProfile(rawProfile);
