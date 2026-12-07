import Image from "next/image";

export default function Header() {
  return (
    <header className="border-b border-line-soft">
      <div className="mx-auto flex max-w-[1120px] items-center justify-between gap-4 px-6 py-5">
        <Image src="/flowlyst-logo.svg" alt="flowlyst" width={522} height={113} priority className="h-8 w-auto" />
        <span className="text-base text-ink-faint">v1.0</span>
      </div>
    </header>
  );
}
