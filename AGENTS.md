# Money MM Engineering Rules

- Preserve exact integer money semantics and keep finance logic independent of React.
- Authenticate on the server, derive identity from session, validate inputs, verify ownership, and rely on RLS as defense in depth.
- Never expose secrets, store editable balances, count transfers/reservations as expenses, or let AI write without explicit confirmation.
- Treat English and Myanmar Unicode, mobile widths from 320px, dark mode, accessibility, and Asia/Yangon boundaries as release requirements.
- Keep docs and `docs/PROJECT_STATUS.md` synchronized. Report only tests actually run. Do not deploy or enable billing without authorization.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
