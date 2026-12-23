/**
 * How the glass looks: fitted to a recording of the App Store and of another app on the user's own
 * iPhone (iOS 27, 22 December 2026), within one or two levels of 255 over black, cards and pictures.
 */
import type { Variant } from './metrics.ts';

export type Look = {
	tone: [number, number, number];
	chroma: [number, number];
	edge: [number, number, number, number];
	ink: [number, number, number];
	inkAlpha: number;
	tintBias: number;
	pill: [number, number, number];
	shadow: number;
};

const LOOKS: Record<Variant, Look> = {
	dark: {
		tone: [0.1246, 0.4933, -0.1978],
		chroma: [0.6401, -0.2006],
		edge: [0.345, 0.061, 2, 0.7],
		ink: [1, 1, 1],
		inkAlpha: 0.97,
		tintBias: 0,
		pill: [0.86, -17.2 / 255, 1.22],
		shadow: 0.037
	},
	light: {
		tone: [0.7697, 0.3291, -0.0882],
		chroma: [0.4051, 0.0584],
		edge: [0.95, 0.5, 2, 0.2],
		ink: [0, 0, 0],
		inkAlpha: 0.902,
		tintBias: -0.5,
		pill: [1.124, -49.8 / 255, 1.196],
		shadow: 0.05
	}
};

/** The page's own theme decides which glass it is. */
export function variantFor(scheme: Variant, _mean: number, _now: Variant): Variant {
	return scheme;
}

export function lookFor(_scheme: Variant, _mean: number, light: number): Look {
	const { dark: d, light: l } = LOOKS;
	const mix = (a: number, b: number) => a + (b - a) * light;
	const all = <T extends readonly number[]>(a: T, b: T) => a.map((v, n) => mix(v, b[n])) as unknown as T;
	return {
		tone: all(d.tone, l.tone),
		chroma: all(d.chroma, l.chroma),
		edge: all(d.edge, l.edge),
		ink: all(d.ink, l.ink),
		inkAlpha: mix(d.inkAlpha, l.inkAlpha),
		tintBias: mix(d.tintBias, l.tintBias),
		pill: all(d.pill, l.pill),
		shadow: mix(d.shadow, l.shadow)
	};
}
