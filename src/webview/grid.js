// Prototype v0.1.0: runs inside the grid view (editor area).
// - Clicking a card asks the plugin to open that note; toolbar buttons carry
//   a data-action attribute.
// - Tells the plugin when the view becomes visible ("shown"), as Note History
//   Diff does: Joplin does not always send an update when the user shows the
//   view with the "toggle editor" button.
// - P2: when the plugin sends the renderer's plugin assets, loads them from
//   the note viewer's folder in the app (relative to this page, which is
//   services/plugins/UserWebviewIndex.html in the app) and reports whether
//   each one loaded.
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
		const card = event.target.closest('.proto-card');
		if (card) {
			event.preventDefault();
			event.stopPropagation();
			post({ type: 'open', noteId: card.getAttribute('data-note-id') });
		}
	}, true);

	function reportAsset(name, url, result) {
		const box = document.getElementById('proto-asset-results');
		if (box) {
			const line = document.createElement('div');
			line.textContent = name + ': ' + result;
			box.appendChild(line);
		}
		post({ type: 'assetResult', name: name, url: url, result: result });
	}

	function loadAssets() {
		const data = document.getElementById('proto-assets');
		if (!data) return;
		let assets = [];
		try {
			assets = JSON.parse(data.textContent || '[]');
		} catch (error) {
			return;
		}
		let pendingScripts = 0;
		const scriptsDone = function() {
			// Joplin's note viewer sends this event after the note is shown;
			// renderer scripts such as Mermaid's listen to it.
			document.dispatchEvent(new Event('joplin-noteDidUpdate'));
		};
		assets.forEach(function(asset) {
			const url = asset.pathIsAbsolute ? 'joplin-content://plugin-webview/' + asset.path : ASSET_BASE + asset.name;
			if (loadedAssets[url]) {
				reportAsset(asset.name, url, 'already loaded');
				return;
			}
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
				reportAsset(asset.name, url, 'skipped (' + asset.mime + ')');
				return;
			}
			const isScript = element.tagName === 'SCRIPT';
			element.onload = function() {
				loadedAssets[url] = true;
				reportAsset(asset.name, url, 'loaded');
				if (isScript && --pendingScripts === 0) scriptsDone();
			};
			element.onerror = function() {
				reportAsset(asset.name, url, 'FAILED');
				if (isScript && --pendingScripts === 0) scriptsDone();
			};
			document.head.appendChild(element);
		});
		if (pendingScripts === 0 && assets.length) scriptsDone();
	}

	function contentChanged() {
		const root = document.querySelector('.proto-grid-root[data-sent-at]');
		if (!root || root === lastRoot) return;
		lastRoot = root;
		const sentAt = Number(root.getAttribute('data-sent-at'));
		requestAnimationFrame(function() {
			const ms = Date.now() - sentAt;
			const label = document.getElementById('proto-applied');
			if (label) label.textContent = ms + ' ms';
			post({ type: 'applied', ms: ms });
		});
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
