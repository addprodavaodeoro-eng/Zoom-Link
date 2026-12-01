import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { validateMeetingInput } from './src/utils/validation';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const rulesText = fs.readFileSync(rulesPath, 'utf8');

test('firestore.rules enforces global deny-all and admin-only writes', () => {
  assert.match(rulesText, /rules_version\s*=\s*'2'/);
  assert.match(rulesText, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
  assert.match(rulesText, /match \/meeting_settings\/\{settingId\}/);
  assert.match(rulesText, /allow get:\s*if isValidId\(settingId\)\s*&&\s*settingId == 'main'/);
  assert.match(rulesText, /allow list:\s*if false/);
  assert.match(rulesText, /allow create:\s*if isAdmin\(\)/);
  assert.match(rulesText, /allow update:\s*if isAdmin\(\)/);
  assert.match(rulesText, /allow delete:\s*if false/);
  assert.match(rulesText, /email_verified == true/);
  assert.match(rulesText, /incoming\(\)\.updatedAt == request\.time/);
});

test('Dirty Dozen invalid payloads fail blueprint validation constraints', () => {
  const dirtyPayloads = [
    { topic: 'Prayer', zoomUrl: 'javascript:alert(1)', meetingId: '821 584 2111', passcode: '13' },
    { topic: 'Prayer', zoomUrl: 'https://zoom.us.evil.com/j/8215842111', meetingId: '821 584 2111', passcode: '13' },
    { topic: 'Prayer', zoomUrl: 'http://us02web.zoom.us/j/8215842111', meetingId: '821 584 2111', passcode: '13' },
    { topic: 'A'.repeat(141), zoomUrl: 'https://us02web.zoom.us/j/8215842111', meetingId: '821 584 2111', passcode: '13' },
    { topic: 'Prayer', zoomUrl: 'https://us02web.zoom.us/j/8215842111', meetingId: 'DROP TABLE', passcode: '13' },
    { topic: 'Prayer', zoomUrl: 'https://us02web.zoom.us/j/8215842111', meetingId: '821 584 2111', passcode: '' },
  ];

  for (const payload of dirtyPayloads) {
    const res = validateMeetingInput(payload);
    assert.equal(res.valid, false, `Expected payload to be rejected: ${JSON.stringify(payload)}`);
  }
});
