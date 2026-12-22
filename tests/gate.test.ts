import { saveGateWrite, searchable, tidyRegistration } from '../src/lib/gate';
import { QUEUEABLE } from '../src/lib/queue';
import { RequestError } from '../src/lib/session';

// Why: one spelling per lorry, as the server stores it (lead, 2026-12-21).
it('writes a registration in capitals with single spaces', () => {
  expect(tidyRegistration('gr  1187-25')).toBe('GR 1187-25');
  expect(tidyRegistration('  gt 7730')).toBe('GT 7730');
});

// Why: suggestions start after about 3 letters (owner); spaces do not count.
it('searches from 3 letters', () => {
  expect(searchable('gr')).toBe(false);
  expect(searchable('g r 1')).toBe(true);
});

// Why: the owner allowed gate loads and security's money to wait on the phone
// (protected decision "Offline writes", widened 2026-12-21), and the driver's field
// writes once unparked (owner, 2026-12-22); never money.
it('lets only field work wait: counts, shifts, loads, money records and driver writes', () => {
  expect([...QUEUEABLE]).toEqual(['stock_count', 'shift_production', 'gate_load', 'gate_collection', 'trip_start', 'trip_complete', 'delivery_proof', 'stop_problem', 'fuel_entry', 'draft_sale']);
});

describe('saving a gate write', () => {
  const input = { kind: 'gate_load' as const, path: '/water-factory/gate/loads', body: { quantity: 5 }, label: 'Load', key: 'k-1' };

  // Why: online, the loader must read the server's warning (stock below zero) at the gate.
  it('sends at once online and returns the warnings', async () => {
    const add = jest.fn();
    const write = jest.fn(async () => ({ data: { id: 1 }, warnings: ['Stock went below zero.'] }));
    expect(await saveGateWrite({ online: true, queue: { add }, write }, input)).toEqual({ queued: false, warnings: ['Stock went below zero.'] });
    expect(write).toHaveBeenCalledWith(input.path, input.body, 'k-1');
    expect(add).not.toHaveBeenCalled();
  });

  // Why: the gate has the weakest network; a load is never lost to it.
  it('keeps it on the phone, with the same key, when the network fails or is off', async () => {
    const add = jest.fn();
    const write = jest.fn(async () => { throw new TypeError('Network request failed'); });
    expect(await saveGateWrite({ online: true, queue: { add }, write }, input)).toEqual({ queued: true, warnings: [] });
    expect(await saveGateWrite({ online: false, queue: { add }, write }, input)).toEqual({ queued: true, warnings: [] });
    expect(add).toHaveBeenCalledWith('gate_load', { method: 'POST', path: input.path, body: input.body, label: 'Load', key: 'k-1' });
    expect(write).toHaveBeenCalledTimes(1);
  });

  // Why: a refusal is the server's answer; the form shows it, it is not queued to fail again.
  it('shows a refusal instead of keeping it', async () => {
    const add = jest.fn();
    const write = jest.fn(async () => { throw new RequestError(422, 'Only 180 bags are left on this sale.'); });
    await expect(saveGateWrite({ online: true, queue: { add }, write }, input)).rejects.toThrow('Only 180 bags');
    expect(add).not.toHaveBeenCalled();
  });
});
