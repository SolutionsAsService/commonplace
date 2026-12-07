// Slice 50: a browser-free visibility predicate used to cull props on the largest size.
export const visibleAt = (p, cw, ch, margin = 140) => p[0] > -margin && p[0] < cw + margin && p[1] > -margin && p[1] < ch + margin;
