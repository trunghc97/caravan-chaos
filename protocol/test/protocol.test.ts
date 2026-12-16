import { createGame, legalActions, rngFromSeed } from '@caravan/rules-engine';
import { describe, expect, it } from 'vitest';
import { actionSchema, clientMessageSchema, nameSchema, parseServerMessage, roomCodeSchema } from '../src/index.js';

describe('protocol', () => {
  it('nhận mọi hành động hợp lệ của engine', () => {
    const { state } = createGame(4, rngFromSeed('p'));
    for (const action of legalActions(state, state.active)) expect(actionSchema.parse(action)).toEqual(action);
  });

  it('từ chối tin lạ, trường thừa và giá trị ngoài khoảng', () => {
    for (const message of [
      {}, { type: 'cheat' }, { type: 'start', extra: 1 },
      { type: 'action', version: 0, action: { type: 'draw_wind', caravan: 'camel' } },
      { type: 'action', version: 0, action: { type: 'draw_wind', caravan: 'onyx', steps: 3 } },
      { type: 'action', version: -1, action: { type: 'draw_wind', caravan: 'onyx' } },
      { type: 'action', version: 0, action: { type: 'route_mark', space: 1.5, mark: 'oasis' } },
    ]) expect(clientMessageSchema.safeParse(message).success).toBe(false);
  });

  it('chuẩn hóa tên và mã phòng', () => {
    expect(nameSchema.parse('  Trung \n​ Hà ')).toBe('Trung Hà');
    expect(nameSchema.safeParse('   ').success).toBe(false);
    expect(nameSchema.safeParse('x'.repeat(17)).success).toBe(false);
    expect(roomCodeSchema.parse('ab2cd')).toBe('AB2CD');
    expect(roomCodeSchema.safeParse('AB0CD').success).toBe(false);
  });

  it('bỏ qua tin server hỏng', () => {
    expect(parseServerMessage('{')).toBeNull();
    expect(parseServerMessage('{"type":"x"}')).toBeNull();
    expect(parseServerMessage('null')).toBeNull();
  });
});
