import { X as head } from './index2-CAQB9xwh.js';
import './context-Dkg1s2ld.js';

function _page($$renderer, $$props) {
  $$renderer.component(($$renderer2) => {
    let results = [];
    let groupedResults = {};
    {
      groupedResults = {};
      results.forEach((result) => {
        const scenarioKey = `${result._setupName || "Unknown"} - ${result._commandName || "Default"}`;
        if (!groupedResults[scenarioKey]) {
          groupedResults[scenarioKey] = [];
        }
        groupedResults[scenarioKey].push(result);
      });
      Object.keys(groupedResults).forEach((key) => {
        groupedResults[key].sort((a, b) => {
          const versionCompare = b._version.localeCompare(a._version, void 0, { numeric: true });
          if (versionCompare !== 0) return versionCompare;
          return new Date(b.timestamp) - new Date(a.timestamp);
        });
      });
    }
    head($$renderer2, ($$renderer3) => {
      $$renderer3.title(($$renderer4) => {
        $$renderer4.push(`<title>Sentry Bench - Compare Results</title>`);
      });
    });
    $$renderer2.push(`<div class="compare-page svelte-1ez3k3s"><div class="header svelte-1ez3k3s"><h2 class="svelte-1ez3k3s">Compare Profiling Results</h2> <p class="svelte-1ez3k3s">Select up to 2 results to compare their performance metrics</p></div> `);
    {
      $$renderer2.push("<!--[-->");
      $$renderer2.push(`<div class="card"><p>Loading profiling results...</p></div>`);
    }
    $$renderer2.push(`<!--]--></div>`);
  });
}

export { _page as default };
//# sourceMappingURL=_page.svelte-CnVTMSBC.js.map
