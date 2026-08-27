---
name: POS responsive breakpoint intent
description: Why the POS keeps compact navigation on tablets and natural-height stacked content on phones.
---

Keep the compact bottom navigation through tablet widths, with full text navigation reserved for wide desktop screens. Every on-screen keyboard breakpoint must expose a submit action. Core workflows that remain stacked below the desktop breakpoint must retain outer vertical scrolling; only switch to constrained, independently scrollable panels when the layout becomes side by side. Dense tables and action strips may scroll horizontally inside their own containers.

**Why:** The five primary navigation labels plus account controls do not fit reliably around 820px. Fixed-height proportional or hidden-overflow panels can also make lower ticket details and payment actions unreachable on phone and tablet screens even when the document itself reports no horizontal overflow.

**How to apply:** When adding navigation items, keyboard layouts, or POS panels, verify reachable controls at phone, tablet, and desktop widths. Do not use hidden overflow to mask breakpoint crowding, and do not let stacked mobile panels share desktop flex-height ratios.