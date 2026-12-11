import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

/** Tabs inside one settings section; the first tab opens by default. */
export function SubTabs({
  items,
}: {
  items: Array<{ value: string; label: string; node: React.ReactNode }>;
}) {
  return (
    <Tabs defaultValue={items[0].value} dir="rtl">
      <TabsList className="flex h-auto flex-wrap justify-start">
        {items.map((i) => (
          <TabsTrigger key={i.value} value={i.value}>
            {i.label}
          </TabsTrigger>
        ))}
      </TabsList>
      {items.map((i) => (
        <TabsContent key={i.value} value={i.value} className="mt-3">
          {i.node}
        </TabsContent>
      ))}
    </Tabs>
  );
}
