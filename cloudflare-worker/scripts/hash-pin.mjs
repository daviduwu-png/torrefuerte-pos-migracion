#!/usr/bin/env node
/**
 * Genera un hash PBKDF2-SHA256 compatible con el Worker de Cloudflare
 * para insertar o actualizar un vendedor directamente en D1.
 *
 * Uso:
 *   node scripts/hash-pin.mjs 123456
 */
import crypto from "node:crypto";

const pin = (process.argv[2] || "").trim();
if (!/^\d{6}$/.test(pin)) {
  console.error("Error: proporciona un PIN numerico de exactamente 6 digitos.");
  console.error("Ejemplo: node scripts/hash-pin.mjs 482915");
  process.exit(1);
}

const iterations = 100_000;
const salt = crypto.randomBytes(16);
const derived = crypto.pbkdf2Sync(pin, salt, iterations, 32, "sha256");

const formatted = `pbkdf2_sha256$${iterations}$${salt.toString("hex")}$${derived.toString("hex")}`;
console.log(formatted);

