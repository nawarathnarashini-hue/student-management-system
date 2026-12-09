export function requireStrongPassword(name, value) {
  if (
    typeof value !== "string" ||
    value.length < 12 ||
    Buffer.byteLength(value, "utf8") > 72 ||
    !/[a-z]/.test(value) ||
    !/[A-Z]/.test(value) ||
    !/[0-9]/.test(value) ||
    !/[^A-Za-z0-9]/.test(value)
  ) {
    throw new Error(`${name} must be 12-72 UTF-8 bytes and include uppercase, lowercase, a number, and a symbol.`);
  }

  return value;
}
