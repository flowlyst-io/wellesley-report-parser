import { SCHOOL_PO_PREFIX } from "../lib/conversion/constants.ts";

export default function Home() {
  return (
    <main className="mx-auto max-w-[1120px] px-6 py-12">
      <h1 className="text-4xl font-extrabold">Wellesley report parser</h1>
      <p className="text-ink-soft">School PO prefix: {SCHOOL_PO_PREFIX}</p>
    </main>
  );
}
