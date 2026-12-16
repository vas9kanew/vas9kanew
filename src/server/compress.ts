// Executed once by npm run build. Only public hashed Vite assets are compressed.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { brotliCompressSync, gzipSync, constants } from "node:zlib";
for (const name of readdirSync("dist/assets")) {
  if (!/\.(js|css)$/.test(name)) continue;
  const path = "dist/assets/" + name;
  const data = readFileSync(path);
  writeFileSync(
    path + ".br",
    brotliCompressSync(data, {
      params: { [constants.BROTLI_PARAM_QUALITY]: 9 },
    }),
  );
  writeFileSync(path + ".gz", gzipSync(data, { level: 9 }));
}
