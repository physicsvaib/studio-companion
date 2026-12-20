import * as fs from 'fs';

const WAV_HEADER_SIZE = 44;
const SAMPLE_RATE = 16000;
const CHANNELS = 1;
const BITS_PER_SAMPLE = 16;
const MIN_PCM_BYTES = 16000 * 2;

export function buildWavHeader(dataSize: number): Buffer {
  const header = Buffer.alloc(WAV_HEADER_SIZE);
  const byteRate = SAMPLE_RATE * CHANNELS * (BITS_PER_SAMPLE / 8);
  const blockAlign = CHANNELS * (BITS_PER_SAMPLE / 8);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(CHANNELS, 22);
  header.writeUInt32LE(SAMPLE_RATE, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(BITS_PER_SAMPLE, 34);
  header.write('data', 36);
  header.writeUInt32LE(dataSize, 40);
  return header;
}

export async function snapshotWavWithHeader(srcWav: string, dstWav: string): Promise<boolean> {
  if (!fs.existsSync(srcWav)) return false;
  const stat = await fs.promises.stat(srcWav);
  const rawDataSize = stat.size - WAV_HEADER_SIZE;
  if (rawDataSize < MIN_PCM_BYTES) return false;
  const alignedSize = rawDataSize - (rawDataSize % 2);
  if (alignedSize < MIN_PCM_BYTES) return false;
  const fh = await fs.promises.open(srcWav, 'r');
  try {
    const pcm = Buffer.allocUnsafe(alignedSize);
    const { bytesRead } = await fh.read(pcm, 0, alignedSize, WAV_HEADER_SIZE);
    const evenRead = bytesRead - (bytesRead % 2);
    if (evenRead < MIN_PCM_BYTES) return false;
    const header = buildWavHeader(evenRead);
    await fs.promises.writeFile(dstWav, Buffer.concat([header, pcm.subarray(0, evenRead)]));
    return true;
  } finally {
    await fh.close();
  }
}
