export function h(tag, attrs = {}, children = []) {
  return { tag, attrs, children };
}

export function fmt(n, d = 2) {
  return Number(n).toFixed(d).replace('.', ',');
}
