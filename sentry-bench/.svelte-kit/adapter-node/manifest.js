export const manifest = (() => {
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
<<<<<<< HEAD
		client: {start:"_app/immutable/entry/start.BS7Rcftf.js",app:"_app/immutable/entry/app.Cn7DfUed.js",imports:["_app/immutable/entry/start.BS7Rcftf.js","_app/immutable/chunks/Bo2jtDQ8.js","_app/immutable/chunks/N5V5DhPt.js","_app/immutable/chunks/DJqh3G1o.js","_app/immutable/entry/app.Cn7DfUed.js","_app/immutable/chunks/DJqh3G1o.js","_app/immutable/chunks/N5V5DhPt.js","_app/immutable/chunks/DsnmJJEf.js","_app/immutable/chunks/9X7IzfGT.js","_app/immutable/chunks/BzLGl0zq.js"],stylesheets:[],fonts:[],uses_env_dynamic_public:false},
		nodes: [
			__memo(() => import('./nodes/0.js')),
			__memo(() => import('./nodes/1.js')),
			__memo(() => import('./nodes/2.js')),
			__memo(() => import('./nodes/3.js')),
			__memo(() => import('./nodes/4.js')),
			__memo(() => import('./nodes/5.js')),
			__memo(() => import('./nodes/6.js'))
=======
		client: {start:"_app/immutable/entry/start.DogNBPZN.js",app:"_app/immutable/entry/app.oC2V5PbQ.js",imports:["_app/immutable/entry/start.DogNBPZN.js","_app/immutable/chunks/CW-wN_g4.js","_app/immutable/chunks/VshrzuF2.js","_app/immutable/chunks/D01Gf4mg.js","_app/immutable/entry/app.oC2V5PbQ.js","_app/immutable/chunks/D01Gf4mg.js","_app/immutable/chunks/VshrzuF2.js","_app/immutable/chunks/DsnmJJEf.js"],stylesheets:[],fonts:[],uses_env_dynamic_public:false},
		nodes: [
			__memo(() => import('./nodes/0.js')),
			__memo(() => import('./nodes/1.js'))
>>>>>>> 011f7fb0 (WIPPPPPPPPPPPPP)
		],
		remotes: {
			
		},
		routes: [
<<<<<<< HEAD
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
				endpoint: __memo(() => import('./entries/endpoints/api/function-details/_server.ts.js'))
			},
			{
				id: "/api/results",
				pattern: /^\/api\/results\/?$/,
				params: [],
				page: null,
				endpoint: __memo(() => import('./entries/endpoints/api/results/_server.js'))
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
				endpoint: __memo(() => import('./entries/endpoints/profile/_filename_/_server.js'))
			},
			{
				id: "/result/[id]",
				pattern: /^\/result\/([^/]+?)\/?$/,
				params: [{"name":"id","optional":false,"rest":false,"chained":false}],
				page: { layouts: [0,], errors: [1,], leaf: 6 },
				endpoint: null
			}
=======
			
>>>>>>> 011f7fb0 (WIPPPPPPPPPPPPP)
		],
		prerendered_routes: new Set([]),
		matchers: async () => {
			
			return {  };
		},
		server_assets: {}
	}
}
})();

export const prerendered = new Set([]);

export const base = "";