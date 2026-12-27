const ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
  'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const UNITS = [[10000000, 'crore'], [100000, 'lakh'], [1000, 'thousand'], [100, 'hundred']];

function words(n) {
  for (const [size, name] of UNITS) {
    if (n >= size) return `${words(Math.floor(n / size))} ${name} ${words(n % size)}`.trim();
  }
  if (n < 20) return ONES[n];
  return n % 10 ? `${TENS[Math.floor(n / 10)]}-${ONES[n % 10]}` : TENS[n / 10];
}

/** Whole rupees in words, as printed on a note: 147550 is "One lakh forty-seven thousand five hundred fifty rupees". */
export function rupeesInWords(amount) {
  const n = Math.round(Math.abs(Number(amount) || 0));
  const text = `${amount < 0 && n ? 'minus ' : ''}${words(n) || 'zero'} ${n === 1 ? 'rupee' : 'rupees'}`;
  return text[0].toUpperCase() + text.slice(1);
}
