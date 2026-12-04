// src/utils/formatters.js

const currencyFormatters = new Map();

const dateTimeFormatter = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

function getCurrencyFormatter(currency = 'NGN') {
  let formatter = currencyFormatters.get(currency);
  if (!formatter) {
    formatter = new Intl.NumberFormat('en-NG', {
      style: 'currency',
      currency: currency,
      minimumFractionDigits: 2,
    });
    currencyFormatters.set(currency, formatter);
  }
  return formatter;
}

/**
 * Formats a currency amount into standard localized display, e.g. ₦5,000.00 or $5,000.00
 */
export function formatCurrency(amount, currency = 'NGN') {
  if (amount === null || amount === undefined || isNaN(amount)) return '₦0.00';
  const num = Number(amount);
  return getCurrencyFormatter(currency).format(num);
}

const ngDateTimeFormatter = new Intl.DateTimeFormat('en-NG', {
  timeZone: 'Africa/Lagos',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: true,
});

const ngDateFormatter = new Intl.DateTimeFormat('en-NG', {
  timeZone: 'Africa/Lagos',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

/**
 * Formats an ISO date string into Nigerian Date & Time (Africa/Lagos, dd/mm/yyyy)
 */
export function formatDateTime(isoString) {
  if (!isoString) return '—';
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return isoString;
    return ngDateTimeFormatter.format(d);
  } catch {
    return isoString;
  }
}

/**
 * Formats an ISO date into Nigerian Date only (Africa/Lagos, dd/mm/yyyy)
 */
export function formatDate(isoString) {
  if (!isoString) return '—';
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return isoString;
    return ngDateFormatter.format(d);
  } catch {
    return isoString;
  }
}

/**
 * Normalizes plate number display (e.g. ABC 123 XY)
 */
export function formatPlateNumber(plate) {
  if (!plate) return '';
  return plate.trim().toUpperCase();
}
