import { parseRoute, type Route } from './route';

/*
 * Cada entrada del historial guarda su posición, para saber si "atrás" se queda
 * dentro de la app o saldría de ella (al abrir un enlace directo a una ficha).
 */
const positionOf = (state: unknown) => (state as { pos?: number } | null)?.pos;

let position = positionOf(history.state) ?? 0;
history.replaceState({ pos: position }, '');

const state = $state<{ route: Route; canGoBack: boolean }>({
  route: parseRoute(location.hash),
  canGoBack: position > 0,
});

addEventListener('hashchange', () => {
  const known = positionOf(history.state);
  position = known ?? position + 1;
  if (known === undefined) history.replaceState({ pos: position }, '');
  state.route = parseRoute(location.hash);
  state.canGoBack = position > 0;
});

export const router = {
  get route() {
    return state.route;
  },
  back() {
    if (state.canGoBack) history.back();
    else location.hash = '#/';
  },
};
