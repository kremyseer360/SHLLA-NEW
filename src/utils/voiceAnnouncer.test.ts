import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildScoreAnnouncement,
  buildScoreSignature,
  formatSpokenNumber,
  getArabicDialectLabel,
  sanitizeVoiceSettings,
} from './voiceAnnouncer';

test('formatSpokenNumber handles positive, zero, and negative values in Arabic', () => {
  assert.equal(formatSpokenNumber(150), '150');
  assert.equal(formatSpokenNumber(0), '0');
  assert.equal(formatSpokenNumber(-75), 'سالب 75');
});

test('buildScoreAnnouncement orders players and formats negative scores clearly', () => {
  const text = buildScoreAnnouncement(
    'تركس عادي',
    ['أحمد', 'خالد', 'عمر', 'يوسف'],
    [50, 200, -75, 0],
  );
  assert.ok(text.includes('المتصدر خالد'));
  assert.ok(text.includes('200'));
  assert.ok(text.includes('سالب 75'));
});

test('buildScoreAnnouncement supports winner announcement and low-wins rule', () => {
  const win = buildScoreAnnouncement('البلوت', ['لنا', 'لهم'], [156, 120], { winnerName: 'لنا' });
  assert.ok(win.includes('مبروك الفوز لـ لنا'));
  assert.ok(win.includes('156'));

  const low = buildScoreAnnouncement('أونو', ['أحمد', 'خالد'], [40, 10], { winRule: 'low' });
  assert.ok(low.includes('المتصدر خالد'));
});

test('buildScoreAnnouncement handles all-zero ties gracefully', () => {
  const zero = buildScoreAnnouncement('تركس عادي', ['أحمد', 'خالد'], [0, 0]);
  assert.ok(zero.includes('متعادلة بصفر'));
});

test('buildScoreSignature detects score and winner changes accurately and ignores duplicate arrays', () => {
  const s1 = buildScoreSignature('تركس عادي', ['أحمد', 'خالد'], [50, 100]);
  const s2 = buildScoreSignature('تركس عادي', ['أحمد', 'خالد'], [50, 100]);
  const s3 = buildScoreSignature('تركس عادي', ['أحمد', 'خالد'], [50, 125]);
  const s4 = buildScoreSignature('تركس عادي', ['أحمد', 'خالد'], [50, 125], { winnerName: 'خالد' });
  assert.equal(s1, s2);
  assert.notEqual(s1, s3);
  assert.notEqual(s3, s4);
});

test('buildScoreAnnouncement uses live update phrasing when isUpdate is true', () => {
  const text = buildScoreAnnouncement('تركس عادي', ['أحمد', 'خالد'], [120, 40], { isUpdate: true });
  assert.ok(text.startsWith('النتيجة الآن في تركس عادي'));
});

test('buildScoreAnnouncement supports compact short style', () => {
  const shortText = buildScoreAnnouncement('تركس عادي', ['أحمد', 'خالد'], [-75, 200], { style: 'short' });
  assert.equal(shortText, 'خالد 200، أحمد سالب 75.');
});

test('getArabicDialectLabel maps Arabic locales cleanly', () => {
  assert.equal(getArabicDialectLabel('ar-SY'), 'العربية · سوريا');
  assert.equal(getArabicDialectLabel('ar_SA'), 'العربية · السعودية');
  assert.equal(getArabicDialectLabel('ar-EG'), 'العربية · مصر');
  assert.equal(getArabicDialectLabel('ar'), 'العربية');
});

test('sanitizeVoiceSettings clamps speed and validates style', () => {
  assert.deepEqual(sanitizeVoiceSettings({ voiceURI: ' ar-1 ', rate: 2.5, style: 'short' }), {
    voiceURI: 'ar-1',
    rate: 1.4,
    style: 'short',
  });
  assert.deepEqual(sanitizeVoiceSettings({ rate: 0.2 }), {
    voiceURI: '',
    rate: 0.7,
    style: 'full',
  });
});
