// Phone number + PIN accounts.
//
// Sign-up and log-in send the phone number and the 4-digit PIN as they are.
// Two things still need a longer secret built from the PIN (pinPassword):
//   - accounts made before the server supported PINs were saved with it
//   - ChangePassword / ResetPassword refuse anything under 6 characters, so a
//     changed PIN is saved with it too
// So wherever an existing PIN is checked, try each of pinSecrets() in turn.

import { t } from '../i18n';

export const PIN_LENGTH = 4;
export const PHONE_LENGTH = 11;

const PLACEHOLDER_EMAIL_DOMAIN = 'no-email.shopmate.invalid';

export const digitsOnly = value => String(value ?? '').replace(/\D/g, '');

/** Turns "+92 300-1234567", "923001234567" or "3001234567" into "03001234567". */
export const normalizePhone = value => {
  let digits = digitsOnly(value);
  if (digits.startsWith('92')) {
    digits = `0${digits.slice(2)}`;
  } else if (digits.startsWith('3')) {
    digits = `0${digits}`;
  }
  return digits.slice(0, PHONE_LENGTH);
};

export const isValidPhone = phone => /^03\d{9}$/.test(phone);

/**
 * A short, plain-language problem with a partly typed number, or null.
 * Only complains about things the person can already see are wrong.
 */
export const phoneProblem = phone => {
  if (!phone) return null;
  if (phone[0] !== '0' || (phone.length > 1 && phone[1] !== '3')) {
    return t('phone.startsWith03');
  }
  return null;
};

/** "03001234567" -> "0300 1234567" (the way people write it). */
export const formatPhone = phone =>
  phone.length > 4 ? `${phone.slice(0, 4)} ${phone.slice(4)}` : phone;

export const pinPassword = (phone, pin) => `Sm#${pin}-${phone}`;

/** Every form a PIN may be saved in on the server, most likely first. */
export const pinSecrets = (phone, pin) => [pin, pinPassword(phone, pin)];

export const placeholderEmail = phone => `${phone}@${PLACEHOLDER_EMAIL_DOMAIN}`;

export const isPlaceholderEmail = email =>
  typeof email === 'string' &&
  email.toLowerCase().endsWith(`@${PLACEHOLDER_EMAIL_DOMAIN}`);

/**
 * Body for POST /api/AdminUser/signup. moduleId: 1 = personal, 2 = business.
 * The email is a placeholder: sign-up doesn't need one, but updating the
 * profile later does.
 */
export const signUpFields = ({ fullName, phone, pin, moduleId }) => ({
  ...(fullName?.trim() ? { fullName: fullName.trim() } : {}),
  phoneNumber: phone,
  email: placeholderEmail(phone),
  pin,
  confirmPIN: pin,
  moduleId,
});

/** Body for POST /api/Account/Login. `secret` is a PIN or an old password. */
export const loginFields = ({ phone, secret }) => ({
  phoneNumber: phone,
  pin: secret,
});

/** True when a sign-up error means the number is already registered. */
export const isAlreadyRegistered = message =>
  /already|taken|exist|duplicate/i.test(String(message ?? ''));

/**
 * Bodies for POST /api/Account/ChangePassword when changing a PIN, one per
 * form the current PIN may be saved in. Try them in order.
 */
export const changePinAttempts = ({ phone, currentPin, newPin }) => {
  const newPassword = pinPassword(phone, newPin);
  return pinSecrets(phone, currentPin).map(currentPassword => ({
    currentPassword,
    newPassword,
    confirmNewPassword: newPassword,
  }));
};
