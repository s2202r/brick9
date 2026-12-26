/** A small sum every visitor's phone does once. It costs a person nothing and makes mass form-filling slow. */
export const PROOF_BITS = 12

export function goodProof(hash: Uint8Array, bits = PROOF_BITS): boolean {
  for (let i = 0; i < bits; i++) if ((hash[i >> 3]! >> (7 - (i & 7))) & 1) return false
  return true
}
