import {
  GetAttachmentTotal,
  TOTAL_READING_VERSION,
} from './GetAttachmentTotal';

const PDF = Buffer.from('%PDF-1.4 content');
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
const TOTAL_ROWS = [
  [
    { text: 'Total', left: 0, right: 5 },
    { text: '525.38', left: 9, right: 15 },
  ],
];
const TOTAL = { amount: 525.38, label: 'Total' };
const UNKNOWN = { amount: null, label: null };

/** Creates the service around one stored document and the bytes of its file. */
function setup(file: Buffer, attributes = {}) {
  const patch = jest.fn().mockResolvedValue(1);
  const document = { id: 4, size: 100, totalReading: null, ...attributes };
  const model = () => ({
    query: () => ({
      findOne: () => ({ throwIfNotFound: async () => document }),
      findById: () => ({ patch }),
    }),
  });
  const storage = {
    getAttachment: jest.fn().mockResolvedValue({
      Body: { transformToByteArray: async () => file },
    }),
  };
  const reader = {
    readPdf: jest.fn().mockResolvedValue([]),
    scanPdf: jest.fn().mockResolvedValue([]),
    scanImage: jest.fn().mockResolvedValue([]),
  };
  const service = new GetAttachmentTotal(
    storage as never,
    reader as never,
    model as never,
  );
  return { service, storage, reader, patch };
}

describe('GetAttachmentTotal', () => {
  it('reads the text of a PDF without scanning it, and stores the total', async () => {
    const { service, reader, patch } = setup(PDF);
    reader.readPdf.mockResolvedValue(TOTAL_ROWS);

    await expect(service.getTotal('key')).resolves.toEqual(TOTAL);
    expect(reader.scanPdf).not.toHaveBeenCalled();
    expect(patch).toHaveBeenCalledWith({
      totalReading: { version: TOTAL_READING_VERSION, ...TOTAL },
    });
  });

  it('scans a PDF whose text has no total', async () => {
    const { service, reader } = setup(PDF);
    reader.scanPdf.mockResolvedValue(TOTAL_ROWS);
    await expect(service.getTotal('key')).resolves.toEqual(TOTAL);
  });

  it('scans an image by its bytes, whatever type was declared', async () => {
    const { service, reader } = setup(PNG, { mimeType: 'application/pdf' });
    reader.scanImage.mockResolvedValue(TOTAL_ROWS);
    await expect(service.getTotal('key')).resolves.toEqual(TOTAL);
  });

  it('returns a stored total without reading the file', async () => {
    const totalReading = { version: TOTAL_READING_VERSION, ...TOTAL };
    const { service, storage } = setup(PDF, { totalReading });
    await expect(service.getTotal('key')).resolves.toEqual(TOTAL);
    expect(storage.getAttachment).not.toHaveBeenCalled();
  });

  it('reads the file again when an older reader stored the total', async () => {
    const totalReading = { version: 0, amount: 1, label: 'Total' };
    const { service, reader } = setup(PDF, { totalReading });
    reader.readPdf.mockResolvedValue(TOTAL_ROWS);
    await expect(service.getTotal('key')).resolves.toEqual(TOTAL);
  });

  it('reports an unknown total for other file types', async () => {
    const { service } = setup(Buffer.from('a,b,Total 525.38'));
    await expect(service.getTotal('key')).resolves.toEqual(UNKNOWN);
  });

  it('does not download a file that is too large to read', async () => {
    const { service, storage } = setup(PDF, { size: 26 * 1024 * 1024 });
    await expect(service.getTotal('key')).resolves.toEqual(UNKNOWN);
    expect(storage.getAttachment).not.toHaveBeenCalled();
  });

  it('reports a file it could not read without storing the failure', async () => {
    const { service, reader, patch } = setup(PDF);
    reader.readPdf.mockRejectedValue(new Error('Password required'));
    await expect(service.getTotal('key')).resolves.toEqual(UNKNOWN);
    expect(patch).not.toHaveBeenCalled();
  });

  it('fails when the file cannot be downloaded', async () => {
    const { service, storage } = setup(PDF);
    storage.getAttachment.mockRejectedValue(new Error('Unavailable'));
    await expect(service.getTotal('key')).rejects.toThrow('Unavailable');
  });
});
