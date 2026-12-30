/* newyear live backend configuration.
 * Leave base empty to stay in local-only mode (localStorage).
 * GitHub Pages is served over HTTPS, so a remote base must also be HTTPS/WSS,
 * for example: window.NEWYEAR_LIVE = { base: 'https://danmaku.example.com' };
 * When this page is served by newyear_server, the server injects its own origin
 * before this file runs and the value below is kept.
 */
window.NEWYEAR_LIVE = window.NEWYEAR_LIVE || { base: '' };
