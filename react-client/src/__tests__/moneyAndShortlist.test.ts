import { describe, expect, test } from 'vitest';
import {
  calculateEstimatedTotalMinor,
  formatMinorToUah,
  minorToUahInput,
  parseUahToMinor,
} from '../shared/utils/money';
import {
  clearShortlist,
  removeFromShortlist,
  selectIsShortlisted,
  selectShortlistCount,
  selectShortlistIds,
  setShortlistIds,
  shortlistReducer,
  toggleShortlist,
} from '../features/shortlist/shortlistSlice';

describe('money та shortlistSlice', () => {
  test('parseUahToMinor конвертує гривні в копійки на граничних значеннях', () => {
    expect(parseUahToMinor('0')).toEqual({ ok: true, valueMinor: 0 });
    expect(parseUahToMinor('0.00')).toEqual({ ok: true, valueMinor: 0 });
    expect(parseUahToMinor('125.50')).toEqual({ ok: true, valueMinor: 12550 });
    expect(parseUahToMinor('125,5')).toEqual({ ok: true, valueMinor: 12550 });
    expect(parseUahToMinor('19.99')).toEqual({ ok: true, valueMinor: 1999 });
    expect(parseUahToMinor('1000000.00')).toEqual({ ok: true, valueMinor: 100_000_000 });

    expect(parseUahToMinor('1000000.01').ok).toBe(false);
    expect(parseUahToMinor('-1').ok).toBe(false);
    expect(parseUahToMinor('10.999').ok).toBe(false);
    expect(parseUahToMinor('').ok).toBe(false);
    expect(parseUahToMinor('abc').ok).toBe(false);
  });

  test('calculateEstimatedTotalMinor рахує суму включно з нульовою ціною', () => {
    expect(calculateEstimatedTotalMinor(0, 7)).toBe(0);
    expect(calculateEstimatedTotalMinor(12550, 3)).toBe(37650);
    expect(calculateEstimatedTotalMinor(12550, 0)).toBe(0);

    expect(formatMinorToUah(0)).toBe('0,00 грн');
    expect(formatMinorToUah(12550)).toBe('125,50 грн');
    expect(minorToUahInput(12550)).toBe('125.50');
  });

  test('shortlistSlice зберігає тільки масив id товарів', () => {
    let state = shortlistReducer({ ids: [] }, toggleShortlist('res-01'));
    expect(state).toEqual({ ids: ['res-01'] });

    state = shortlistReducer(state, toggleShortlist('res-05'));
    expect(selectShortlistIds({ shortlist: state })).toEqual(['res-01', 'res-05']);
    expect(selectShortlistCount({ shortlist: state })).toBe(2);
    expect(selectIsShortlisted({ shortlist: state }, 'res-05')).toBe(true);

    state = shortlistReducer(state, toggleShortlist('res-01'));
    expect(state).toEqual({ ids: ['res-05'] });

    state = shortlistReducer(state, setShortlistIds(['res-02', ' res-02 ', 'res-09']));
    expect(state).toEqual({ ids: ['res-02', 'res-09'] });

    state = shortlistReducer(state, removeFromShortlist('res-02'));
    expect(state).toEqual({ ids: ['res-09'] });

    state = shortlistReducer(state, clearShortlist());
    expect(state).toEqual({ ids: [] });
  });
});
