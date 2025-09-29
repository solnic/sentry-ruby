
// this file is generated — do not edit it


declare module "svelte/elements" {
	export interface HTMLAttributes<T> {
		'data-sveltekit-keepfocus'?: true | '' | 'off' | undefined | null;
		'data-sveltekit-noscroll'?: true | '' | 'off' | undefined | null;
		'data-sveltekit-preload-code'?:
			| true
			| ''
			| 'eager'
			| 'viewport'
			| 'hover'
			| 'tap'
			| 'off'
			| undefined
			| null;
		'data-sveltekit-preload-data'?: true | '' | 'hover' | 'tap' | 'off' | undefined | null;
		'data-sveltekit-reload'?: true | '' | 'off' | undefined | null;
		'data-sveltekit-replacestate'?: true | '' | 'off' | undefined | null;
	}
}

export {};


declare module "$app/types" {
	export interface AppTypes {
<<<<<<< HEAD
<<<<<<< HEAD
		RouteId(): "/" | "/api" | "/api/function-details" | "/api/results" | "/compare" | "/function-detail" | "/function" | "/profile" | "/profile/[filename]" | "/result" | "/result/[id]";
		RouteParams(): {
			"/profile/[filename]": { filename: string };
			"/result/[id]": { id: string }
		};
		LayoutParams(): {
			"/": { filename?: string; id?: string };
			"/api": Record<string, never>;
			"/api/function-details": Record<string, never>;
			"/api/results": Record<string, never>;
			"/compare": Record<string, never>;
			"/function-detail": Record<string, never>;
			"/function": Record<string, never>;
			"/profile": { filename?: string };
			"/profile/[filename]": { filename: string };
			"/result": { id?: string };
			"/result/[id]": { id: string }
		};
		Pathname(): "/" | "/api" | "/api/" | "/api/function-details" | "/api/function-details/" | "/api/results" | "/api/results/" | "/compare" | "/compare/" | "/function-detail" | "/function-detail/" | "/function" | "/function/" | "/profile" | "/profile/" | `/profile/${string}` & {} | `/profile/${string}/` & {} | "/result" | "/result/" | `/result/${string}` & {} | `/result/${string}/` & {};
=======
		RouteId(): "/" | "/api" | "/api/results" | "/compare" | "/result" | "/result/[id]";
=======
		RouteId(): "/";
>>>>>>> 011f7fb0 (WIPPPPPPPPPPPPP)
		RouteParams(): {
			
		};
		LayoutParams(): {
			"/": Record<string, never>
		};
<<<<<<< HEAD
		Pathname(): "/" | "/api" | "/api/" | "/api/results" | "/api/results/" | "/compare" | "/compare/" | "/result" | "/result/" | `/result/${string}` & {} | `/result/${string}/` & {};
>>>>>>> 7cc839b0 (WIP WIP WIP)
=======
		Pathname(): "/";
>>>>>>> 011f7fb0 (WIPPPPPPPPPPPPP)
		ResolvedPathname(): `${"" | `/${string}`}${ReturnType<AppTypes['Pathname']>}`;
		Asset(): string & {};
	}
}