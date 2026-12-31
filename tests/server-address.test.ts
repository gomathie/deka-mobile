import { serverAddress } from '../src/lib/server-address';

// Why: the computer's Wi-Fi address changes; the phone already knows it from
// opening Metro, so a practice address may say {metro} instead (see the helper).

it('keeps a written address as it is, without the last slash', () => {
  expect(serverAddress(' https://cloud.dekacentral.com/admin/api/v1/ ', '192.168.0.101:8084', true)).toBe('https://cloud.dekacentral.com/admin/api/v1');
  expect(serverAddress(undefined, '192.168.0.101:8084', true)).toBe('');
});

it('puts the address the phone used to reach Metro in place of {metro}', () => {
  expect(serverAddress('http://{metro}:8787/admin/api/v1', '192.168.0.101:8083', true)).toBe('http://192.168.0.101:8787/admin/api/v1');
  expect(serverAddress('http://{metro}:8787/admin/api/v1', '[::1]:8083', true)).toBe('http://[::1]:8787/admin/api/v1');
});

it('gives no address when there is no Metro, or in a release build', () => {
  expect(serverAddress('http://{metro}:8787/admin/api/v1', undefined, true)).toBe('');
  expect(serverAddress('http://{metro}:8787/admin/api/v1', '192.168.0.101:8083', false)).toBe('');
});
