// What the plugin does, written to the console of Joplin's development tools
// (Help > Toggle development tools), for finding the cause of a problem.
// Replaces the prototype's log (src/prototype/log.ts), which was also copied
// with the "copy status" command (stage 7).

export type LogArea = 'notes' | 'panel' | 'grid';

export function log(area: LogArea, text: string): void {
	console.debug(`Recently Updated Notes [${area}] ${text}`);
}
