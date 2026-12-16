import type { GameEvent } from '@caravan/rules-engine';
import { CARAVAN_LOOKS } from './caravans.js';
import { t } from './i18n.svelte.js';

/** Một câu kể lại sự kiện. `name` trả tên hiển thị của ghế. */
export function describe(event: GameEvent, name: (seat: number) => string): string {
  const caravan = (id: keyof typeof CARAVAN_LOOKS) => CARAVAN_LOOKS[id].name;
  switch (event.type) {
    case 'game_started': return t('ev_game_started', { name: name(event.order[0]!) });
    case 'day_started': return t(`ev_${event.event.kind}`, { space: event.event.space, caravan: caravan(event.event.caravan) });
    case 'wind': return t(event.mark === null ? 'ev_wind' : `ev_wind_${event.mark}`, { name: name(event.seat), caravan: caravan(event.caravan), steps: event.steps });
    case 'leg_contract':
    case 'final_contract': return t(`ev_${event.type}`, { name: name(event.seat), caravan: caravan(event.caravan) });
    case 'route_mark': return t('ev_route_mark', { name: name(event.seat), mark: t(event.mark).toLowerCase(), space: event.space });
    case 'leg_settled': return t('ev_leg_settled', { day: event.day, first: caravan(event.ranking[0]!), second: caravan(event.ranking[1]!) });
    case 'final_settled': return t('ev_final_settled', { first: caravan(event.ranking[0]!), second: caravan(event.ranking[1]!), third: caravan(event.ranking[2]!) });
    case 'game_over': return t('ev_game_over', { names: event.winners.map(name).join(', ') });
  }
}
