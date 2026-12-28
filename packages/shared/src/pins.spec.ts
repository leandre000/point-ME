import { describe, expect, it } from 'vitest';
import { AREAS, nearestArea, searchAreas } from './areas.js';
import { inServiceArea } from './domain.js';
import { directionLinks, edgesOf, groupPins, nextInGroup } from './pins.js';

const at = (id: string, lat: number, lng: number) => ({ id, lat, lng });

describe('pins', () => {
  const pins = [at('a', -1.95, 30.12), at('b', -1.9501, 30.1201), at('c', -1.99, 30.06)];
  it('become one when they would cover each other, and come apart closer by', () => {
    expect(groupPins(pins, 12).map((g) => g.pins.length)).toEqual([2, 1]);
    expect(groupPins(pins, 19)).toHaveLength(3);
    expect(groupPins([], 12)).toEqual([]);
  });
  it('that never come apart are gone through one by one', () => {
    const [g] = groupPins([at('a', -1.95, 30.12), at('b', -1.95, 30.12)], 20);
    expect(nextInGroup(g!, null)).toBe('a'); expect(nextInGroup(g!, 'a')).toBe('b'); expect(nextInGroup(g!, 'b')).toBe('a');
  });
});

it('edges hold every place', () => { expect(edgesOf([at('a', -1.95, 30.12), at('b', -1.99, 30.06)])).toEqual([30.06, -1.99, 30.12, -1.95]); const [w, , e] = edgesOf([at('a', -1.95, 30.12)]); expect(e - w).toBeCloseTo(0.02); });

describe('neighbourhoods', () => {
  it('all lie where PointMe is open', () => { for (const a of AREAS) expect(inServiceArea(a), a.name).toBe(true); });
  it('are named for a pin close by, and not guessed far away', () => {
    expect(nearestArea({ lat: -1.9426, lng: 30.138 })).toBe('Kimironko');
    expect(nearestArea({ lat: -1.85, lng: 30.0 })).toBeNull();
  });
  it('are found by the start of the name first, whatever the capitals', () => {
    expect(searchAreas('KIMI')[0]!.name).toMatch(/^Kimi/);
    expect(searchAreas('nyamirambo').map((a) => a.name)).toEqual(['Nyamirambo']);
    expect(searchAreas('k')).toEqual([]); expect(searchAreas('paris')).toEqual([]);
  });
});

describe('directions', () => {
  const to = { lat: -1.95, lng: 30.12 };
  it('fill in the place for each kind of phone, with a web page behind it', () => {
    expect(directionLinks(to, 'ios').app).toBe('https://maps.apple.com/?daddr=-1.95,30.12');
    expect(directionLinks(to, 'android').app).toBe('geo:-1.95,30.12?q=-1.95,30.12');
    for (const p of ['ios', 'android', 'other'] as const) expect(directionLinks(to, p).web).toBe('https://www.google.com/maps/dir/?api=1&destination=-1.95,30.12');
  });
});
