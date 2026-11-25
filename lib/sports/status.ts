const liveDataMaxAgeMs = 15 * 60 * 1000;

export function isSportsEventCurrentlyLive(input: {
  provider: string;
  isLiveFromSource: boolean;
  fetchedAt: Date;
  now: Date;
}): boolean {
  const age = input.now.getTime() - input.fetchedAt.getTime();
  return (
    input.provider === "thesportsdb" &&
    input.isLiveFromSource &&
    age >= 0 &&
    age <= liveDataMaxAgeMs
  );
}
