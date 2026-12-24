import { joinPdfTextItems } from './pdf';

const item = (str: string, x: number, y: number, width: number) => ({
  str,
  x,
  y,
  width,
  fontSize: 10,
});

describe('joinPdfTextItems', () => {
  it('joins the rows from top to bottom and keeps the columns apart', () => {
    const items = [
      item('50.00', 200, 100, 25),
      item('TOTAL', 0, 80, 30),
      item('Crown', 0, 101, 25),
      item('A2', 28, 100, 10),
      item(' ', 40, 100, 5),
      item('55.00', 200, 80, 25),
    ];
    expect(joinPdfTextItems(items)).toBe('Crown A2    50.00\nTOTAL    55.00');
  });

  it('does not split the words drawn in pieces', () => {
    expect(
      joinPdfTextItems([item('Inv', 0, 0, 15), item('oice', 15, 0, 20)]),
    ).toBe('Invoice');
  });
});
