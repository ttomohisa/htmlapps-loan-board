# Offline Verification

1. Run `build-standalone.bat`.
2. Open `dist/index.html` and `dist/index.self-extract.html` directly.
3. Open browser developer tools and clear the Network panel.
4. Enable offline mode or disconnect the device.
5. Reload the local HTML.
6. Register equipment, check out two items, return one, and reload. Verify the remaining item is still assigned to the borrower. Save both items as a kit, then mark one for inspection at return and confirm the kit is blocked until inspection is cleared.
7. Confirm there is no failed external resource request and no console error.
8. Export the three CSVs and a JSON backup. Confirm the board name in their filenames and the outstanding item and history in their contents.
9. Cancel a restore without changing the active board. Restore the valid backup. Select another file before an earlier read finishes; check that the newer file wins.
10. Open Help while offline. Verify the actual build time in UTC, full MIT text, and return of keyboard focus after close.

For GitHub Pages, one initial request downloads the HTML. Clear the Network panel after the page has loaded, then test the complete app flow.


## Self-extracting variant

Open `dist/index.html` first and confirm that the browser favicon and upper-left application brand icon use the same artwork from `assets/favicon.svg`. Then open `dist/index.self-extract.html` directly, confirm that the loading screen text is readable, the same favicon as `dist/index.html` is visible, and the loading screen disappears. Repeat the same offline checks and verify that the browser console contains no decompression or CSP errors. `scripts/verify-self-extract.ps1` also enforces an ASCII-only loader and byte-for-byte restoration of the readable HTML.
