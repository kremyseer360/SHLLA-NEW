import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatTrackDisplayName,
  inferAudioMime,
  isSafeTrackUrl,
  mergeTrackLists,
  normalizeManifestTracks,
} from './musicManifest.ts';

test('formatTrackDisplayName cleans underscores and extensions for Arabic & English names', () => {
  assert.equal(formatTrackDisplayName('سهرة_الشلة_2026.m4a'), 'سهرة الشلة 2026');
  assert.equal(formatTrackDisplayName('fairuz_mix.mp3'), 'fairuz mix');
  assert.equal(formatTrackDisplayName('.mp3', 3), 'مقطع 3');
});

test('inferAudioMime maps common audio extensions cleanly', () => {
  assert.equal(inferAudioMime('track.m4a'), 'audio/mp4');
  assert.equal(inferAudioMime('track.mp3'), 'audio/mpeg');
  assert.equal(inferAudioMime('track.opus'), 'audio/ogg');
  assert.equal(inferAudioMime('track.wav'), 'audio/wav');
});

test('isSafeTrackUrl allows /music/, subpath /<repo>/music/, and http(s) and blocks unsafe schemes', () => {
  assert.equal(isSafeTrackUrl('/music/song.m4a'), true);
  assert.equal(isSafeTrackUrl('/shilla-plus/music/song.m4a'), true);
  assert.equal(isSafeTrackUrl('https://cdn.example.com/song.m4a'), true);
  assert.equal(isSafeTrackUrl('//evil.com/music/song.m4a'), false);
  assert.equal(isSafeTrackUrl('/../music/song.m4a'), false);
  assert.equal(isSafeTrackUrl('javascript:alert(1)'), false);
  assert.equal(isSafeTrackUrl('data:audio/mpeg;base64,abc'), false);
});

test('normalizeManifestTracks parses bundled and remote entries while dropping invalid ones', () => {
  const result = normalizeManifestTracks([
    { name: 'موسيقى الجلسة', url: '/music/%D8%AC%D9%84%D8%B3%D8%A9.m4a', size: 1200000, source: 'bundled' },
    { name: 'بث مباشر', url: 'https://example.com/oud.m4a' },
    { name: 'Bad', url: 'javascript:void(0)' },
    null,
  ]);
  assert.equal(result.length, 2);
  assert.equal(result[0].source, 'bundled');
  assert.equal(result[0].mimeType, 'audio/mp4');
  assert.equal(result[1].source, 'remote');
  assert.equal(result[1].size, 0);
});

test('mergeTrackLists puts bundled tracks first and deduplicates by id', () => {
  const bundled = normalizeManifestTracks([
    { id: 'b1', name: 'A', url: '/music/a.m4a', source: 'bundled' },
  ]);
  const local = [
    { id: 'b1', name: 'Duplicate', size: 10, mimeType: 'audio/mpeg', addedAt: 1, source: 'local' as const },
    { id: 'l1', name: 'Local', size: 20, mimeType: 'audio/mpeg', addedAt: 2, source: 'local' as const },
  ];
  const merged = mergeTrackLists(bundled, local);
  assert.deepEqual(
    merged.map((t) => t.id),
    ['b1', 'l1'],
  );
});
