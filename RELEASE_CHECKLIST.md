# Loan Board Release Checklist

This checklist is the final regression matrix for Loan Board.

## Automated checks

- [ ] `scripts/check-powershell-syntax.ps1`
- [ ] `scripts/check-repository.ps1` (PowerShell and Node.js 18+)
- [ ] actual-source synthetic return regressions pass for source, root HTML, readable build, and decoded self-extract build
- [ ] readable standalone build generated
- [ ] self-extract build generated
- [ ] repository-root `loan-board.html` matches readable standalone
- [ ] CSP includes `connect-src 'none'`
- [ ] no external runtime script / stylesheet / module / frame URL
- [ ] canonical favicon and header icon match
- [ ] Cloudflare PR Preview returns HTTP 200

## Desktop — Japanese

- [ ] empty board state is understandable
- [ ] board name accepts long text without horizontal page overflow
- [ ] single equipment creation
- [ ] 20-item sequential batch creation
- [ ] duplicate generated item-code rejection
- [ ] borrower creation
- [ ] borrower creation during checkout
- [ ] multi-item checkout
- [ ] double checkout prevented
- [ ] outstanding board updates immediately
- [ ] partial return
- [ ] search partial-return items by name, category, and code in both languages
- [ ] search excludes other borrowers and available items
- [ ] zero search matches does not imply all loans were returned
- [ ] selected IDs survive search; hidden-selected count and Return total agree
- [ ] typing and checkbox changes preserve keyboard focus
- [ ] borrower change, cancel, successful return, Undo, reset, and restore clear search/selection
- [ ] full return
- [ ] outstanding 0 completion state
- [ ] checkout Undo
- [ ] return Undo
- [ ] History search
- [ ] History action filter
- [ ] History newest / oldest order
- [ ] equipment archive / restore
- [ ] checked-out equipment cannot be archived
- [ ] autosave status changes to saved
- [ ] reload restores the board
- [ ] JSON backup download
- [ ] reset confirmation
- [ ] JSON restore confirmation and full restore
- [ ] invalid JSON rejected without replacing current state
- [ ] Outstanding CSV
- [ ] History CSV
- [ ] Equipment CSV

## Desktop — English

- [ ] header / six section links / new-board registration shortcut
- [ ] Checkout / Return / History terminology
- [ ] empty and completion states
- [ ] dialogs
- [ ] autosave and error messages
- [ ] JSON backup / restore labels
- [ ] CSV labels and downloaded headers

## Mobile — 360px

- [ ] no horizontal page scroll
- [ ] header does not overlap page content
- [ ] operation navigation wraps to three columns
- [ ] anchor targets are not hidden under the sticky header
- [ ] summary cards fit
- [ ] checkout borrower search fits
- [ ] long borrower name wraps
- [ ] long equipment name wraps
- [ ] selected-item controls remain tappable
- [ ] small buttons meet the intended mobile touch target
- [ ] return borrower list fits
- [ ] partial-return item selection is usable
- [ ] search label, field, zero-match state, and hidden-selection summary fit at 320px / 360px
- [ ] History rows fit
- [ ] registration forms fit
- [ ] batch registration form fits
- [ ] archive / restore actions fit
- [ ] backup filename wraps
- [ ] Data actions fit
- [ ] CSV actions fit
- [ ] edit dialogs stay within viewport
- [ ] dialog body scrolls independently
- [ ] dialog actions remain visible
- [ ] Toast does not extend outside the viewport

## Minimum width — 320px

- [ ] no horizontal page scroll
- [ ] operation navigation wraps to two columns at the narrow breakpoint
- [ ] summary switches to one column where defined
- [ ] long translated labels wrap
- [ ] dialogs remain usable

## Long-content regression

Test with:
- 100-character board name
- 120-character equipment name
- 120-character borrower name
- 80-character category
- 80-character item code
- 500-character note
- long JSON backup filename

Verify:
- [ ] no page-level horizontal overflow
- [ ] cards and records wrap
- [ ] history wraps
- [ ] dialog title wraps
- [ ] selected backup filename wraps
- [ ] CSV export succeeds

## Persistence / failure cases

- [ ] localStorage unavailable: app remains usable and shows autosave unavailable
- [ ] malformed autosave: existing stored text is not overwritten automatically
- [ ] explicit reset recovers from malformed autosave state
- [ ] malformed backup JSON is rejected
- [ ] wrong backup format is rejected
- [ ] backup over 10 MiB is rejected
- [ ] restored references remain valid
- [ ] archived items remain archived after reload / restore
- [ ] outstanding loan state remains correct after reload / restore
- [ ] archived borrower with active loans remains visible and returnable after restore
- [ ] full return removes that borrower from outstanding views; Undo restores exact loan timestamps
- [ ] archived borrower stays archived and excluded from new checkout suggestions

## CSV safety

- [ ] UTF-8 BOM present
- [ ] CRLF line endings
- [ ] every cell quoted
- [ ] embedded double quotes escaped
- [ ] value beginning with `=SUM(1,1)` is protected
- [ ] value beginning with `+cmd` is protected
- [ ] value beginning with `-1+1` is protected
- [ ] value beginning with `@example` is protected
- [ ] empty outstanding list exports a header-only CSV

## Privacy / offline

- [ ] no user-data upload
- [ ] no runtime CDN
- [ ] no runtime API call
- [ ] no analytics / telemetry
- [ ] standalone opens directly
- [ ] self-extract variant works as intended
- [ ] normal lending workflow works without network access

## Release documentation

- [ ] `app.config.json` version
- [ ] version absent from header and desk; About and desktop footer use the app version
- [ ] APP_SPEC
- [ ] README Japanese
- [ ] README English
- [ ] CHANGELOG
- [ ] screenshots Japanese desktop
- [ ] screenshots English desktop
- [ ] smartphone screenshot
- [ ] favicon
- [ ] root standalone HTML
- [ ] release tag / release notes


## Safe board replacement and release

- [ ] Cancel a restore and a reset: current data and pending selections stay unchanged.
- [ ] Reject a storage write during restore and reset: no success notice, old data remains after reload.
- [ ] Select another backup while an earlier read is pending: only the latest file may be applied.
- [ ] Check first registration, ready for checkout, and returned states in both languages at 320px.
- [ ] Check About's build UTC and offline MIT text, and phone landscape with six reachable navigation links.
- [ ] After a version-increasing merge, verify tag SHA, downloadable Release files and live GitHub Pages as in [RELEASING](docs/RELEASING.md).

- [ ] Create a kit, select it with a keyboard, and verify exactly its available IDs are checked out.
- [ ] Verify a held, checked-out, archived or missing member blocks kit selection / submission.
- [ ] Return one flagged item and one normal item; verify the held item is not available or outstanding.
- [ ] Verify undo of a held return, clearing a hold, CSV statuses and backup/restoration.
- [ ] Reload and restore a schema-1 board, then save and restore schema 2.
