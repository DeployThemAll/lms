# Our LMS Core Changes

This is our copy (fork) of [frappe/lms](https://github.com/frappe/lms). It differs
from the official LMS in **3 files only**, adding two capabilities:

1. **Plugins can talk to the open lesson editor** (insert blocks programmatically).
2. **Pasting a video URL into a lesson turns it into an embedded player.**

These changes exist because the official maintainers declined to add a plugin
hook (see [PR #2489](https://github.com/frappe/lms/pull/2489)), and our plugin
apps (`bunny_lms`, `stream_lms`, `lms_audio_materials`, `lms_pdf_materials`,
`lms_stream_mirrors`, `lms_mirrors_assignments`) all require editor access.

**When updating core from upstream, these 3 files must be checked and the
changes re-applied if lost.**

---

## 1. `frontend/src/pages/LessonForm.vue` — the plugin door

When the lesson editor opens, expose both EditorJS instances on `window` so
plugin scripts (loaded as separate apps) can reach them. Clean up when the
page closes so plugins never grab a dead editor.

```js
// in onMounted()
editor.value = renderEditor('content')
window.__lmsEditor = editor.value
instructorEditor.value = renderEditor('instructor-notes')
window.__lmsInstructorEditor = instructorEditor.value

// in onBeforeUnmount()
window.__lmsEditor = null
window.__lmsInstructorEditor = null
```

**Why:** production Vue 3 builds strip component internals, so without this
there is no way for an external script to reach the editor. Plugins use it to
call `editor.blocks.insert()` — e.g. bunny_lms inserts a video embed block
right where the author is typing after an upload finishes.

**Security note:** this does not create an XSS vulnerability. It is only
reachable by scripts already running on the page, which already have full
page access. See PR #2489 discussion.

## 2. `frontend/src/utils/markdownParser.js` — paste URL → embed

- `_resolveEmbedService()` matches a URL against the configured embed services
  and builds full embed data (`service`, `source`, `embed`, dimensions).
- `_parsePastedEmbedBlocks()` detects pasted URL-only lines and converts them
  to embed blocks (bails out on mixed text+URL pastes).
- Appends an empty markdown block after embeds so the author keeps typing.
- Fallback insert+delete conversion for tools without `conversionConfig`.

Provider-neutral: it reads the same `embed.config.services` registry the
EditorJS embed tool uses — new providers added there (or by a plugin) work
automatically.

Tests: `frontend/src/tests/markdownParser.test.js`.

## 3. `frontend/src/utils/index.js` — wiring + tool registration hook

Two things in `getEditorTools()`:

- Passes the embed service registry into the markdown block config
  (`embedServices`) — required by change #2 so the paste handler knows which
  URLs are embeddable.
- Merges plugin-registered editor tools:
  `window.LmsEditorBridge?.getExtraTools?.()` (or legacy
  `window.__lmsExtraEditorTools`). Used by `lms_mirrors_assignments` to
  register custom block types.

---

## Deploying to the test server

Everything is automated by `deploy.sh` (server `root@194.145.208.70`,
site `test.egyptianmimo.com`, docker container `frappe-test-backend`):

```bash
./deploy.sh core     # sync these files, rebuild frontend, clear cache, restart
```

The frontend change only takes effect after `bench build --app lms`
(deploy.sh does this automatically).

## Git remotes

- `fork` = https://github.com/DeployThemAll/lms.git — **our repo, push here**
- `origin` = https://github.com/frappe/lms.git — official upstream, pull only
