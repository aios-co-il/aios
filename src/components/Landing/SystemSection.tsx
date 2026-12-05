import { useState } from "react";
import { cn } from "@/lib/utils";
import { AiosLogo } from "@/components/brand/AiosLogo";
import { ModuleMock } from "./ModuleMock";
import { Reveal } from "./Reveal";
import { SectionHeading } from "./SectionHeading";
import { ChipRow } from "./StorySections";
import { MORE_MODULES } from "./landingContent";
import { SYSTEM_MODULES, type SystemModule } from "./systemModules";

/** The product as a chat: pick a module, read the answer, see the screen. */
export function SystemSection() {
  const [activeKey, setActiveKey] = useState(SYSTEM_MODULES[0].key);
  const active =
    SYSTEM_MODULES.find((module) => module.key === activeKey) ??
    SYSTEM_MODULES[0];

  return (
    <section id="system" className="mx-auto max-w-6xl px-4 py-20 md:px-6">
      <Reveal>
        <SectionHeading title="מה המערכת עושה בשבילך." subtitle="תלחץ ותראה." />
        <div className="mt-10 overflow-hidden rounded-2xl border bg-card shadow-elevation-2">
          <div className="flex items-center gap-2 border-b px-4 py-3">
            <AiosLogo className="text-base" />
          </div>
          <div className="md:flex">
            <ModuleTabs activeKey={active.key} onSelect={setActiveKey} />
            <ModuleAnswer module={active} />
          </div>
        </div>
        <ChipRow label="ועוד במערכת:" chips={MORE_MODULES} />
      </Reveal>
    </section>
  );
}

/** Module picker: two scrolling rows on phones, a side list from `md` up. */
function ModuleTabs({
  activeKey,
  onSelect,
}: {
  activeKey: string;
  onSelect: (key: string) => void;
}) {
  return (
    <div
      role="tablist"
      aria-label="מודולים במערכת"
      className="grid auto-cols-max grid-flow-col grid-rows-2 gap-1.5 overflow-x-auto border-b p-2.5 md:flex md:w-60 md:shrink-0 md:flex-col md:border-b-0 md:border-e md:p-4"
    >
      {SYSTEM_MODULES.map((module) => (
        <button
          key={module.key}
          type="button"
          role="tab"
          aria-selected={module.key === activeKey}
          onClick={() => onSelect(module.key)}
          className={cn(
            "whitespace-nowrap rounded-xl px-3.5 py-2.5 text-start text-sm font-medium transition-colors md:text-base",
            module.key === activeKey
              ? "bg-foreground font-bold text-background"
              : "bg-muted/60 text-muted-foreground hover:bg-muted md:bg-transparent",
          )}
        >
          {module.label}
        </button>
      ))}
    </div>
  );
}

/** The owner's question, MiniMe's answer and the demo screen under it. */
function ModuleAnswer({ module }: { module: SystemModule }) {
  return (
    <div
      key={module.key}
      role="tabpanel"
      className="motion-safe:animate-landing-rise flex min-h-[430px] min-w-0 flex-1 flex-col gap-3.5 p-4 md:p-7"
    >
      <p className="max-w-[80%] self-start rounded-2xl rounded-ee-sm bg-foreground px-4 py-3 font-medium text-background">
        {module.question}
      </p>
      <div className="flex w-full max-w-[520px] flex-col gap-2.5 self-end">
        <span className="text-sm font-bold text-muted-foreground">MiniMe</span>
        <p className="rounded-2xl rounded-es-sm border bg-background px-4 py-3.5 leading-relaxed">
          {module.answer}
        </p>
        <ModuleMock title={module.mockTitle} mock={module.mock} />
      </div>
    </div>
  );
}
