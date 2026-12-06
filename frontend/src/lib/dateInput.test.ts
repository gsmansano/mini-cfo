import { describe, expect, it } from 'vitest';
import { displayToISO, isoToDisplay, maskDateInput } from './dateInput';

describe('date field text', () => {
  it('shows an ISO date as dd/mm/aaaa', () => {
    expect(isoToDisplay('2026-12-05')).toBe('05/12/2026');
    expect(isoToDisplay('')).toBe('');
    expect(isoToDisplay('05/12/2026')).toBe('');
  });

  it('adds the slashes while typing and keeps only eight digits', () => {
    expect(maskDateInput('0')).toBe('0');
    expect(maskDateInput('051')).toBe('05/1');
    expect(maskDateInput('05122026')).toBe('05/12/2026');
    expect(maskDateInput('05/12/20261')).toBe('05/12/2026');
    expect(maskDateInput('5-12')).toBe('51/2');
  });

  it('reads day first and refuses impossible dates', () => {
    expect(displayToISO('05/12/2026')).toBe('2026-12-05');
    expect(displayToISO('12/31/2026')).toBeNull();
    expect(displayToISO('31/02/2026')).toBeNull();
    expect(displayToISO('05/12/26')).toBeNull();
  });
});
