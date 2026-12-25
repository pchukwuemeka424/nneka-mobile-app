/** Client-side validation for self-reported check-in vitals. Educational tracking only. */

export type VitalsValidation =
  | { ok: true; systolicBp?: number; diastolicBp?: number; weightKg?: number }
  | { ok: false; message: string };

const DIGITS = /^\d+$/;
const WEIGHT = /^\d{2,3}(\.\d)?$/;

export function sanitizeDigits(value: string): string {
  return value.replace(/[^\d]/g, '').slice(0, 3);
}

export function sanitizeWeightInput(value: string): string {
  const cleaned = value.replace(/[^\d.]/g, '');
  const [whole = '', ...rest] = cleaned.split('.');
  const decimal = rest.join('').slice(0, 1);
  const head = whole.slice(0, 3);
  if (cleaned.includes('.')) return `${head}.${decimal}`;
  return head;
}

export function validateCheckInVitals(input: {
  systolic: string;
  diastolic: string;
  weight: string;
}): VitalsValidation {
  const systolicRaw = input.systolic.trim();
  const diastolicRaw = input.diastolic.trim();
  const weightRaw = input.weight.trim();

  const hasSystolic = systolicRaw.length > 0;
  const hasDiastolic = diastolicRaw.length > 0;

  if (hasSystolic !== hasDiastolic) {
    return { ok: false, message: 'Enter both top and bottom blood pressure numbers, or leave both blank.' };
  }

  let systolicBp: number | undefined;
  let diastolicBp: number | undefined;
  let weightKg: number | undefined;

  if (hasSystolic && hasDiastolic) {
    if (!DIGITS.test(systolicRaw) || !DIGITS.test(diastolicRaw)) {
      return { ok: false, message: 'Blood pressure must be numbers only.' };
    }
    systolicBp = Number(systolicRaw);
    diastolicBp = Number(diastolicRaw);
    if (systolicBp < 70 || systolicBp > 250) {
      return { ok: false, message: 'Top blood pressure number should be between 70 and 250.' };
    }
    if (diastolicBp < 40 || diastolicBp > 150) {
      return { ok: false, message: 'Bottom blood pressure number should be between 40 and 150.' };
    }
    if (diastolicBp >= systolicBp) {
      return { ok: false, message: 'Top blood pressure number should be higher than the bottom number.' };
    }
  }

  if (weightRaw.length > 0) {
    if (!WEIGHT.test(weightRaw)) {
      return { ok: false, message: 'Enter weight in kg, for example 68 or 68.5.' };
    }
    weightKg = Number(weightRaw);
    if (weightKg < 30 || weightKg > 200) {
      return { ok: false, message: 'Weight should be between 30 and 200 kg.' };
    }
  }

  return { ok: true, systolicBp, diastolicBp, weightKg };
}
