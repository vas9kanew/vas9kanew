import { launch } from "./core.js";
const {
  DATABASE_URL,
  ORIGIN = "http://localhost:3000",
  PORT = "3000",
} = process.env;
if (!DATABASE_URL || new URL(ORIGIN).origin !== ORIGIN)
  throw Error("Check DATABASE_URL and ORIGIN");
const game = await launch(DATABASE_URL, ORIGIN, Number(PORT));
console.log("First Light", ORIGIN);
for (const signal of ["SIGTERM", "SIGINT"])
  process.once(signal, () => game.stop());
