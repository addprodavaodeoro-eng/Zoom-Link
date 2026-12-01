export const TOPIC_MIN_LENGTH = 3;
export const TOPIC_MAX_LENGTH = 140;

export const ZOOM_URL_MIN_LENGTH = 20;
export const ZOOM_URL_MAX_LENGTH = 500;
export const ZOOM_URL_PATTERN =
  /^https:\/\/([a-zA-Z0-9-]+\.)?zoom\.us\/(j|wc\/join|my)\/[a-zA-Z0-9?=&_\-./]+$/;

export const MEETING_ID_MIN_LENGTH = 5;
export const MEETING_ID_MAX_LENGTH = 32;
export const MEETING_ID_PATTERN = /^[0-9 -]{5,32}$/;

export const PASSCODE_MIN_LENGTH = 1;
export const PASSCODE_MAX_LENGTH = 32;
export const PASSCODE_PATTERN = /^[a-zA-Z0-9@#*_\\-]{1,32}$/;

export interface MeetingInput {
  topic: string;
  zoomUrl: string;
  meetingId: string;
  passcode: string;
}

export interface ValidationErrors {
  topic?: string;
  zoomUrl?: string;
  meetingId?: string;
  passcode?: string;
}

export interface ValidationResult {
  valid: boolean;
  sanitized: MeetingInput;
  errors: ValidationErrors;
}

export function sanitizeText(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001F\u007F]/g, '').trim();
}

export function isValidZoomUrl(url: string, extraAllowedHosts: string[] = []): boolean {
  const cleaned = sanitizeText(url);
  if (cleaned.length < ZOOM_URL_MIN_LENGTH || cleaned.length > ZOOM_URL_MAX_LENGTH) {
    return false;
  }

  let parsed: URL;
  try {
    parsed = new URL(cleaned);
  } catch {
    return false;
  }

  if (parsed.protocol !== 'https:') {
    return false;
  }

  if (parsed.username || parsed.password) {
    return false;
  }

  const hostname = parsed.hostname.toLowerCase();
  if (extraAllowedHosts.length > 0 && extraAllowedHosts.includes(hostname)) {
    return parsed.pathname.length > 1;
  }

  return ZOOM_URL_PATTERN.test(cleaned);
}

export function validateMeetingInput(
  input: Partial<Record<keyof MeetingInput, unknown>>,
  extraAllowedHosts: string[] = []
): ValidationResult {
  const sanitized: MeetingInput = {
    topic: sanitizeText(input.topic),
    zoomUrl: sanitizeText(input.zoomUrl),
    meetingId: sanitizeText(input.meetingId).replace(/\s+/g, ' '),
    passcode: sanitizeText(input.passcode),
  };

  const errors: ValidationErrors = {};

  if (sanitized.topic.length < TOPIC_MIN_LENGTH) {
    errors.topic = `Meeting topic must be at least ${TOPIC_MIN_LENGTH} characters.`;
  } else if (sanitized.topic.length > TOPIC_MAX_LENGTH) {
    errors.topic = `Meeting topic must not exceed ${TOPIC_MAX_LENGTH} characters.`;
  }

  if (!isValidZoomUrl(sanitized.zoomUrl, extraAllowedHosts)) {
    errors.zoomUrl =
      'Enter a valid HTTPS Zoom meeting link (e.g. https://us02web.zoom.us/j/8215842111).';
  }

  if (
    sanitized.meetingId.length < MEETING_ID_MIN_LENGTH ||
    sanitized.meetingId.length > MEETING_ID_MAX_LENGTH ||
    !MEETING_ID_PATTERN.test(sanitized.meetingId)
  ) {
    errors.meetingId =
      'Meeting ID must be 5–32 characters using only digits, spaces, or hyphens.';
  }

  if (
    sanitized.passcode.length < PASSCODE_MIN_LENGTH ||
    sanitized.passcode.length > PASSCODE_MAX_LENGTH ||
    !PASSCODE_PATTERN.test(sanitized.passcode)
  ) {
    errors.passcode =
      'Passcode must be 1–32 characters using letters, numbers, or @ # * _ -.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    sanitized,
    errors,
  };
}

export interface PasswordValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateStrongPassword(
  password: string,
  disallowedWeakValues: string[] = ['admin', 'password', '123456', 'prayer']
): PasswordValidationResult {
  const errors: string[] = [];
  if (typeof password !== 'string') {
    return { valid: false, errors: ['Password must be a string.'] };
  }

  if (password.length < 12) {
    errors.push('Must be at least 12 characters long.');
  }
  if (!/[A-Z]/.test(password)) {
    errors.push('Must include at least one uppercase letter.');
  }
  if (!/[a-z]/.test(password)) {
    errors.push('Must include at least one lowercase letter.');
  }
  if (!/[0-9]/.test(password)) {
    errors.push('Must include at least one number.');
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    errors.push('Must include at least one special character.');
  }
  if (disallowedWeakValues.some((w) => password.toLowerCase() === w.toLowerCase())) {
    errors.push('Cannot reuse the initial bootstrap or a common password.');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export function formatUpdatedTimestamp(date?: Date | null): string {
  if (!date || Number.isNaN(date.getTime())) {
    return 'Not yet recorded';
  }
  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}
