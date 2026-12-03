// Runs inside the list panel (design section 2.1).
// - Clicking a row asks the plugin to open its note; the refresh button
//   carries data-action="refresh".
// - Tells the plugin when the panel becomes visible ("shown"): the plugin does
//   not draw a hidden panel (design D-12) and has no event for it, so the page
//   watches its own size and visibility, as the grid does. This may not run
//   while the panel is hidden, so the plugin also checks (panelController.ts).
(function() {
	function post(message) {
		webviewApi.postMessage(message);
	}

	document.addEventListener('click', function(event) {
		const button = event.target.closest('[data-action]');
		if (button) {
			event.preventDefault();
			post({ type: button.getAttribute('data-action') });
			return;
		}
		const row = event.target.closest('.rn-row');
		if (row) {
			event.preventDefault();
			post({ type: 'open', noteId: row.getAttribute('data-note-id') });
		}
	});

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
		if (typeof ResizeObserver !== 'undefined') new ResizeObserver(checkSize).observe(document.documentElement);
		if (typeof IntersectionObserver !== 'undefined') {
			new IntersectionObserver(function(entries) {
				setVisible(entries.some(function(entry) { return entry.isIntersecting; }));
			}).observe(document.body);
		}
		checkSize();
	}
	if (document.body) start();
	else document.addEventListener('DOMContentLoaded', start);
})();
