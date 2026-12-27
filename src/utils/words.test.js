import test from 'node:test';
import assert from 'node:assert/strict';
import { rupeesInWords } from './words.js';

test('amounts are spelled out in lakh and crore', () => {
  assert.equal(rupeesInWords(0), 'Zero rupees');
  assert.equal(rupeesInWords(1), 'One rupee');
  assert.equal(rupeesInWords(147550), 'One lakh forty-seven thousand five hundred fifty rupees');
  assert.equal(rupeesInWords(100.5), 'One hundred rupees and fifty paise');
  assert.equal(rupeesInWords(-6000), 'Minus six thousand rupees');
  assert.equal(rupeesInWords(12030019), 'One crore twenty lakh thirty thousand nineteen rupees');
});
