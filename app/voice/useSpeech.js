import { useCallback, useEffect, useRef, useState } from 'react';
import { PermissionsAndroid, Platform } from 'react-native';
import NativeSpeech from '../../specs/NativeSpeech';
import { t } from '../i18n';

// Best first. Android hears Urdu itself. iPhones have no Urdu, but they do
// have Hindi written in Latin letters, which gives spoken Urdu as Roman Urdu.
const LOCALES = {
  ur: ['ur-PK', 'hi-Latn', 'hi-IN-translit'],
  en: ['en-US'],
};

/** The locale to listen in, or null when this phone has none for it. */
export const pickLocale = async language => {
  for (const locale of LOCALES[language]) {
    if (await NativeSpeech.isAvailable(locale)) return locale;
  }
  return null;
};

/** The phone's own (English) error, in the app's language where we know it. */
export const speechError = (message, language) => {
  // Android: 12 = language not supported, 13 = language not downloaded.
  if (language === 'ur' && /\((12|13)\)/.test(message)) {
    return t('voice.noUrdu');
  }
  if (/didn't catch/i.test(message)) return t('voice.notHeard');
  if (/no internet/i.test(message)) return t('common.noInternet');
  return message;
};

/**
 * Speech-to-text hook over the app's NativeSpeech module.
 *
 *   const { start, stop, cancel, listening, text, level, error } = useSpeech();
 *
 * `text` updates live while listening; `onFinal(text)` fires once when the
 * recognizer settles on what was said. start('ur') listens for Urdu,
 * start('en') for English.
 */
export function useSpeech({ onFinal } = {}) {
  const [listening, setListening] = useState(false);
  const [text, setText] = useState('');
  const [level, setLevel] = useState(0);
  const [error, setError] = useState(null);
  const onFinalRef = useRef(onFinal);
  onFinalRef.current = onFinal;
  const languageRef = useRef('en');
  // Counts starts and cancels, so a start that was overtaken does nothing.
  const attempt = useRef(0);

  useEffect(() => {
    if (!NativeSpeech) return undefined;
    const sub = NativeSpeech.onSpeechEvent(event => {
      switch (event.type) {
        case 'partial':
          setText(event.text);
          break;
        case 'final':
          setText(event.text);
          onFinalRef.current?.(event.text);
          break;
        case 'volume':
          setLevel(event.level);
          break;
        case 'error':
          setError(speechError(event.error, languageRef.current));
          setListening(false);
          break;
        case 'end':
          setListening(false);
          setLevel(0);
          break;
      }
    });
    return () => {
      attempt.current += 1;
      sub.remove();
      NativeSpeech.cancel();
    };
  }, []);

  const start = useCallback(async (language = 'en') => {
    attempt.current += 1;
    const mine = attempt.current;
    languageRef.current = language;
    setError(null);
    setText('');
    if (!NativeSpeech) {
      setError('Voice input needs the latest app build.');
      return;
    }
    if (Platform.OS === 'android') {
      const result = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
      );
      if (result !== PermissionsAndroid.RESULTS.GRANTED) {
        setError('Allow microphone access to add expenses by voice.');
        return;
      }
    }
    const granted = await NativeSpeech.requestPermission();
    if (!granted) {
      setError('Allow microphone and speech access in Settings.');
      return;
    }
    const locale = await pickLocale(language);
    if (mine !== attempt.current) return;
    if (!locale && language === 'ur') {
      setError(t('voice.noUrdu'));
      return;
    }
    setListening(true);
    NativeSpeech.start(locale ?? 'en-US');
  }, []);

  const stop = useCallback(() => NativeSpeech?.stop(), []);
  const cancel = useCallback(() => {
    attempt.current += 1;
    NativeSpeech?.cancel();
    setListening(false);
    setLevel(0);
  }, []);

  return { start, stop, cancel, listening, text, setText, level, error };
}

export default useSpeech;
