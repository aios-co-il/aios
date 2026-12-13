import type { TrackingConfig } from "./types";

/** The script tag a client's site embeds to send analytics. */
export function embedCodeFor(
  supabaseUrl: string,
  trackingId: TrackingConfig["tracking_id"],
) {
  return `<!-- Marketing Captain Analytics -->
<script>
(function(w,d,s,c) {
  w.MCAnalytics = w.MCAnalytics || [];
  var js = d.createElement(s);
  js.async = true;
  js.src = '${supabaseUrl}/functions/v1/analytics-script?id=' + c;
  d.head.appendChild(js);
})(window, document, 'script', '${trackingId}');
</script>`;
}
