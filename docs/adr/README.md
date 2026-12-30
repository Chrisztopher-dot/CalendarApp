# Architecture Decision Records (ADRs)

This directory documents the key architectural, security, and performance decisions made in **Loom**. Each ADR is kept concise (~1 page) and records the context, decision, alternatives considered, and resulting trade-offs.

## Format

Each record follows four sections:

1. **Context** — The problem, constraints, and forces at play.
2. **Decision** — What we chose and the concrete technical design.
3. **Alternatives Considered** — Realistic options evaluated and why they were not chosen.
4. **Trade-offs & Consequences** — Positive outcomes, accepted limitations, and operational follow-ups.

## Index

| ADR | Title | Status | Focus |
| :--- | :--- | :--- | :--- |
| [0001](0001-local-first-indexeddb-and-encrypted-backups.md) | Local-First IndexedDB Storage & AES-GCM-256 Backups | Accepted | Privacy, storage migration (`lifeatlas_db` → `loom_db`), Web Crypto |
| [0002](0002-deterministic-quick-capture-parser.md) | Deterministic Local Quick Capture Parser | Accepted | Zero-latency UX, privacy, cost, multilingual parsing |
| [0003](0003-ssrf-hardened-ics-proxy.md) | SSRF-Hardened `/api/ics-proxy` Sidecar | Accepted | Threat modeling, DNS/IPv4/IPv6 validation, streaming caps |
| [0004](0004-byok-ai-context-scoping-and-hitl.md) | BYOK AI Context Scoping & Human-in-the-Loop Actions | Accepted | Prompt-injection defense, token budgeting, isolated key storage |
