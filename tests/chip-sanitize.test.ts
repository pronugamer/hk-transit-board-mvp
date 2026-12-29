import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatBusStopChipLabel,
  sanitizeChipDirectionText,
} from '../src/components/TransitBoardExtras';

test('sanitizeChipDirectionText removes unclosed brackets and broken truncation notes', () => {
  assert.equal(sanitizeChipDirectionText('往[九巴遊香…'), '');
  assert.equal(sanitizeChipDirectionText('[九巴旅遊] 尖沙咀'), '尖沙咀');
  assert.equal(sanitizeChipDirectionText('中環（港澳碼頭'), '中環');
  assert.equal(sanitizeChipDirectionText('往天水圍(天耀邨)'), '天水圍(天耀邨)');
  assert.equal(sanitizeChipDirectionText('未知方向'), '');
});

test('formatBusStopChipLabel avoids duplicate broken bracket suffixes', () => {
  assert.equal(formatBusStopChipLabel('荃富街公園', false, ['往[九巴遊香…'], 0), '荃富街公園');
  assert.equal(formatBusStopChipLabel('悅來酒店', true, ['往[九巴遊香…'], 0), '悅來酒店 (A)');
  assert.equal(formatBusStopChipLabel('悅來酒店', true, ['往荃灣西'], 1), '悅來酒店 (往荃灣西)');
});
