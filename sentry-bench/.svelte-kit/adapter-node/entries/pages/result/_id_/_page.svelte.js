import { W as head } from "../../../../chunks/index2.js";
import "@sveltejs/kit/internal";
import "../../../../chunks/exports.js";
import "../../../../chunks/utils.js";
import "clsx";
import "@sveltejs/kit/internal/server";
import "../../../../chunks/state.svelte.js";
import "../../../../chunks/GCStatsCard.svelte_svelte_type_style_lang.js";
import "chart.js/auto";
function _page($$renderer, $$props) {
  $$renderer.component(($$renderer2) => {
    head($$renderer2, ($$renderer3) => {
      $$renderer3.title(($$renderer4) => {
        $$renderer4.push(`<title>Result Details - Sentry Bench</title>`);
      });
    });
    $$renderer2.push(`<div class="detail-page svelte-1fh91oa"><div class="header svelte-1fh91oa"><a href="/" class="back-link svelte-1fh91oa">← Back to Dashboard</a> <h2>Profile Result Details</h2></div> `);
    {
      $$renderer2.push("<!--[-->");
      $$renderer2.push(`<div class="card svelte-1fh91oa"><p>Loading result details...</p></div>`);
    }
    $$renderer2.push(`<!--]--></div>`);
  });
}
export {
  _page as default
};
