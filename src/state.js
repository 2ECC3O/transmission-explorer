// App-wide mutable state. Modules import S and read or write its fields.
export const S = {
  caseMode: 'cut',
  paused: matchMedia('(prefers-reduced-motion: reduce)').matches,
  mode: 'explore',
  throttle: 'light',
  roadV: 60,
  cmpDemo: false,
  exploreKey: 'honda5',
  cmpKeys: ['zf8', 'aisin8'],
};
