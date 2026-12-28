/**
 * utils/zip.js — S21: ZIP mínimo sin dependencias. Los PDF y las fotos ya van comprimidos, así
 * que se guardan tal cual (método 0); el texto va con deflate. Nombres en UTF-8.
 * S24: se puede hacer por partes, para mandarlo según se hace sin tenerlo entero en memoria.
 */
'use strict';

const zlib = require('zlib');

const TABLE = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
function crc32(b) { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = TABLE[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

/** `add` devuelve los trozos de un archivo y `end`, la lista que cierra el ZIP. En ella van primero los `first`, se escriban cuando se escriban. */
function zipWriter(date = new Date()) {
  const time = (date.getUTCHours() << 11) | (date.getUTCMinutes() << 5), day = ((date.getUTCFullYear() - 1980) << 9) | ((date.getUTCMonth() + 1) << 5) | date.getUTCDate();
  const central = []; let offset = 0;
  function add(f) {
    const text = typeof f.data === 'string', raw = text ? Buffer.from(f.data, 'utf8') : f.data;
    const body = text ? zlib.deflateRawSync(raw) : raw, name = Buffer.from(f.name, 'utf8');
    const h = Buffer.alloc(26);
    h.writeUInt16LE(20, 0); h.writeUInt16LE(0x0800, 2); h.writeUInt16LE(text ? 8 : 0, 4); h.writeUInt16LE(time, 6); h.writeUInt16LE(day, 8);
    h.writeUInt32LE(crc32(raw), 10); h.writeUInt32LE(body.length, 14); h.writeUInt32LE(raw.length, 18); h.writeUInt16LE(name.length, 22);
    const tail = Buffer.alloc(14); tail.writeUInt32LE(offset, 10);
    central.push({ first: !!f.first, entry: Buffer.concat([Buffer.from('504b01021400', 'hex'), h, tail, name]) });
    offset += 30 + name.length + body.length;
    return [Buffer.concat([Buffer.from('504b0304', 'hex'), h, name]), body];
  }
  function end() {
    const n = central.length, dir = Buffer.concat([...central.filter(c => c.first), ...central.filter(c => !c.first)].map(c => c.entry)), last = Buffer.alloc(22);
    last.writeUInt32LE(0x06054b50, 0); last.writeUInt16LE(n, 8); last.writeUInt16LE(n, 10); last.writeUInt32LE(dir.length, 12); last.writeUInt32LE(offset, 16);
    return Buffer.concat([dir, last]);
  }
  return { add, end };
}

/** files: [{ name, data: Buffer|string }] → Buffer */
function zip(files, date) { const z = zipWriter(date); return Buffer.concat([...files.flatMap(z.add), z.end()]); }

module.exports = { zip, zipWriter, crc32 };
