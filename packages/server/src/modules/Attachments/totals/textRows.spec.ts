import { buildTextRows } from './textRows';

/** Places a word on the page with the height of common print. */
const word = (text: string, x: number, y: number) => ({
  text,
  x,
  y,
  width: text.length * 5,
  height: 10,
});

it('orders text by its position instead of the order it was drawn in', () => {
  const rows = buildTextRows([
    word('525.38', 300, 101),
    word('Subtotal', 0, 80),
    word('Total', 40, 100),
    word('Invoice', 0, 100),
    word('485.00', 300, 80),
  ]);
  expect(rows.map((row) => row.map(({ text }) => text))).toEqual([
    ['Subtotal', '485.00'],
    ['Invoice Total', '525.38'],
  ]);
});

it('joins the parts of a word that the document draws separately', () => {
  const [row] = buildTextRows([word('525', 0, 0), word('.38', 15, 0)]);
  expect(row).toEqual([{ text: '525.38', left: 0, right: 30 }]);
});

it('skips blank text', () => {
  expect(buildTextRows([word('  ', 0, 0)])).toEqual([]);
});
