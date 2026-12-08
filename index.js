/**
 * Host half of the RTL text-direction bundle.
 *
 * All behavior lives in the Client module: the page owns the transcript DOM and
 * the bidi algorithm runs in the browser. This Host entry exists so the bundle
 * has a plugin row that can be enabled, disabled, and inspected like any other.
 */
export function apply() {}
