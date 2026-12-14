/** Acción para el final de una lista larga: avisa al acercarse al borde de su contenedor. */
export function loadMore(node: HTMLElement, more: () => void) {
  const observer = new IntersectionObserver(([entry]) => entry?.isIntersecting && more(), {
    root: node.closest('.scroll'),
    rootMargin: '600px',
  });
  observer.observe(node);
  return { destroy: () => observer.disconnect() };
}
