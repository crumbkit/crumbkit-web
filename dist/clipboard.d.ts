/**
 * Writes `text` to the clipboard. The promise rejects when the browser
 * offers no clipboard, as a page served over plain HTTP to another machine
 * has none, or when the browser refuses the write.
 */
export declare function copyText(text: string): Promise<void>;
