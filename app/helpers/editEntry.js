// Reads a saved expense or payment back into the form it was made with.
// The server names some fields differently per record type.

const MODES = [
  [/cash/i, 1],
  [/card|credit|debit/i, 3],
  [/bank|transfer/i, 2],
];

/** 1 cash, 2 bank, 3 card. */
export const paymentModeOf = record => {
  const value =
    record.PaymentMethodId ??
    record.PaymentModeId ??
    record.PaymentMethod ??
    record.Paymentmode ??
    record.PaymentMode ??
    record.paymentMode;
  if (Number(value) >= 1) return Number(value);
  return MODES.find(([re]) => re.test(String(value ?? '')))?.[1] ?? 1;
};

/** "2026-11-18T00:00:00" as that day on this phone, whatever its time zone. */
export const dateOf = record => {
  const [year, month, day] = String(record.ExpenseDate ?? record.ReceiptDate)
    .slice(0, 10)
    .split('-')
    .map(Number);
  return year && month && day ? new Date(year, month - 1, day) : new Date();
};

export const noteOf = record =>
  record.Description ?? record.Discription ?? record.description ?? '';

/** 1 personal, 2 business; `fallback` when the record doesn't say. */
export const moduleOf = (record, fallback) => {
  if (Number(record.ModuleId) >= 1) return Number(record.ModuleId);
  if (/self|personal/i.test(record.Module ?? '')) return 1;
  if (/business/i.test(record.Module ?? '')) return 2;
  return fallback;
};

/** Id of the row in `list` ({ Id, Name }) that the record points at, or null. */
export const idFrom = (list, id, name) => {
  const wanted = String(name ?? '')
    .trim()
    .toLowerCase();
  const row =
    (list ?? []).find(({ Id }) => id != null && String(Id) === String(id)) ??
    (list ?? []).find(
      ({ Name }) =>
        wanted &&
        String(Name ?? '')
          .trim()
          .toLowerCase() === wanted,
    );
  return row?.Id ?? null;
};

export const hasPhoto = record =>
  Object.entries(record).some(
    ([key, value]) => /image|photo|attachment/i.test(key) && Boolean(value),
  );
