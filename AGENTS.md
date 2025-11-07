<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- senior-loop -->
# Clearvest
Clearvest is an India-focused financial-planning application for goals and scenarios, portfolios and manual holdings, instruments, investment comparison, order previews/orders, privacy requests, consent management, administrative gates, and assistant messages.

## Stack
Next.js, React, Prisma, Tailwind CSS, TypeScript, Zod, Vitest

## Run locally
```bash
npm install
cp -n .env.example .env   # then fill it in
npm run prisma:generate
npm run prisma:migrate
npm run prisma:seed
npm run dev
```

## Check your work
```bash
npm test
npm run lint
```
Check which database the tests use before running them, and never point them at data you want to keep.

## Layout
- `prisma/`
- `src/`: app, components, lib
- `tests/`: helpers

## Rules
- Before writing code, explain your plan in plain English and wait for my OK.
- Make small changes: one slice a user can do end to end, readable in about two minutes.
- Never delete or rewrite files I did not mention.
- No new libraries, and no changes to stored data shapes, without asking.
- If the same bug survives two fixes, stop and tell me what you learned so I can restart clean.
- Money and quantities are stored as integer minor units (`amount_paise`, `amountPaise`) and exact decimals (`fees`, `targetAmount`, `currentAmount`, `priceOrValue`). Keep each column's type and never do this math in floating point.
- In your summary, point me to every changed line that touches money, deletes or reshapes data, controls access, or sends data outside the app.

## Done means
Tests and typecheck pass where the project has them, and I have opened the page and seen it work.
