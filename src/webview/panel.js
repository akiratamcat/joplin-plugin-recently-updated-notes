// Prototype v0.1.0: runs inside the list panel. Rows open their note;
// buttons carry a data-action attribute.
(function() {
	document.addEventListener('click', function(event) {
		const button = event.target.closest('[data-action]');
		if (button) {
			event.preventDefault();
			webviewApi.postMessage({ type: button.getAttribute('data-action') });
			return;
		}
		const row = event.target.closest('.proto-row');
		if (row) {
			event.preventDefault();
			webviewApi.postMessage({ type: 'open', noteId: row.getAttribute('data-note-id') });
		}
	});
})();
