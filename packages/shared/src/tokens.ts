/** Design tokens. The brand guide, web CSS and mobile styles all read from this file. */
export const colors = {
  pine: '#0B3B2E', pineDeep: '#06261D', moss: '#1F6B50', hivis: '#D8F24A', hivisSoft: '#F1FAC4',
  signal: '#FF6A3D', signalSoft: '#FFE9E1', signalInk: '#B5390F', sky: '#CFE8F5', skyInk: '#14506E',
  ink: '#0E1B17', slate: '#52635C', line: '#DDE6E1', mist: '#F2F6F4', white: '#FFFFFF', danger: '#B42318',
} as const;
export const radius = { sm: 10, md: 16, lg: 24, pill: 999 } as const;
export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 40 } as const;
export const motion = { fast: 140, base: 240, slow: 420, spring: { damping: 18, stiffness: 220 } } as const;
