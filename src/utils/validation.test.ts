import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidZoomUrl,
  sanitizeText,
  validateMeetingInput,
  validateStrongPassword,
} from './validation';

test('accepts valid initial meeting settings', () => {
  const result = validateMeetingInput({
    topic: 'Prayer Meeting Live 3:30AM',
    zoomUrl: 'https://us02web.zoom.us/j/8215842111',
    meetingId: '821 584 2111',
    passcode: '13',
  });

  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, {});
  assert.equal(result.sanitized.topic, 'Prayer Meeting Live 3:30AM');
});

test('sanitizes control characters and extra whitespace', () => {
  assert.equal(sanitizeText('  Dawn Prayer\u0000\u0007  '), 'Dawn Prayer');
  const result = validateMeetingInput({
    topic: '  Morning   Prayer  ',
    zoomUrl: '  https://zoom.us/j/9988776655?pwd=abc  ',
    meetingId: ' 998   877   6655 ',
    passcode: '  7788  ',
  });
  assert.equal(result.valid, true);
  assert.equal(result.sanitized.meetingId, '998 877 6655');
});

test('rejects insecure or non-Zoom URLs', () => {
  assert.equal(isValidZoomUrl('http://us02web.zoom.us/j/8215842111'), false);
  assert.equal(isValidZoomUrl('javascript:alert(1)'), false);
  assert.equal(isValidZoomUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isValidZoomUrl('https://evil.com/j/8215842111'), false);
  assert.equal(isValidZoomUrl('https://zoom.us.evil.com/j/8215842111'), false);
  assert.equal(isValidZoomUrl('https://user:pass@us02web.zoom.us/j/8215842111'), false);
  assert.equal(isValidZoomUrl('https://us02web.zoom.us/j/8215842111'), true);
});

test('rejects malformed topic, meeting ID, and passcode', () => {
  const result = validateMeetingInput({
    topic: 'Hi',
    zoomUrl: 'https://notzoom.example.org/room',
    meetingId: 'abc-123',
    passcode: 'bad passcode with spaces!',
  });

  assert.equal(result.valid, false);
  assert.ok(result.errors.topic);
  assert.ok(result.errors.zoomUrl);
  assert.ok(result.errors.meetingId);
  assert.ok(result.errors.passcode);
});

test('enforces strong password rules and rejects bootstrap password', () => {
  assert.equal(validateStrongPassword('admin').valid, false);
  assert.equal(validateStrongPassword('weakpassword').valid, false);
  assert.equal(validateStrongPassword('AlmostStrong1').valid, false);
  assert.equal(validateStrongPassword('Sanctuary@2026!').valid, true);
});
