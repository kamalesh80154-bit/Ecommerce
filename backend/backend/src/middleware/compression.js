import zlib from "node:zlib";

const COMPRESSIBLE_RE =
  /^(text\/|application\/(?:json|javascript|xml|x-javascript|xhtml\+xml)|image\/svg\+xml)/i;
const MIN_BYTES = 512;

function negotiateEncoding(acceptEncoding = "") {
  const header = String(acceptEncoding).toLowerCase();
  if (header.includes("br")) return "br";
  if (header.includes("gzip")) return "gzip";
  return null;
}

export function compressionMiddleware() {
  return function compress(req, res, next) {
    if (req.method === "HEAD" || req.headers["x-no-compression"]) {
      return next();
    }

    const encoding = negotiateEncoding(req.headers["accept-encoding"]);
    if (!encoding) {
      return next();
    }

    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);
    const chunks = [];
    let totalBytes = 0;
    let decided = false;
    let passthrough = false;

    const shouldCompress = () => {
      if (res.headersSent) return false;
      if (res.statusCode === 204 || res.statusCode === 304) return false;
      if (res.getHeader("Content-Encoding")) return false;
      const contentType = String(res.getHeader("Content-Type") || "");
      if (!COMPRESSIBLE_RE.test(contentType)) return false;
      return true;
    };

    const appendVary = () => {
      const existing = res.getHeader("Vary");
      if (!existing) {
        res.setHeader("Vary", "Accept-Encoding");
      } else if (!String(existing).toLowerCase().includes("accept-encoding")) {
        res.setHeader("Vary", `${existing}, Accept-Encoding`);
      }
    };

    res.write = function patchedWrite(chunk, enc, cb) {
      if (!decided && !shouldCompress()) {
        decided = true;
        passthrough = true;
      }
      if (passthrough) {
        return origWrite(chunk, enc, cb);
      }
      if (chunk !== undefined && chunk !== null) {
        const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, enc);
        chunks.push(buf);
        totalBytes += buf.length;
      }
      if (typeof enc === "function") enc();
      else if (typeof cb === "function") cb();
      return true;
    };

    res.end = function patchedEnd(chunk, enc, cb) {
      if (typeof chunk === "function") {
        cb = chunk;
        chunk = undefined;
        enc = undefined;
      } else if (typeof enc === "function") {
        cb = enc;
        enc = undefined;
      }

      if (passthrough) {
        return origEnd(chunk, enc, cb);
      }

      if (chunk !== undefined && chunk !== null) {
        const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, enc);
        chunks.push(buf);
        totalBytes += buf.length;
      }

      if (!shouldCompress() || totalBytes < MIN_BYTES) {
        const body = chunks.length === 1 ? chunks[0] : Buffer.concat(chunks);
        return origEnd(body, cb);
      }

      const payload = chunks.length === 1 ? chunks[0] : Buffer.concat(chunks);
      const onDone = (err, compressed) => {
        if (err || !compressed || compressed.length >= payload.length) {
          return origEnd(payload, cb);
        }
        appendVary();
        res.setHeader("Content-Encoding", encoding);
        res.removeHeader("Content-Length");
        res.setHeader("Content-Length", compressed.length);
        return origEnd(compressed, cb);
      };

      if (encoding === "br") {
        zlib.brotliCompress(
          payload,
          { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 } },
          onDone
        );
      } else {
        zlib.gzip(payload, { level: 6 }, onDone);
      }
      return true;
    };

    return next();
  };
}
