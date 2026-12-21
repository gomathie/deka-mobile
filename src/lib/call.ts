import { Linking } from 'react-native';

import type { Customer } from './api';

/** Call uses the mobile, else the phone, and is not offered when both are empty (lead, 13:10). */
export const phoneOf = (customer?: Pick<Customer, 'mobile' | 'phone'>) => customer?.mobile?.trim() || customer?.phone?.trim() || undefined;

export const call = (number: string) => void Linking.openURL(`tel:${number.replace(/[^\d+]/g, '')}`);
