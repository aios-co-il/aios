import { assertMatch, assertNotMatch } from "jsr:@std/assert@1";

/**
 * The run's wiring is read from its source; handler.characterization.test.ts
 * runs the handler itself against a fake database. The run logic itself is tested through the modules it calls
 * (scoped-delivery.test.ts, report-digest.test.ts).
 */
const orgReportSource = await Deno.readTextFile(
  new URL("./run/org-report.ts", import.meta.url),
);
const deliverySource = await Deno.readTextFile(
  new URL("./run/delivery.ts", import.meta.url),
);
const scopedSource = await Deno.readTextFile(
  new URL("./run/scoped-pulse.ts", import.meta.url),
);
const clientsSource = await Deno.readTextFile(
  new URL("./tenant/clients.ts", import.meta.url),
);
const recordsSource = await Deno.readTextFile(
  new URL("./client/client-records.ts", import.meta.url),
);
const goalsSource = await Deno.readTextFile(
  new URL("./client/goal-classification.ts", import.meta.url),
);
const builderSource = await Deno.readTextFile(
  new URL("./client/client-snapshot.ts", import.meta.url),
);

Deno.test("campaign-pulse-snapshot wiring", async (t) => {
  await t.step(
    "the digest and instant alerts read the report recipients",
    () => {
      assertMatch(
        orgReportSource,
        /loadCarmenReportRecipients\(supabase, tenantId\)/,
      );
      assertMatch(orgReportSource, /reportRecipients: org\.report\.recipients/);
      for (const source of [orgReportSource, deliverySource, scopedSource]) {
        assertNotMatch(source, /campaign_pulse_phone/);
      }
    },
  );

  await t.step(
    "the run flags go to the digest, and its result to the scoped step",
    () => {
      assertMatch(
        deliverySource,
        /deliverReportDigest\(\{\s*tenantId,\s*recipients: org\.report\.recipients,[^}]*previewOnly: flags\.previewOnlyDelivery,\s*campaignerName: flags\.campaignerNameFilter,/,
      );
      assertMatch(
        scopedSource,
        /deliverScopedPulseRecipients\(\{[^]*previewOnly: flags\.previewOnlyDelivery,\s*reportDigest: input\.reportDigest,/,
      );
    },
  );

  await t.step(
    "the org's own lost connections reach the instant alerts, even with no client",
    () => {
      assertMatch(
        orgReportSource,
        /loadOpenIntegrationDisconnects\(\s*supabase,\s*tenantId,?\s*\)/,
      );
      assertMatch(
        orgReportSource,
        /if \(snapshots\.length \|\| openDisconnects\.disconnects\.length\) \{/,
      );
      assertMatch(
        orgReportSource,
        /disconnects: openDisconnects\.disconnects,/,
      );
    },
  );

  await t.step(
    "the client goal mode comes from its campaigns' report goals (AIO-494)",
    () => {
      assertMatch(
        recordsSource,
        /const goalOf = \(row: any\) => verdictOf\(row\)\?\.goal;/,
      );
      assertMatch(
        recordsSource,
        /const goalMode = clientGoalModeOf\(\{\s*records,\s*goalOf,\s*tables: activeTables,\s*sinceYmd: windows\.recent30Start,/,
      );
      assertMatch(goalsSource, /goalTables\(activeTables, goal, goalRecords\)/);
    },
  );

  await t.step(
    "the client's no-results days reach the rows and both client statuses (AIO-502)",
    () => {
      assertMatch(
        clientsSource,
        /\.from\("clients"\)\s*\.select\(\s*"[^"]*pulse_no_results_days[^"]*"/,
      );
      assertMatch(
        recordsSource,
        /noResultsDaysByClient: noResultsDaysByClientOf\(client\)/,
      );
      assertMatch(
        goalsSource,
        /noResultsWindow: clientNoResultsWindow\(\s*client,\s*goalRecords,\s*goal,\s*windows\.end,?\s*\)/,
      );
      assertMatch(
        builderSource,
        /recordsByGoal: \{\s*leads: scored\.leadRecords,\s*ecommerce: scored\.ecommerceRecords,\s*\}/,
      );
    },
  );

  await t.step(
    "warns about an unreachable list only on a run that reports",
    () => {
      assertMatch(
        deliverySource,
        /if \(deliveryClaimed \|\| input\.instantAlertsSent > 0\) \{\s*warnListUnreachable\(/,
      );
    },
  );
});
