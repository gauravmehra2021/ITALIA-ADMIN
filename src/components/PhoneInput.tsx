import { useState } from 'react';

/** Country codes offered first; Italy is the default. */
export const COUNTRY_CODES: { code: string; label: string }[] = [
  { code: '+39', label: 'Italy' },
  { code: '+91', label: 'India' },
  { code: '+92', label: 'Pakistan' },
  { code: '+880', label: 'Bangladesh' },
  { code: '+977', label: 'Nepal' },
  { code: '+94', label: 'Sri Lanka' },
  { code: '+44', label: 'United Kingdom' },
  { code: '+49', label: 'Germany' },
  { code: '+33', label: 'France' },
  { code: '+34', label: 'Spain' },
  { code: '+351', label: 'Portugal' },
  { code: '+30', label: 'Greece' },
  { code: '+41', label: 'Switzerland' },
  { code: '+43', label: 'Austria' },
  { code: '+32', label: 'Belgium' },
  { code: '+31', label: 'Netherlands' },
  { code: '+971', label: 'UAE' },
  { code: '+966', label: 'Saudi Arabia' },
  { code: '+974', label: 'Qatar' },
  { code: '+965', label: 'Kuwait' },
  { code: '+968', label: 'Oman' },
  { code: '+1', label: 'USA / Canada' },
  { code: '+61', label: 'Australia' },
];

export const DEFAULT_COUNTRY_CODE = '+39';

/** True when the number starts with a country code (+…), so a WhatsApp link opens the right chat. */
export const hasCountryCode = (phone?: string | null) => !!phone && phone.trim().startsWith('+');

/** wa.me link for a number with a country code, otherwise null. */
export function whatsAppLink(phone?: string | null): string | null {
  if (!hasCountryCode(phone)) return null;
  const digits = phone!.replace(/[^\d]/g, '');
  return digits.length >= 7 ? `https://wa.me/${digits}` : null;
}

/** Splits "+39 333…" (or "+39333…") into code and number. Numbers without "+" keep no code. */
export function splitPhone(value?: string | null, fallbackCode = DEFAULT_COUNTRY_CODE): { code: string; number: string } {
  // Website enquiries saved "[Country] number": show only the number.
  const text = (value ?? '').trim().replace(/^\[[^\]]*\]\s*/, '');
  if (!text) return { code: fallbackCode, number: '' };
  if (!text.startsWith('+')) return { code: '', number: text };
  const spaced = /^(\+\d{1,4})\s+(.*)$/.exec(text);
  if (spaced) return { code: spaced[1], number: spaced[2] };
  const known = [...COUNTRY_CODES].sort((a, b) => b.code.length - a.code.length).find((c) => text.startsWith(c.code));
  return known ? { code: known.code, number: text.slice(known.code.length) } : { code: '', number: text };
}

/**
 * Country code first, then the number. The value is "+39 3331234567". An older number saved without
 * a code is shown as it is and sent back unchanged until someone picks a code or edits it.
 */
export function PhoneInput({ id, value, onChange, required = false }: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
}) {
  const initial = splitPhone(value);
  const [code, setCode] = useState(initial.code);
  const [number, setNumber] = useState(initial.number);
  const knownCode = !code || COUNTRY_CODES.some((c) => c.code === code);

  function emit(nextCode: string, nextNumber: string) {
    const n = nextNumber.trim().replace(/^\[[^\]]*\]\s*/, '');
    onChange(!n ? '' : nextCode ? `${nextCode} ${n}` : n);
  }

  return (
    <div className="phone-input" style={{ display: 'flex', gap: 8 }}>
      <select
        aria-label="Country code"
        className="select"
        style={{ width: 150, flex: 'none' }}
        value={code}
        onChange={(e) => { setCode(e.target.value); emit(e.target.value, number); }}
      >
        {!code && <option value="">Code?</option>}
        {!knownCode && <option value={code}>{code}</option>}
        {COUNTRY_CODES.map((c) => <option key={c.code + c.label} value={c.code}>{c.code} {c.label}</option>)}
      </select>
      <input
        id={id}
        type="tel"
        inputMode="tel"
        style={{ flex: 1, minWidth: 0 }}
        value={number}
        required={required}
        placeholder="333 123 4567"
        onChange={(e) => { setNumber(e.target.value); emit(code, e.target.value); }}
      />
    </div>
  );
}
