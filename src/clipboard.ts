// The clipboard's owner (BASE-7): the one module that reads `navigator`.

/**
 * Writes `text` to the clipboard. The promise rejects when the browser
 * offers no clipboard, as a page served over plain HTTP to another machine
 * has none, or when the browser refuses the write.
 */
export function copyText(text: string): Promise<void> {
  const clipboard: Clipboard | undefined = navigator.clipboard;
  if (clipboard === undefined) {
    return Promise.reject(new Error("This browser offers no clipboard."));
  }
  return clipboard.writeText(text);
}
