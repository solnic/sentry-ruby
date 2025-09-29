import { W as head } from "../../../../chunks/index2.js";
import "@sveltejs/kit/internal";
import "../../../../chunks/exports.js";
import "../../../../chunks/utils.js";
import "clsx";
import "@sveltejs/kit/internal/server";
import "../../../../chunks/state.svelte.js";
function _page($$renderer, $$props) {
  $$renderer.component(($$renderer2) => {
    head($$renderer2, ($$renderer3) => {
      $$renderer3.title(($$renderer4) => {
        $$renderer4.push(`<title>Opening Firefox Profiler...</title>`);
      });
    });
    $$renderer2.push(`<div class="container svelte-et1fd6">`);
    {
      $$renderer2.push("<!--[-->");
      $$renderer2.push(`<div class="loading svelte-et1fd6"><div class="spinner svelte-et1fd6"></div> <h2 class="svelte-et1fd6">Loading profile...</h2> <p class="svelte-et1fd6">Preparing to open in Firefox Profiler</p></div>`);
    }
    $$renderer2.push(`<!--]--></div>`);
  });
}
export {
  _page as default
};
