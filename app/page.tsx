"use client";

import { useState } from "react";
import Footer from "@/components/Footer.tsx";
import Header from "@/components/Header.tsx";
import ResultsView from "@/components/ResultsView.tsx";
import StopView from "@/components/StopView.tsx";
import UploadPanel from "@/components/UploadPanel.tsx";
import type { ConvertResult } from "@/lib/conversion/convert.ts";

type View = { name: "upload" } | { name: "done"; result: ConvertResult; madeOn: Date };

export default function Home() {
  const [view, setView] = useState<View>({ name: "upload" });
  const restart = () => setView({ name: "upload" });

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className={`mx-auto w-full max-w-[1120px] flex-1 px-6 pb-16 ${view.name === "upload" ? "pt-12" : "pt-10"}`}>
        {view.name === "upload" ? (
          <UploadPanel onConverted={(result, madeOn) => setView({ name: "done", result, madeOn })} />
        ) : view.result.ok ? (
          <ResultsView files={view.result.files} checks={view.result.checks} madeOn={view.madeOn} onRestart={restart} />
        ) : (
          <StopView stop={view.result.stop} onRestart={restart} />
        )}
      </main>
      <Footer />
    </div>
  );
}
