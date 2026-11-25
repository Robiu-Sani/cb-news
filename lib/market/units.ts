export const gramsPerBhori = 11.664;

export function pricePerGramFromBhori(pricePerBhori: number): number {
  if (!Number.isFinite(pricePerBhori) || pricePerBhori < 0) {
    throw new RangeError("Price per bhori must be a non-negative finite number.");
  }
  return pricePerBhori / gramsPerBhori;
}
