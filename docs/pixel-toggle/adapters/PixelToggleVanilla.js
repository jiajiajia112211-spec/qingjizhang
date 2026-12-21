/**
 * Vanilla JS entry for PixelToggle. Shares PixelToggleEngine.js + motion-runtime.ts.
 *
 * Usage:
 *   import { createPixelToggle } from './adapters/PixelToggleVanilla.js';
 *   const toggle = createPixelToggle(document.querySelector('#toggle'), {
 *     checked: false,
 *     height: 540,
 *     onCheckedChange: (isDay) => console.log(isDay),
 *   });
 *   // later
 *   toggle.setChecked(true);
 *   toggle.destroy();
 */
import { mountPixelToggle } from '../motion-runtime';

/**
 * @param {HTMLElement} container
 * @param {import('../motion-runtime').PixelToggleOptions} [options]
 * @returns {import('../motion-runtime').PixelToggleHandle}
 */
export function createPixelToggle(container, options = {}) {
  return mountPixelToggle(container, options);
}

export { mountPixelToggle };
export default createPixelToggle;