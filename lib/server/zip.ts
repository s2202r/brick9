import 'server-only'
import { crc32 } from 'node:zlib'

/** A plain ZIP file, made piece by piece so that a large business never has to fit in memory. Photos and PDFs are small already, so nothing is squeezed. */
export async function* zip(files: AsyncIterable<{ name: string; body: Buffer }>, now = new Date()): AsyncGenerator<Uint8Array> {
  const time = (now.getUTCHours() << 11) | (now.getUTCMinutes() << 5) | (now.getUTCSeconds() >> 1)
  const date = ((now.getUTCFullYear() - 1980) << 9) | ((now.getUTCMonth() + 1) << 5) | now.getUTCDate()
  const index: Buffer[] = []
  let offset = 0
  for await (const { name, body } of files) {
    const label = Buffer.from(name)
    // Version 2.0, names in UTF-8, stored, time, date, checksum, size twice, length of the name, nothing extra.
    const facts = Buffer.alloc(26)
    facts.writeUInt16LE(20, 0); facts.writeUInt16LE(0x0800, 2); facts.writeUInt16LE(0, 4); facts.writeUInt16LE(time, 6); facts.writeUInt16LE(date, 8)
    facts.writeUInt32LE(crc32(body), 10); facts.writeUInt32LE(body.length, 14); facts.writeUInt32LE(body.length, 18); facts.writeUInt16LE(label.length, 22)
    const head = Buffer.concat([Buffer.from('PK\x03\x04', 'latin1'), facts, label])
    const place = Buffer.alloc(14)
    place.writeUInt32LE(offset, 10)
    index.push(Buffer.concat([Buffer.from('PK\x01\x02\x14\x00', 'latin1'), facts, place, label]))
    yield head
    yield body
    offset += head.length + body.length
  }
  const all = Buffer.concat(index)
  const end = Buffer.alloc(22)
  end.write('PK\x05\x06', 0, 'latin1'); end.writeUInt16LE(index.length, 8); end.writeUInt16LE(index.length, 10); end.writeUInt32LE(all.length, 12); end.writeUInt32LE(offset, 16)
  yield all
  yield end
}
