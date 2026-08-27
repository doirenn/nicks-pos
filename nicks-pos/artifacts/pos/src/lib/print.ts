function pageSize(pageType: 'receipt' | 'labels') {
  return pageType === 'receipt' ? '8cm 12cm' : '6cm 2.9cm';
}

function pageStyles(pageType: 'receipt' | 'labels') {
  return `@page { size: ${pageSize(pageType)}; margin: 0; }
    * { box-sizing: border-box; }
    body { margin: 0; padding: 0; background: white; color: black; font-family: monospace; }`;
}

/**
 * Opens a blank print window synchronously — must be called directly inside
 * a user-gesture handler so browsers do not treat it as a popup.
 * Returns the window, or null if blocked.
 */
export function openPrintWindow(): Window | null {
  const win = window.open('', '_blank', 'width=320,height=480,menubar=no,toolbar=no');
  if (!win) {
    alert('Pop-up blocked — please allow pop-ups for this site and try again.');
  }
  return win;
}

/**
 * Writes HTML content into a pre-opened print window and triggers print.
 * Call this after async work completes (e.g. in a mutation onSuccess callback).
 */
export function fillAndPrintWindow(win: Window, contentHtml: string, pageType: 'receipt' | 'labels') {
  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <style>${pageStyles(pageType)}</style>
</head>
<body>${contentHtml}</body>
</html>`;
  win.document.write(html);
  win.document.close();
  win.focus();
  // Small delay so the document fully renders before printing
  setTimeout(() => {
    win.print();
    win.close();
  }, 250);
}

/**
 * Opens a new browser window containing the HTML from the given element,
 * with the correct @page size for the target printer, then triggers print.
 * Must be called directly inside a user-gesture handler.
 */
export function printElement(el: HTMLElement, pageType: 'receipt' | 'labels') {
  const win = openPrintWindow();
  if (!win) return;
  fillAndPrintWindow(win, el.innerHTML, pageType);
}
