"use client";

import { useState } from "react";
import Footer from "@/components/Footer.tsx";
import Header from "@/components/Header.tsx";
import UploadPanel from "@/components/UploadPanel.tsx";
import type { ConvertResult } from "@/lib/conversion/convert.ts";

type View = { name: "upload" } | { name: "done"; result: ConvertResult; madeOn: Date };

export default function Home() {
  const [view, setView] = useState<View>({ name: "upload" });

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="mx-auto w-full max-w-[1120px] flex-1 px-6 pb-16 pt-12">
        {view.name === "upload" ? (
          <UploadPanel onConverted={(result, madeOn) => setView({ name: "done", result, madeOn })} />
        ) : (
          <div>
            <p>{view.result.ok ? "The files are ready." : "The reports can't be turned into files yet."}</p>
            <button type="button" onClick={() => setView({ name: "upload" })} className="mt-4 font-bold text-[#007a4d]">
              Start again
            </button>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
