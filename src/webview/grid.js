// Runs inside the grid view in the editor area (design sections 2.2, 4.3, 4.4).
// - Clicking a card asks the plugin to open its note; the buttons carry a
//   data-action attribute ("refresh", "close").
// - Tells the plugin when the view becomes visible ("shown"), as Note History
//   Diff does: Joplin does not always send an update when the user shows the
//   view with the "toggle editor" button.
// - Loads the renderer's plugin assets (KaTeX's CSS, Mermaid's script...)
//   listed in #rg-assets from the note viewer's folder in the app (relative
//   to this page, services/plugins/UserWebviewIndex.html in the app), only
//   the ones not loaded yet, then sends "joplin-noteDidUpdate" so that
//   Mermaid draws its diagrams (U-17, prototype P2). Fonts are loaded by the
//   CSS, not here.
(function() {
	const ASSET_BASE = '../../gui/note-viewer/pluginAssets/';
	const loadedAssets = {};
	let lastRoot = null;

	function post(message) {
		webviewApi.postMessage(message);
	}

	document.addEventListener('click', function(event) {
		const button = event.target.closest('[data-action]');
		if (button) {
			event.preventDefault();
			if (!button.disabled) post({ type: button.getAttribute('data-action') });
			return;
		}
		const card = event.target.closest('.rg-card');
		if (card) {
			event.preventDefault();
			event.stopPropagation();
			post({ type: 'open', noteId: card.getAttribute('data-note-id') });
		}
	}, true);

	function noteDidUpdate() {
		// Joplin's note viewer sends this event after the note is shown;
		// renderer scripts such as Mermaid's listen to it.
		document.dispatchEvent(new Event('joplin-noteDidUpdate'));
	}

	function loadAssets() {
		const data = document.getElementById('rg-assets');
		if (!data) return;
		let assets = [];
		try {
			assets = JSON.parse(data.textContent || '[]');
		} catch (error) {
			return;
		}
		let pendingScripts = 0;
		assets.forEach(function(asset) {
			const url = asset.pathIsAbsolute ? 'joplin-content://plugin-webview/' + asset.path : ASSET_BASE + asset.name;
			if (loadedAssets[url]) return;
			let element;
			if (asset.mime === 'text/css') {
				element = document.createElement('link');
				element.rel = 'stylesheet';
				element.href = url;
			} else if (asset.mime === 'application/javascript') {
				element = document.createElement('script');
				element.src = url;
				pendingScripts++;
			} else {
				return;
			}
			loadedAssets[url] = true;
			const isScript = element.tagName === 'SCRIPT';
			element.onload = function() {
				if (isScript && --pendingScripts === 0) noteDidUpdate();
			};
			element.onerror = function() {
				delete loadedAssets[url];
				post({ type: 'assetFailed', name: asset.name });
				if (isScript && --pendingScripts === 0) noteDidUpdate();
			};
			document.head.appendChild(element);
		});
		// Scripts already loaded: draw the new content now.
		if (pendingScripts === 0 && assets.length) noteDidUpdate();
	}

	function contentChanged() {
		const root = document.querySelector('.rg-root');
		if (!root || root === lastRoot) return;
		lastRoot = root;
		loadAssets();
	}

	let visible = false;
	function setVisible(now) {
		if (now && !visible) post({ type: 'shown' });
		visible = now;
	}
	function checkSize() {
		const root = document.documentElement;
		setVisible(root.clientWidth > 0 && root.clientHeight > 0);
	}

	function start() {
		new MutationObserver(contentChanged).observe(document.body, { childList: true, subtree: true });
		if (typeof ResizeObserver !== 'undefined') new ResizeObserver(checkSize).observe(document.documentElement);
		if (typeof IntersectionObserver !== 'undefined') {
			new IntersectionObserver(function(entries) {
				setVisible(entries.some(function(entry) { return entry.isIntersecting; }));
			}).observe(document.body);
		}
		checkSize();
		contentChanged();
	}
	if (document.body) start();
	else document.addEventListener('DOMContentLoaded', start);
})();
