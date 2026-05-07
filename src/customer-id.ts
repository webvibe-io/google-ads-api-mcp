const DIGIT_COUNT = 10;

export function normalizeCustomerId(input: string): string {
  const stripped = input.replace(/[\s-]/g, '');
  if (!/^\d{10}$/.test(stripped)) {
    throw new Error(
      `customer_id must be 10 digits (with optional dashes), got: "${input}"`,
    );
  }
  return stripped;
}

export function formatCustomerId(input: string): string {
  const normalized = normalizeCustomerId(input);
  return `${normalized.slice(0, 3)}-${normalized.slice(3, 6)}-${normalized.slice(6, DIGIT_COUNT)}`;
}
