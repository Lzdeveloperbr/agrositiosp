/**
 * Gera um código de acesso não previsível para novas granjas.
 * 16 bytes aleatórios = 128 bits; não usar Math.random para credenciais.
 */
export function gerarCodigoAcessoSeguro(
  getRandomValues: (bytes: Uint8Array) => Uint8Array = (bytes) => {
    if (!globalThis.crypto?.getRandomValues)
      throw new Error("Web Crypto indisponível");
    return globalThis.crypto.getRandomValues(bytes);
  },
): string {
  const bytes = getRandomValues(new Uint8Array(16));
  if (!(bytes instanceof Uint8Array) || bytes.length !== 16)
    throw new Error("Fonte aleatória inválida");
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
}

export function codigoAcessoSeguroValido(codigo: string): boolean {
  return /^[A-F0-9]{32}$/.test(codigo);
}
