import { useState } from "react";
import { AiosLogo } from "@/components/brand/AiosLogo";
import { ModuleMock } from "./ModuleMock";
import { ModuleTabs } from "./ModuleTabs";
import { MODULE_PANEL_ID, moduleTabId } from "./moduleTabIds";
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

/** The owner's question, MiniMe's answer and the demo screen under it. */
function ModuleAnswer({ module }: { module: SystemModule }) {
  return (
    <div
      key={module.key}
      id={MODULE_PANEL_ID}
      role="tabpanel"
      aria-labelledby={moduleTabId(module.key)}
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
