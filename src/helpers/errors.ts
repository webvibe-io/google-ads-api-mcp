export interface MappedError {
  success: false;
  error: {
    code: string;
    message: string;
    location?: string;
    trigger?: string;
    request_id?: string;
  };
}

interface FieldPathElement {
  field_name?: string;
  index?: number;
}

interface GoogleAdsErrorShape {
  errors?: Array<{
    error_code?: Record<string, string>;
    message?: string;
    location?: { field_path_elements?: FieldPathElement[] };
    trigger?: { string_value?: string; int64_value?: string };
  }>;
  request_id?: string;
}

function extractCode(errorCode: Record<string, string> | undefined): string {
  if (!errorCode) return 'UNKNOWN';
  const firstValue = Object.values(errorCode)[0];
  return firstValue || 'UNKNOWN';
}

function extractLocation(elements: FieldPathElement[] | undefined): string | undefined {
  if (!elements || elements.length === 0) return undefined;
  return elements
    .map((el) => (el.field_name !== undefined ? el.field_name : String(el.index ?? '')))
    .join('.');
}

function extractTrigger(
  trigger: { string_value?: string; int64_value?: string } | undefined,
): string | undefined {
  if (!trigger) return undefined;
  return trigger.string_value ?? trigger.int64_value;
}

export function mapGoogleAdsError(err: unknown): MappedError {
  if (typeof err === 'object' && err !== null && 'errors' in err) {
    const adsErr = err as GoogleAdsErrorShape;
    const first = adsErr.errors?.[0];
    if (first) {
      return {
        success: false,
        error: {
          code: extractCode(first.error_code),
          message: first.message ?? 'Google Ads API error',
          location: extractLocation(first.location?.field_path_elements),
          trigger: extractTrigger(first.trigger),
          request_id: adsErr.request_id,
        },
      };
    }
  }
  if (err instanceof Error) {
    return {
      success: false,
      error: { code: 'UNKNOWN', message: err.message },
    };
  }
  return {
    success: false,
    error: { code: 'UNKNOWN', message: `Unknown error: ${String(err)}` },
  };
}
