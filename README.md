# StudioOS

**StudioOS** is an offline, single-page HTML application that helps professional
photographers manage client projects from **inquiry to final delivery** — with no
installation, no login, no backend, and no internet required. Users simply open
`index.html`.

It is a local productivity app organized around one guided workflow:

> Inquiry → Discovery → Booking → Planning → Session → Editing → Delivery → Follow-up

It is **not** a CRM, **not** a SaaS, and **not** connected to any AI service.

## MVP modules

Dashboard · Projects · Workflow · Prompt Library · Resources · Settings

## Documentation

- **[Product Requirements Document (PRD)](docs/PRD.md)** — the frozen, authoritative
  specification of *what* the v1.0 product is (scope source of truth).
- **[UX & Implementation Specification](docs/UX-Spec.md)** — the design-to-engineering
  handoff describing *how* it is built: sitemap, every screen, component library,
  design system, user flows, local-storage architecture, and UX rules.

> Note: the UX spec merges the standalone Prompt Library into the **Workflow** module
> (5 top-level modules instead of 6) so prompts are contextual to the current stage.
> This is a navigation change only — no PRD scope is added or removed.

## Tech constraints

Vanilla HTML, CSS, and JavaScript. JSON for data interchange. No frameworks,
no build tools, no backend. Everything runs by opening `index.html`.
See the [Technical Constraints](docs/PRD.md#13-technical-constraints) section of
the PRD for details.
