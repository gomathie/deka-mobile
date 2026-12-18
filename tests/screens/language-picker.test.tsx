import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { LanguageField } from '@/components/language-picker';
import { setupI18n } from '@/i18n';

const mockSetLanguage = jest.fn();

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('@/state/app', () => ({ useApp: () => ({ language: 'en', setLanguage: mockSetLanguage }) }));

beforeAll(() => { setupI18n('en'); });
beforeEach(() => { mockSetLanguage.mockReset(); jest.spyOn(Alert, 'alert').mockImplementation(() => {}); });

// Seven languages, each in its own name, so a person finds theirs whatever is showing.
it('lists every language in its own name and switches to the one chosen', async () => {
  mockSetLanguage.mockResolvedValueOnce(false);
  await render(<LanguageField />);
  await fireEvent.press(screen.getByRole('button', { name: 'Language: English' }));
  for (const name of ['English', 'Français', 'Español', 'Português', 'العربية', 'Русский', 'Kiswahili']) expect(screen.getAllByText(name).length).toBeGreaterThan(0);
  expect(screen.getAllByRole('radio')).toHaveLength(7);
  await fireEvent.press(screen.getByText('Kiswahili'));
  await waitFor(() => expect(mockSetLanguage).toHaveBeenCalledWith('sw'));
  expect(Alert.alert).not.toHaveBeenCalled();
});

// React Native sets the reading direction at start, so Arabic asks to reopen.
it('asks to reopen DEKA when the reading direction changes', async () => {
  mockSetLanguage.mockResolvedValueOnce(true);
  await render(<LanguageField />);
  await fireEvent.press(screen.getByRole('button', { name: 'Language: English' }));
  await fireEvent.press(screen.getByText('العربية'));
  await waitFor(() => expect(Alert.alert).toHaveBeenCalledWith('Reopen DEKA', expect.stringContaining('open it again')));
  expect(mockSetLanguage).toHaveBeenCalledWith('ar');
});
