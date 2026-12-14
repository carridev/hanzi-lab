import { parseRoute, type Route } from './route';

/*
 * Cada entrada del historial guarda su posición, para saber si "atrás" se queda
 * dentro de la app o saldría de ella (al abrir un enlace directo a una ficha).
 */
const positionOf = (state: unknown) => (state as { pos?: number } | null)?.pos;

let position = positionOf(history.state) ?? 0;
history.replaceState({ pos: position }, '');

/** Panel de la izquierda: las fichas se abren sobre el que ya estuviera. */
export type Side = { name: 'search' } | { name: 'lists'; id?: string };
const sideOf = (route: Route, previous: Side): Side =>
  route.name === 'search' || route.name === 'lists' ? route : previous;

const initial = parseRoute(location.hash);
const state = $state<{ route: Route; side: Side; canGoBack: boolean }>({
  route: initial,
  side: sideOf(initial, { name: 'search' }),
  canGoBack: position > 0,
});

addEventListener('hashchange', () => {
  const known = positionOf(history.state);
  position = known ?? position + 1;
  if (known === undefined) history.replaceState({ pos: position }, '');
  state.route = parseRoute(location.hash);
  state.side = sideOf(state.route, state.side);
  state.canGoBack = position > 0;
});

export const router = {
  get route() {
    return state.route;
  },
  get side() {
    return state.side;
  },
  back() {
    if (state.canGoBack) history.back();
    else location.hash = '#/';
  },
};
