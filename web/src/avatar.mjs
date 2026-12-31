import { crc32, deflateSync } from "node:zlib";

const size = 192;
const stride = size * 4;

function chunk(name, data) {
  const content = Buffer.concat([Buffer.from(name), data]);
  const result = Buffer.alloc(8 + content.length);
  result.writeUInt32BE(data.length);
  content.copy(result, 4);
  result.writeUInt32BE(crc32(content), content.length + 4);
  return result;
}

// Construct a fixed-size PNG from RGBA pixels. No metadata or supplied file headers.
export function profileImage(pixels) {
  if (typeof pixels !== "string" || pixels.length !== size * stride * 4 / 3) return null;
  const bytes = Buffer.from(pixels, "base64");
  if (bytes.length !== stride * size || bytes.toString("base64") !== pixels) return null;
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size);
  header.writeUInt32BE(size, 4);
  header[8] = 8;
  header[9] = 6;
  const rows = Buffer.alloc(size * (1 + stride));
  for (let y = 0; y < size; y++)
    bytes.copy(rows, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  const png = Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(rows, { level: 3 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
  return "data:image/png;base64," + png.toString("base64");
}

