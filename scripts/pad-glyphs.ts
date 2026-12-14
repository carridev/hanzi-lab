/**
 * Alinea a 4 bytes los glifos de una fuente TrueType. Al reducir la fuente para
 * un PDF, fontkit guarda las posiciones divididas entre dos: con un glifo de
 * longitud impar, todos los siguientes saldrían rotos o vacíos.
 */
export function padGlyphs(font: Uint8Array): Uint8Array {
  const src = Buffer.from(font);
  const count = src.readUInt16BE(4);
  const tables = Array.from({ length: count }, (_, i) => {
    const at = 12 + i * 16;
    const offset = src.readUInt32BE(at + 8);
    return { tag: src.toString('latin1', at, at + 4), data: Buffer.from(src.subarray(offset, offset + src.readUInt32BE(at + 12))) };
  });
  const table = (tag: string) => {
    const found = tables.find((t) => t.tag === tag);
    if (!found) throw new Error(`La fuente no tiene la tabla ${tag}`);
    return found;
  };
  const [head, loca, glyf] = [table('head'), table('loca'), table('glyf')];
  const long = head.data.readInt16BE(50) === 1;
  const offsets = Array.from({ length: loca.data.length / (long ? 4 : 2) }, (_, i) =>
    long ? loca.data.readUInt32BE(i * 4) : loca.data.readUInt16BE(i * 2) * 2,
  );

  const padded = (data: Buffer) => Buffer.concat([data, Buffer.alloc((4 - (data.length % 4)) % 4)]);
  const glyphs = offsets.slice(1).map((end, i) => padded(glyf.data.subarray(offsets[i], end)));
  glyf.data = Buffer.concat(glyphs);
  loca.data = Buffer.alloc(offsets.length * 4);
  let position = 0;
  glyphs.forEach((g, i) => loca.data.writeUInt32BE((position += g.length), (i + 1) * 4));
  head.data.writeInt16BE(1, 50); // posiciones de 32 bits
  head.data.writeUInt32BE(0, 8);

  const checksum = (data: Buffer) => {
    const bytes = padded(data);
    let sum = 0;
    for (let i = 0; i < bytes.length; i += 4) sum = (sum + bytes.readUInt32BE(i)) >>> 0;
    return sum;
  };
  const header = Buffer.from(src.subarray(0, 12 + count * 16));
  let offset = header.length;
  const bodies: Buffer[] = [];
  let headOffset = 0;
  tables.forEach(({ tag, data }, i) => {
    const at = 12 + i * 16;
    header.writeUInt32BE(checksum(data), at + 4);
    header.writeUInt32BE(offset, at + 8);
    header.writeUInt32BE(data.length, at + 12);
    if (tag === 'head') headOffset = offset;
    const body = padded(data);
    bodies.push(body);
    offset += body.length;
  });
  const out = Buffer.concat([header, ...bodies]);
  out.writeUInt32BE((0xb1b0afba - checksum(out)) >>> 0, headOffset + 8);
  return out;
}
