// Tiny pub/sub so the simulation can ask the UI to refresh without importing it.
const h = {};
export const on = (e, f) => (h[e] ||= []).push(f);
export const emit = (e, ...a) => (h[e] || []).forEach(f => f(...a));
