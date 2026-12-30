// Saving the monthly income ("salary") for the Monthly plan.
//
// Sign-up doesn't take a salary; POST /api/AdminUser/updateProfile/{userId}
// does, but it also requires a name and an email. So we send back the current
// values unchanged. The phone number is what people log in with: it must
// never be lost or changed here.
import { updateProfile } from '../api/Profile';
import { isValidPhone, normalizePhone, placeholderEmail } from './phoneAccount';

const first = (...values) =>
  values.find(v => typeof v === 'string' && v.trim().length > 0);

/** Body for the salary update, or null when there is too little to go on. */
export const salaryUpdateBody = ({
  user,
  details,
  rememberedPhone,
  salary,
}) => {
  const remembered = normalizePhone(rememberedPhone);
  const phoneNumber = first(
    details?.PhoneNumber,
    user?.PhoneNumber,
    user?.phoneNumber,
    isValidPhone(remembered) ? remembered : '',
  );
  const email =
    first(details?.Email, user?.Email, user?.email) ??
    (phoneNumber && placeholderEmail(normalizePhone(phoneNumber)));
  // People who gave no name at sign-up are known by their number.
  const fullName = first(details?.FullName, user?.FullName, phoneNumber);
  if (!fullName || !email) return null;
  return {
    fullName,
    email,
    ...(phoneNumber ? { phoneNumber } : {}),
    salary: Number(salary),
  };
};

/**
 * Saves the income typed at sign-up, right after the first log-in.
 * Resolves to true when saved; never throws, the account is already made.
 */
export const saveSignUpSalary = async ({ userId, fullName, phone, salary }) => {
  if (!userId) return false;
  try {
    const response = await updateProfile(
      userId,
      salaryUpdateBody({
        details: { FullName: fullName?.trim(), PhoneNumber: phone },
        salary,
      }),
    );
    return response.ok;
  } catch {
    return false;
  }
};

/** Digits only, no leading zeros, max 9 digits (up to Rs 999,999,999). */
export const cleanAmount = text =>
  String(text ?? '')
    .replace(/[^0-9]/g, '')
    .replace(/^0+(?=\d)/, '')
    .slice(0, 9);
