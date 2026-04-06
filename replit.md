# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Zanix AI Features Implemented

### Frontend (zanix-web)
- **Hero font**: Exo 2 (900 italic) for "The AI Agent That Actually Ships"
- **Stats font**: Space Grotesk (700, tabular-nums) for animated counters
- **Language Switcher**: 6 languages (en/ar/fr/es/de/pt) fully functional, RTL for Arabic
- **Streaming UI**: `StreamingText` component types out new agent responses character-by-character with cursor blink
- **Action Confirmation**: `ActionConfirmDialog` component with low/medium/high risk levels, `actionConfirm` state
- **Ultra-smooth scroll**: `scroll-behavior: smooth` global

### Backend (api-server)
- **Context Compression**: `src/agent/memory/context-compressor.ts` — auto-compresses conversation history when >8000 estimated tokens using GPT-4o-mini
- **Hybrid Search**: `src/agent/memory/hybrid-search.ts` — keyword + semantic (Jaccard) scoring with configurable weights
- **Task Checkpoints**: `src/agent/autopilot/task-checkpoint.ts` — in-memory checkpoint save/resume, dynamic max-iterations based on goal complexity (8–30)

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
