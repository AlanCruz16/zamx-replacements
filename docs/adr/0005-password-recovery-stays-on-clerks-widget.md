# ADR-0005 — Password recovery stays on Clerk's prebuilt widget; multi-factor stays off

**Status:** accepted (2026-12-01)

## Context

Tickets 20 and 21 of `usable-on-a-phone` replaced Clerk's prebuilt `<SignIn />` and `<SignUp />`
with forms this app draws, on Clerk's headless hooks. One screen was deliberately left on the
widget: `/sign-in/recuperar` (`CLERK_WIDGET_PATH` in `src/lib/sign-in-flow.ts`). It handles:

- password recovery ("¿Olvidaste tu contraseña?"), with the emailed reset code and the new-password
  step;
- any second factor other than the emailed new-device code (an authenticator, SMS, backup codes);
- pending session tasks (`tasks/…`), such as a forced password change.

Ticket 22 had to choose between keeping that widget or writing recovery here. Ticket 19 measured
the cost of keeping it (`docs/deployment.md`, "Every screen pays for Clerk's UI"). While any prebuilt
component is left, `<ClerkProvider>` prefetches about 882 KB of `@clerk/ui` on **every** screen, not
only this one. `prefetchUI={false}` is all-or-nothing, so it cannot be scoped to one route.

## Decision

**Recovery stays on Clerk's widget, at `/sign-in/recuperar`. Multi-factor is not in scope for this
deployment.**

- A Customer reaches recovery once at most. Real-phone testing on 2026-12-01, after tickets 20 and
  21, showed the app performing well. The 882 KB comes from Clerk's CDN at a versioned URL, so the
  browser caches it after the first visit.
- Recovery is a credential-handling flow. Getting it subtly wrong is a security bug, not a layout
  bug. Clerk's widget already handles the reset code, the new password, and every second factor and
  session task, and it keeps doing so if Clerk changes them.
- Multi-factor is off on the Clerk instance and stays off. If someone turns it on, the widget
  already handles it, so nothing here breaks. That is one more reason not to hand-write these steps.

## Consequences

- **This is not an unfinished migration.** Two auth screens are ours and one is Clerk's on purpose.
  Do not "finish" it without revisiting this ADR.
- Ticket 24 (`prefetchUI={false}`) is not done: it would leave this route with nothing to render.
  The 882 KB base stays on every screen. That is accepted.
- The unlayered `.cl-rootBox input` rule in `src/app/globals.css` stays. It keeps iOS from zooming
  into the widget's inputs on this screen.
- The recovery screen keeps Clerk's look, styled through `appearance` to sit close to the rest.
- Revisit if first-visit load time on a phone becomes a measured problem, or if Clerk's widget stops
  working inside this app. Then write recovery on the headless hooks, decide what second factors
  and session tasks do without the widget, and do ticket 24.
