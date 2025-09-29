const manifest = (() => {
function __memo(fn) {
	let value;
	return () => value ??= (value = fn());
}

return {
	appDir: "_app",
	appPath: "_app",
	assets: new Set([]),
	mimeTypes: {},
	_: {
		client: {start:"_app/immutable/entry/start.BS7Rcftf.js",app:"_app/immutable/entry/app.Cn7DfUed.js",imports:["_app/immutable/entry/start.BS7Rcftf.js","_app/immutable/chunks/Bo2jtDQ8.js","_app/immutable/chunks/N5V5DhPt.js","_app/immutable/chunks/DJqh3G1o.js","_app/immutable/entry/app.Cn7DfUed.js","_app/immutable/chunks/DJqh3G1o.js","_app/immutable/chunks/N5V5DhPt.js","_app/immutable/chunks/DsnmJJEf.js","_app/immutable/chunks/9X7IzfGT.js","_app/immutable/chunks/BzLGl0zq.js"],stylesheets:[],fonts:[],uses_env_dynamic_public:false},
		nodes: [
			__memo(() => import('./chunks/0-BS1yFsgM.js')),
			__memo(() => import('./chunks/1-CTaG3uST.js')),
			__memo(() => import('./chunks/2-m6n52hCx.js')),
			__memo(() => import('./chunks/3-D7HNsdmP.js')),
			__memo(() => import('./chunks/4-CRSfAd9U.js')),
			__memo(() => import('./chunks/5-Mpbadn1v.js')),
			__memo(() => import('./chunks/6-BGLlL_bx.js'))
		],
		remotes: {
			
		},
		routes: [
			{
				id: "/",
				pattern: /^\/$/,
				params: [],
				page: { layouts: [0,], errors: [1,], leaf: 2 },
				endpoint: null
			},
			{
				id: "/api/function-details",
				pattern: /^\/api\/function-details\/?$/,
				params: [],
				page: null,
				endpoint: __memo(() => import('./chunks/_server.ts-Bi8h24Ug.js'))
			},
			{
				id: "/api/results",
				pattern: /^\/api\/results\/?$/,
				params: [],
				page: null,
				endpoint: __memo(() => import('./chunks/_server-DH0WKZBZ.js'))
			},
			{
				id: "/compare",
				pattern: /^\/compare\/?$/,
				params: [],
				page: { layouts: [0,], errors: [1,], leaf: 3 },
				endpoint: null
			},
			{
				id: "/function-detail",
				pattern: /^\/function-detail\/?$/,
				params: [],
				page: { layouts: [0,], errors: [1,], leaf: 4 },
				endpoint: null
			},
			{
				id: "/profile/[filename]",
				pattern: /^\/profile\/([^/]+?)\/?$/,
				params: [{"name":"filename","optional":false,"rest":false,"chained":false}],
				page: { layouts: [0,], errors: [1,], leaf: 5 },
				endpoint: __memo(() => import('./chunks/_server-DKORwNEp.js'))
			},
			{
				id: "/result/[id]",
				pattern: /^\/result\/([^/]+?)\/?$/,
				params: [{"name":"id","optional":false,"rest":false,"chained":false}],
				page: { layouts: [0,], errors: [1,], leaf: 6 },
				endpoint: null
			}
		],
		prerendered_routes: new Set([]),
		matchers: async () => {
			
			return {  };
		},
		server_assets: {}
	}
}
})();

const prerendered = new Set([]);

const base = "";

export { base, manifest, prerendered };
//# sourceMappingURL=manifest.js.map
