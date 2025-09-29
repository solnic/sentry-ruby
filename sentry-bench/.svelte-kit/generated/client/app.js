export { matchers } from './matchers.js';

export const nodes = [
	() => import('./nodes/0'),
<<<<<<< HEAD
	() => import('./nodes/1'),
	() => import('./nodes/2'),
	() => import('./nodes/3'),
<<<<<<< HEAD
	() => import('./nodes/4'),
	() => import('./nodes/5'),
	() => import('./nodes/6')
=======
	() => import('./nodes/4')
>>>>>>> 7cc839b0 (WIP WIP WIP)
=======
	() => import('./nodes/1')
>>>>>>> 011f7fb0 (WIPPPPPPPPPPPPP)
];

export const server_loads = [];

export const dictionary = {
<<<<<<< HEAD
		"/": [2],
		"/compare": [3],
<<<<<<< HEAD
		"/function-detail": [4],
		"/profile/[filename]": [5],
		"/result/[id]": [6]
=======
		"/result/[id]": [4]
>>>>>>> 7cc839b0 (WIP WIP WIP)
=======
		
>>>>>>> 011f7fb0 (WIPPPPPPPPPPPPP)
	};

export const hooks = {
	handleError: (({ error }) => { console.error(error) }),
	
	reroute: (() => {}),
	transport: {}
};

export const decoders = Object.fromEntries(Object.entries(hooks.transport).map(([k, v]) => [k, v.decode]));

export const hash = false;

export const decode = (type, value) => decoders[type](value);

export { default as root } from '../root.js';