# StudioOS — Product Requirements Document

| | |
|---|---|
| **Product** | StudioOS |
| **Type** | Offline, single-page HTML application for professional photographers |
| **Document** | Product Requirements Document (PRD) |
| **Version** | 1.0 (Draft for engineering handoff) |
| **Status** | Ready for review |
| **Last updated** | 2026-07-24 |
| **Owner** | Product (PM) |
| **Reviewers** | Engineering, UX, Founder |
| **Distribution channels** | Etsy, Gumroad |
| **Price point** | $49–$79 (one-time purchase) |

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Goals](#2-goals)
3. [Non-Goals](#3-non-goals)
4. [Target Users](#4-target-users)
5. [Personas](#5-personas)
6. [User Stories](#6-user-stories)
7. [Core Features](#7-core-features)
8. [Functional Requirements](#8-functional-requirements)
9. [Non-Functional Requirements](#9-non-functional-requirements)
10. [Navigation](#10-navigation)
11. [Information Architecture](#11-information-architecture)
12. [User Flow](#12-user-flow)
13. [Technical Constraints](#13-technical-constraints)
14. [Success Metrics](#14-success-metrics)
15. [Acceptance Criteria](#15-acceptance-criteria)
16. [Future Roadmap](#16-future-roadmap)
17. [Risks](#17-risks)
18. [Open Questions](#18-open-questions)
19. [Appendix A — Data Model](#appendix-a--data-model)
20. [Appendix B — Glossary](#appendix-b--glossary)

---

## 1. Executive Summary

**StudioOS is a self-contained productivity application that helps professional photographers run every client project from first inquiry to final delivery and follow-up — entirely offline, with no accounts, no cloud, and no subscription.**

Photographers today stitch their business together from scattered tools: a Notion page for one client, a PDF checklist for another, a spreadsheet of shoot dates, an email folder, and a great deal of memory. Nothing connects, nothing is repeatable, and important steps — a contract, a gallery delivery, a review request — slip through the cracks. This costs photographers money, reputation, and time they would rather spend shooting.

StudioOS replaces that patchwork with a single, guided workflow. Every client engagement becomes a **Project** that moves through eight well-defined stages — Inquiry → Discovery → Booking → Planning → Session → Editing → Delivery → Follow-up. At each stage the photographer sees exactly what to do next, has the templates and prompts they need on hand, and never loses track of where a project stands.

StudioOS is delivered as a downloadable folder. The user unzips it and opens `index.html` in any modern browser. There is no installation, no login, no server, and no internet requirement. All data stays on the user's device. This is both the product's core promise (privacy, ownership, permanence) and its primary technical constraint (a single-page application built with HTML, CSS, and vanilla JavaScript, persisting data in the browser, with JSON as the interchange format).

The product is sold once, at a one-time price of $49–$79, through Etsy and Gumroad. It competes on craft: the clarity of Linear, the flexibility of Notion, and the speed of Raycast, purpose-built for a photographer's real workflow.

**This document is the authoritative specification for the v1.0 (MVP) release** and is written to be handed directly to an engineering team.

---

## 2. Goals

The MVP must deliver on the following product goals. Each is measurable and testable (see [Success Metrics](#14-success-metrics) and [Acceptance Criteria](#15-acceptance-criteria)).

| # | Goal | Rationale |
|---|------|-----------|
| G1 | **Give photographers one place to manage all client projects** from inquiry to follow-up. | Eliminates the scattered-tools problem that defines the target user's pain. |
| G2 | **Make the workflow guided and repeatable** — the user always knows the current stage and the next action. | Reduces dropped steps (missed contracts, late deliveries) and cognitive load. |
| G3 | **Run completely offline with zero setup.** Open `index.html` and it works. | Core promise and differentiator; removes friction and privacy concerns. |
| G4 | **Persist all user data locally and safely**, with full export/import for backup and portability. | No backend means the user owns their data and must be able to protect it. |
| G5 | **Ship reusable content out of the box** — starter templates, prompts, and checklists — so the app is valuable in the first five minutes. | Justifies the price and reduces time-to-value; prevents "empty app" abandonment. |
| G6 | **Feel fast, focused, and premium.** Keyboard-friendly, instant navigation, calm visual design. | The product is judged on craft; this is how it earns $49–$79 and good reviews. |
| G7 | **Be customizable enough to fit different photography businesses** without becoming a configuration burden. | Wedding, portrait, and brand photographers work differently; rigid workflows lose customers. |
| G8 | **Be trustworthy and durable** — data never silently lost, works years from now, no dependency that can break. | A one-time purchase must keep working long after the sale. |

---

## 3. Non-Goals

Explicitly out of scope for v1.0. These protect the product's focus and the engineering timeline.

| # | Non-Goal | Reason |
|---|----------|--------|
| NG1 | **Not a CRM.** No lead scoring, sales pipeline analytics, marketing automation, or contact-relationship graph. | StudioOS organizes *project workflow*, not sales/relationship management. |
| NG2 | **Not a SaaS.** No subscription, no hosted service, no multi-tenant infrastructure. | Business model is one-time purchase; product is local software. |
| NG3 | **Not connected to ChatGPT or any AI/LLM.** The "Prompt Library" is a library of reusable *written templates*, not AI generation. | Offline, no API, no external calls; avoids cost, dependency, and privacy exposure. |
| NG4 | **No backend, no API, no server-side logic.** | Runs from the local filesystem; nothing to host or maintain. |
| NG5 | **No login, accounts, or authentication.** | No backend to authenticate against; single-user, single-device by design. |
| NG6 | **No real-time collaboration or multi-user access.** | Single-device local app; sync/collaboration require infrastructure that violates NG2/NG4. |
| NG7 | **No built-in email, SMS, or messaging delivery.** Users copy templates and send from their own tools. | No API/network; StudioOS prepares content, the user sends it. |
| NG8 | **No payment processing, invoicing engine, or accounting.** | Out of scope for MVP; users track amounts as notes/fields only. |
| NG9 | **No image storage, editing, culling, or gallery hosting.** | StudioOS manages *workflow and information*, not media assets or delivery hosting. |
| NG10 | **No native mobile app and no installer.** | Delivered as HTML opened in a browser; native packaging is future roadmap. |
| NG11 | **No automatic cloud backup or sync.** | No backend; backup is user-initiated export. |
| NG12 | **No build step, package manager, or framework** (React, Vue, Angular, bundlers). | Must run by opening `index.html`; see [Technical Constraints](#13-technical-constraints). |

> Anything a stakeholder wants that is not in [Core Features](#7-core-features) or [Functional Requirements](#8-functional-requirements) should be evaluated against this list first and, if desired, routed to the [Future Roadmap](#16-future-roadmap).

---

## 4. Target Users

StudioOS is built for **independent, professional photographers who run their own client work** and want a repeatable system without paying a monthly SaaS fee or trusting their data to the cloud.

Primary segments:

- **Wedding photographers** — long project lifecycles, high-touch communication, complex deliverables, strong reliance on timelines and contracts.
- **Portrait & family photographers** — higher project volume, shorter cycles, repeatable sessions, frequent follow-up/rebooking.
- **Brand & commercial photographers** — fewer but larger projects, detailed planning and shot lists, deliverable-heavy, licensing considerations.
- **Freelance photographers** — mixed work types, need lightweight structure they can adapt per client.
- **Small studios (solo or very small teams)** — a single operator managing many concurrent projects who needs an at-a-glance overview.

Shared characteristics:

- Run their business themselves; wear every hat.
- Are creative-first and process-second; want structure that stays out of the way.
- Value privacy and ownership of client data.
- Are comfortable opening a file in a browser but are **not** developers.
- Are wary of recurring costs and tool sprawl.
- Work primarily on a laptop/desktop; may reference the app on a tablet.

Explicitly **not** targeted in v1.0: large studios with staff and role-based access, agencies coordinating many photographers, and non-photography creatives (though the workflow may generalize later — see Roadmap).

---

## 5. Personas

### Persona 1 — "Wedding Maya" (Primary)

| | |
|---|---|
| **Role** | Solo wedding & elopement photographer |
| **Experience** | 6 years full-time; ~25 weddings/year |
| **Tools today** | Notion (inconsistent), Google Sheets, email folders, sticky notes |
| **Tech comfort** | Medium — confident user, not technical |
| **Devices** | MacBook (primary), iPad (on shoot days) |
| **Goals** | Never miss a contract, deposit, or delivery deadline; give couples a polished, consistent experience; reclaim admin time. |
| **Frustrations** | Each wedding lives in a different place; she re-writes the same emails constantly; she's lost track of a gallery deadline before. |
| **What success looks like** | Opens StudioOS Monday morning and sees every couple's stage and next action in one view. |
| **Key modules** | Dashboard, Projects, Workflow, Prompt Library |

### Persona 2 — "Portrait Priya" (Primary)

| | |
|---|---|
| **Role** | Portrait & family photographer |
| **Experience** | 4 years; ~8–12 sessions/month |
| **Tools today** | Spreadsheet + memory |
| **Tech comfort** | Medium-low |
| **Devices** | Windows laptop |
| **Goals** | Process a high volume of short projects without dropping follow-ups; turn one-time clients into repeat bookings. |
| **Frustrations** | Volume means things fall through cracks; she forgets to ask for reviews and rebookings, leaving money on the table. |
| **What success looks like** | Every session runs the same checklist; the Follow-up stage reminds her to request reviews and offer rebooking. |
| **Key modules** | Projects, Workflow, Prompt Library, Dashboard |

### Persona 3 — "Brand Ben" (Secondary)

| | |
|---|---|
| **Role** | Brand & commercial photographer |
| **Experience** | 8 years; ~2–4 larger projects/month |
| **Tools today** | Notion + PDFs + email |
| **Tech comfort** | High |
| **Devices** | Desktop + external monitor |
| **Goals** | Nail detailed planning (shot lists, deliverables, licensing terms); present a professional, organized front to business clients. |
| **Frustrations** | Planning docs are scattered; deliverable lists get out of sync; wants structure but hates rigid tools. |
| **What success looks like** | Customizes the Planning and Delivery stages, stores his reference materials in Resources, and reuses his own templates. |
| **Key modules** | Workflow (customized), Resources, Projects, Settings |

### Persona 4 — "Freelance Fern" (Secondary)

| | |
|---|---|
| **Role** | Generalist freelance photographer |
| **Experience** | 3 years, mixed weddings/portraits/events |
| **Tech comfort** | Medium |
| **Devices** | Laptop |
| **Goals** | Lightweight structure adaptable to very different project types without heavy setup. |
| **Frustrations** | Most tools are either too heavy (CRMs) or too loose (blank notes). |
| **What success looks like** | Uses the default workflow for most jobs, tweaks it occasionally, and trusts that nothing is lost. |
| **Key modules** | Projects, Workflow, Dashboard, Settings |

---

## 6. User Stories

Stories are grouped by module and written in the standard format. IDs (`US-*`) are referenced by acceptance criteria. **MoSCoW** priority: **M**ust / **S**hould / **C**ould.

### 6.1 Onboarding & First Run

| ID | Story | Priority |
|----|-------|----------|
| US-01 | As a new user, I want the app to work the moment I open `index.html`, so that I don't have to install or configure anything. | M |
| US-02 | As a new user, I want to see example/starter content (templates, prompts, a sample project), so that I understand the app immediately and get value fast. | M |
| US-03 | As a new user, I want to enter my studio name and basic details once, so that the app feels like mine and can personalize templates. | S |
| US-04 | As a new user, I want a brief, dismissible explanation of the workflow, so that I understand the eight stages without reading a manual. | S |

### 6.2 Dashboard

| ID | Story | Priority |
|----|-------|----------|
| US-05 | As a photographer, I want an at-a-glance overview of all active projects and their current stage, so that I know the state of my business in seconds. | M |
| US-06 | As a photographer, I want to see what needs attention (upcoming key dates, overdue tasks), so that nothing slips through the cracks. | M |
| US-07 | As a photographer, I want to jump directly from the dashboard to any project, so that I can act on what I see. | M |
| US-08 | As a photographer, I want to see simple counts (projects per stage, active vs. completed), so that I understand my workload. | S |

### 6.3 Projects

| ID | Story | Priority |
|----|-------|----------|
| US-09 | As a photographer, I want to create a new project for a client inquiry, so that I can start tracking it. | M |
| US-10 | As a photographer, I want to record client and project details (name, contact, type, date, location, notes), so that everything about the job lives in one place. | M |
| US-11 | As a photographer, I want to see and edit a project's full detail view, so that I can manage it over time. | M |
| US-12 | As a photographer, I want to search and filter my projects (by name, stage, type, date), so that I can find any job quickly. | M |
| US-13 | As a photographer, I want to advance a project to the next workflow stage, so that its status stays accurate. | M |
| US-14 | As a photographer, I want to archive or delete completed/cancelled projects, so that my active list stays clean. | S |
| US-15 | As a photographer, I want to record key dates (session date, delivery deadline), so that I can be reminded of them on the dashboard. | M |
| US-16 | As a photographer, I want to track deliverables and amounts as fields/notes, so that I remember what was promised. | S |

### 6.4 Workflow

| ID | Story | Priority |
|----|-------|----------|
| US-17 | As a photographer, I want each project to carry a checklist of tasks per stage, so that I know exactly what to do. | M |
| US-18 | As a photographer, I want to check off tasks and see stage progress, so that I can track completion. | M |
| US-19 | As a photographer, I want relevant templates/prompts surfaced for the current stage, so that I don't have to hunt for them. | S |
| US-20 | As a photographer, I want to customize the default stage checklists, so that the workflow matches how I actually work. | S |
| US-21 | As a photographer, I want to rename or reorder workflow stages, so that the system fits my business (Brand Ben). | C |
| US-22 | As a photographer, I want to add ad-hoc tasks to a project, so that I can capture one-off to-dos. | S |

### 6.5 Prompt Library

| ID | Story | Priority |
|----|-------|----------|
| US-23 | As a photographer, I want a library of reusable written templates (client emails, questionnaires, posing/direction prompts, delivery messages, social captions), so that I stop rewriting the same text. | M |
| US-24 | As a photographer, I want to browse prompts by category and search them, so that I find the right one fast. | M |
| US-25 | As a photographer, I want to copy a prompt to my clipboard in one click, so that I can paste it into my email/tool. | M |
| US-26 | As a photographer, I want to add, edit, and delete my own prompts, so that the library reflects my voice. | M |
| US-27 | As a photographer, I want to favorite prompts, so that my most-used ones are one click away. | S |
| US-28 | As a photographer, I want template placeholders (e.g., client name, session date) filled from a project's data when I copy, so that templates are personalized instantly. | C |

### 6.6 Resources

| ID | Story | Priority |
|----|-------|----------|
| US-29 | As a photographer, I want a reference hub of guides, checklists, and my own materials, so that I have everything in one place. | M |
| US-30 | As a photographer, I want to add my own resource entries (title, description, category, link or note), so that I can keep reference material handy. | S |
| US-31 | As a photographer, I want to search and filter resources, so that I can find them quickly. | S |

### 6.7 Settings & Data

| ID | Story | Priority |
|----|-------|----------|
| US-32 | As a photographer, I want to export all my data to a file, so that I can back it up. | M |
| US-33 | As a photographer, I want to import a previously exported file, so that I can restore or move to a new device. | M |
| US-34 | As a photographer, I want to edit my studio profile and preferences, so that the app is personalized. | S |
| US-35 | As a photographer, I want to switch between light and dark appearance, so that it's comfortable to use. | S |
| US-36 | As a photographer, I want to reset the app to a clean state, so that I can start over if needed. | C |
| US-37 | As a photographer, I want a clear warning before any destructive action (delete, reset, overwrite on import), so that I don't lose data by accident. | M |

### 6.8 Global / Cross-Cutting

| ID | Story | Priority |
|----|-------|----------|
| US-38 | As a photographer, I want to move between modules instantly via a persistent navigation, so that the app feels fast. | M |
| US-39 | As a keyboard-first user, I want to search and navigate without the mouse, so that I work quickly (Raycast-like). | S |
| US-40 | As a photographer, I want my data to persist automatically between sessions, so that I never lose work. | M |

---

## 7. Core Features

The MVP consists of **six modules** plus the underlying **guided workflow engine** and **local data layer**. Nothing beyond these is in scope for v1.0.

### 7.1 Dashboard
The home screen and daily starting point. Provides an at-a-glance overview of the business: active projects grouped/summarized by stage, items needing attention (upcoming key dates, overdue tasks), simple counts, and quick entry points to create a project or jump into any project.

### 7.2 Projects
The system of record for every client engagement. A **Project** holds all client and job information, its current workflow stage and status, key dates, deliverables, notes, and its per-stage task checklists. Users create, view, edit, search, filter, advance, archive, and delete projects here.

### 7.3 Workflow
The guided engine that gives StudioOS its spine. Defines the eight stages and their default task checklists. Drives each project's progression, shows stage progress, surfaces relevant prompts/resources for the current stage, and is customizable (edit checklists; rename/reorder stages).

**The eight stages:**

| # | Stage | Purpose | Representative default tasks |
|---|-------|---------|------------------------------|
| 1 | **Inquiry** | Capture and respond to a new lead. | Log inquiry details & source · Send inquiry reply · Note budget/date fit |
| 2 | **Discovery** | Understand the client's needs and vision. | Schedule discovery call · Send discovery questionnaire · Capture vision/mood notes |
| 3 | **Booking** | Convert the lead into a confirmed job. | Send proposal · Send/confirm contract · Record retainer/deposit · Hold the date |
| 4 | **Planning** | Prepare everything for a successful session. | Build shot list · Confirm timeline & logistics · Scout/confirm location · Send client prep guide |
| 5 | **Session** | Execute the shoot. | Pack & check gear · Confirm day-of details · Shoot · Back up cards · Log on-site notes |
| 6 | **Editing** | Produce the finished images. | Cull selects · Edit · Prepare proofs · Handle revisions |
| 7 | **Delivery** | Deliver the final product to the client. | Deliver gallery/files · Send delivery message · Offer prints/add-ons |
| 8 | **Follow-up** | Close the loop and grow the relationship. | Request review/testimonial · Ask for referrals · Offer rebooking/anniversary |

> Default tasks are **seed content**, fully editable by the user (US-20). Stages are the fixed backbone of v1.0; renaming/reordering is a "Could" (US-21).

### 7.4 Prompt Library
A curated, searchable library of **reusable written templates** — not AI generation (see NG3). Content is organized into categories (e.g., Client Emails, Discovery Questions, Posing & Direction, Delivery Messages, Social & Marketing). Ships seeded with professionally written starter prompts and is fully user-extensible. Users browse, search, favorite, copy-to-clipboard, and (optionally) auto-fill placeholders from a project's data.

### 7.5 Resources
A reference hub combining **bundled reference material** (workflow best-practice guides, checklists) with **user-added entries** (title, description, category, and either a link/URL or a text note). Searchable and filterable. This is where a photographer keeps the reference material they want within arm's reach.

### 7.6 Settings
Configuration and data management: studio profile (name, contact, logo/initials, personalization tokens), appearance (light/dark), workflow customization entry points, and **data management** — export (backup), import (restore), and reset — plus about/version/license information.

### 7.7 Cross-cutting: Guided Workflow Engine & Local Data Layer
- **Workflow engine:** the shared logic that binds Projects and Workflow — stage definitions, task templates, progression rules, and progress calculation.
- **Local data layer:** automatic persistence of all user data on-device, with JSON as the export/import interchange format. This is the foundation of G3/G4 and is specified in [Technical Constraints](#13-technical-constraints) and [Appendix A](#appendix-a--data-model).

---

## 8. Functional Requirements

Requirements are numbered (`FR-*`) and traceable to user stories. Priority: **M/S/C** (Must/Should/Could).

### 8.1 Application Shell & Onboarding

| ID | Requirement | Priority | Stories |
|----|-------------|----------|---------|
| FR-1 | The application MUST load and be fully functional by opening `index.html` in a modern browser with no network connection, no server, and no build step. | M | US-01 |
| FR-2 | On first run (no existing local data), the app MUST seed starter content: default workflow stages + task templates, a starter Prompt Library, starter Resources, and a sample project. | M | US-02 |
| FR-3 | The app MUST provide a brief, dismissible first-run explanation of the eight-stage workflow. | S | US-04 |
| FR-4 | The app MUST let the user set a studio profile (studio name, contact details, logo/initials) that personalizes the UI and template placeholders. | S | US-03, US-34 |
| FR-5 | The app MUST render as a single-page application: navigating between modules updates the main view without a full page reload. | M | US-38 |

### 8.2 Dashboard

| ID | Requirement | Priority | Stories |
|----|-------------|----------|---------|
| FR-6 | The Dashboard MUST display all active projects with their current stage and next key date. | M | US-05 |
| FR-7 | The Dashboard MUST surface an "attention" area listing upcoming key dates and overdue tasks, ordered by urgency. | M | US-06 |
| FR-8 | The Dashboard MUST display summary counts (e.g., projects per stage, active vs. completed). | S | US-08 |
| FR-9 | Each dashboard item MUST link directly to the relevant project detail view. | M | US-07 |
| FR-10 | The Dashboard MUST provide a primary "New Project" action. | M | US-09 |

### 8.3 Projects

| ID | Requirement | Priority | Stories |
|----|-------------|----------|---------|
| FR-11 | Users MUST be able to create a project, capturing at minimum a project name/title. | M | US-09 |
| FR-12 | A project MUST support these fields: client name, client contact (email/phone), project type, session date, delivery deadline, location, budget/amount, deliverables, current stage, status, notes, and timestamps. | M | US-10, US-15, US-16 |
| FR-13 | Users MUST be able to view a full project detail view showing all fields, current stage, and the stage checklists. | M | US-11 |
| FR-14 | Users MUST be able to edit any project field, with changes persisted automatically. | M | US-11, US-40 |
| FR-15 | Users MUST be able to list all projects and search by name/client and filter by stage, type, and status. | M | US-12 |
| FR-16 | Users MUST be able to advance a project to the next stage (and move it back), updating its status. | M | US-13 |
| FR-17 | Users MUST be able to archive and delete projects, with a confirmation step for deletion. | S | US-14, US-37 |
| FR-18 | Key dates recorded on a project MUST feed the Dashboard attention area (FR-7). | M | US-06, US-15 |

### 8.4 Workflow

| ID | Requirement | Priority | Stories |
|----|-------------|----------|---------|
| FR-19 | The system MUST define the eight stages (§7.3) with default task checklists as seed content. | M | US-17 |
| FR-20 | Each project MUST carry its own instance of the stage checklists; checking/unchecking a task on one project MUST NOT affect others. | M | US-17, US-18 |
| FR-21 | Users MUST be able to mark tasks complete/incomplete and see per-stage completion progress. | M | US-18 |
| FR-22 | The Workflow/Project view MUST surface Prompt Library items and Resources relevant to the current stage. | S | US-19 |
| FR-23 | Users MUST be able to edit default stage checklists (add/edit/remove/reorder tasks) via Settings/Workflow, affecting templates for newly created projects. | S | US-20, US-22 |
| FR-24 | Users MUST be able to add ad-hoc tasks to an individual project without changing the global template. | S | US-22 |
| FR-25 | Users SHOULD be able to rename and reorder stages globally. | C | US-21 |

### 8.5 Prompt Library

| ID | Requirement | Priority | Stories |
|----|-------------|----------|---------|
| FR-26 | The Prompt Library MUST ship with seeded categories and starter prompts covering the eight-stage workflow. | M | US-23 |
| FR-27 | Users MUST be able to browse prompts by category and perform a text search across titles and bodies. | M | US-24 |
| FR-28 | Users MUST be able to copy a prompt body to the clipboard in a single action, with visible confirmation. | M | US-25 |
| FR-29 | Users MUST be able to create, edit, and delete their own prompts (title, category, body). | M | US-26 |
| FR-30 | Users SHOULD be able to mark prompts as favorites and filter to favorites. | S | US-27 |
| FR-31 | Prompt bodies SHOULD support placeholder tokens (e.g., `{{clientName}}`, `{{sessionDate}}`, `{{studioName}}`) that are substituted from a project/profile when copied in a project context. | C | US-28 |

### 8.6 Resources

| ID | Requirement | Priority | Stories |
|----|-------------|----------|---------|
| FR-32 | Resources MUST ship with bundled reference entries (guides/checklists) organized by category. | M | US-29 |
| FR-33 | Users MUST be able to add, edit, and delete resource entries (title, description, category, and a link/URL or text note). | S | US-30 |
| FR-34 | Users MUST be able to search and filter resources by text and category. | S | US-31 |

### 8.7 Settings & Data Management

| ID | Requirement | Priority | Stories |
|----|-------------|----------|---------|
| FR-35 | Users MUST be able to export all application data to a single JSON file (download), including a schema version. | M | US-32 |
| FR-36 | Users MUST be able to import a previously exported JSON file to restore data, with validation and an explicit choice between merge and replace, and a confirmation warning. | M | US-33, US-37 |
| FR-37 | The app MUST persist all user data locally and automatically, surviving page reloads and browser restarts. | M | US-40 |
| FR-38 | Users MUST be able to edit the studio profile and preferences. | S | US-34 |
| FR-39 | Users SHOULD be able to toggle light/dark appearance, with the choice persisted. | S | US-35 |
| FR-40 | Users SHOULD be able to reset the app to a clean seeded state, behind a confirmation warning. | C | US-36, US-37 |
| FR-41 | All destructive actions (delete, reset, replace-on-import) MUST require explicit confirmation. | M | US-37 |
| FR-42 | Settings MUST display app version and license/ownership information. | S | — |

### 8.8 Global / Cross-Cutting

| ID | Requirement | Priority | Stories |
|----|-------------|----------|---------|
| FR-43 | A persistent primary navigation MUST provide access to all six modules from anywhere in the app. | M | US-38 |
| FR-44 | The app SHOULD provide a keyboard-accessible global search / command entry to jump to modules and projects. | S | US-39 |
| FR-45 | The app MUST NOT make any network request at runtime (no external fonts, scripts, analytics, or API calls). | M | G3, NG4 |
| FR-46 | The app SHOULD warn the user when local storage is near capacity or when persistence is unavailable (e.g., private-browsing restrictions). | S | G4 |

---

## 9. Non-Functional Requirements

| ID | Category | Requirement |
|----|----------|-------------|
| NFR-1 | **Offline** | The app MUST function with no network access at any point. No runtime dependency may require the internet (FR-45). |
| NFR-2 | **Zero install** | No installation, build step, package manager, or server. The only user action to run the app is opening `index.html`. |
| NFR-3 | **Performance — load** | Initial load and first meaningful render MUST complete in < 2 seconds on a typical 5-year-old laptop. |
| NFR-4 | **Performance — interaction** | Navigation between modules and common actions (open project, check task, copy prompt) MUST feel instant (< 100 ms perceived). |
| NFR-5 | **Scale** | The app MUST remain responsive with at least 200 projects and 500 prompts/resources without noticeable lag. |
| NFR-6 | **Data durability** | User data MUST persist automatically and MUST NOT be lost on reload, navigation, or browser restart. Destructive actions require confirmation (FR-41). |
| NFR-7 | **Data portability** | Export/import uses human-readable JSON with a version field, enabling backup, migration, and forward-compatible upgrades. |
| NFR-8 | **Privacy** | No telemetry, tracking, or external calls. All data stays on the user's device. This is a marketed guarantee. |
| NFR-9 | **Browser support** | MUST work in current versions of Chrome, Edge, Firefox, and Safari (desktop). A documented minimum-version baseline MUST be established. |
| NFR-10 | **Responsive design** | Layout MUST be usable on desktop and tablet widths (≥ 768px). Phone width is best-effort, not a v1.0 target. |
| NFR-11 | **Accessibility** | Target WCAG 2.1 AA basics: keyboard operability of all primary actions, visible focus states, sufficient color contrast, and semantic structure/labels. |
| NFR-12 | **Visual quality** | Cohesive, calm, premium design system (typography scale, spacing, color, states) consistent with a $49–$79 product; light and dark themes. |
| NFR-13 | **Maintainability** | Code organized into clear modules (rendering, data/state, workflow logic, seed content) with no framework lock-in; readable vanilla JS. |
| NFR-14 | **Resilience** | Corrupt or partial local data MUST NOT crash the app; it MUST fail gracefully (recover, or offer reset) and never wipe data silently. |
| NFR-15 | **Portability of delivery** | The entire product ships as a single folder/zip that runs identically after being copied anywhere on the user's disk. |
| NFR-16 | **Longevity** | No dependency that can expire, be deprecated remotely, or require a license check. The app MUST keep working years after purchase, offline. |
| NFR-17 | **Localization-ready (deferred)** | v1.0 ships in English; user-facing strings SHOULD be centralized to ease future localization (roadmap). |

---

## 10. Navigation

### 10.1 Model

StudioOS uses a **persistent left sidebar** for primary module navigation, a **top bar** for context and global actions, and a **main content area** that swaps per module. This mirrors the fast, focused feel of Linear/Notion.

```
┌───────────────────────────────────────────────────────────────┐
│  Top bar:  [Studio name]        [ Global search ]     [ + New ] │
├────────────┬──────────────────────────────────────────────────┤
│  SIDEBAR   │  MAIN CONTENT AREA                                 │
│            │                                                    │
│  ● Dashboard                                                    │
│  ● Projects │   (module view renders here)                      │
│  ● Workflow │                                                    │
│  ● Prompts  │                                                    │
│  ● Resources│                                                    │
│  ● Settings │                                                    │
│            │                                                    │
└────────────┴──────────────────────────────────────────────────┘
```

### 10.2 Primary navigation (sidebar)

1. **Dashboard** — default landing view
2. **Projects** — list + detail
3. **Workflow** — stage/task templates & customization
4. **Prompt Library** — browse/search prompts
5. **Resources** — reference hub
6. **Settings** — profile, appearance, data management

### 10.3 Top bar

- **Studio identity** (name/logo) — from Settings.
- **Global search / command entry** (FR-44) — jump to any project or module; keyboard-invokable (Raycast-like).
- **Primary action** — "New Project" (context-aware; may offer "New Prompt" inside the Prompt Library, etc.).

### 10.4 Secondary navigation

- **Projects → Project detail**: back to list, stage advancer, tabbed or sectioned layout (Overview · Workflow/Tasks · Notes).
- **Breadcrumbs / back affordance** on all detail views.
- **In-module filters/tabs**: category tabs (Prompts, Resources), stage/status filters (Projects).

### 10.5 Navigation principles

- Six items maximum in the primary nav — no nested menus in v1.0.
- Current location always visible (active state).
- No dead ends: every list item is actionable; every detail view has a clear way back.
- Keyboard-first: all primary destinations reachable without a mouse (NFR-11).

---

## 11. Information Architecture

### 11.1 Module map

```mermaid
graph TD
  A[StudioOS] --> D[Dashboard]
  A --> P[Projects]
  A --> W[Workflow]
  A --> L[Prompt Library]
  A --> R[Resources]
  A --> S[Settings]

  P --> P1[Project List]
  P --> P2[Project Detail]
  P2 --> P2a[Overview & Fields]
  P2 --> P2b[Stage Tasks / Checklist]
  P2 --> P2c[Notes]

  W --> W1[Stage Definitions]
  W --> W2[Default Task Templates]

  L --> L1[Categories]
  L --> L2[Prompt Detail / Edit]

  R --> R1[Bundled Guides]
  R --> R2[User Resources]

  S --> S1[Studio Profile]
  S --> S2[Appearance]
  S --> S3[Workflow Customization]
  S --> S4[Data: Export / Import / Reset]
  S --> S5[About / Version / License]
```

### 11.2 Core entities

The domain is small and centered on the **Project**. Full field-level schema is in [Appendix A](#appendix-a--data-model).

- **Project** — a single client engagement; the primary entity. Owns its stage, status, fields, key dates, notes, and task instances.
- **Task** — a checklist item belonging to a project's stage (instantiated from a template).
- **Stage** — one of the eight workflow phases; defines default task templates.
- **Prompt** — a reusable text template with a category and (optional) favorite flag.
- **Resource** — a reference entry (bundled or user-added) with a category and link/note.
- **Studio Profile / Settings** — single record: identity, preferences, appearance.
- **App Data envelope** — the top-level container that is exported/imported, carrying a schema `version`.

### 11.3 Relationships

```mermaid
erDiagram
  STUDIO_PROFILE ||--o{ PROJECT : owns
  PROJECT ||--o{ TASK : contains
  STAGE ||--o{ TASK_TEMPLATE : defines
  PROJECT }o--|| STAGE : "currently in"
  PROMPT }o--o{ STAGE : "relevant to (optional)"
  RESOURCE }o--o{ STAGE : "relevant to (optional)"
```

### 11.4 Content taxonomy

- **Projects** classified by **type** (wedding, portrait, brand, event, other), **stage** (8), and **status** (active, archived, completed, cancelled).
- **Prompts** classified by **category** (Client Emails, Discovery Questions, Posing & Direction, Delivery Messages, Social & Marketing) and optionally tagged to a stage.
- **Resources** classified by **category** (Guides, Checklists, Contracts/Templates, Pricing, Personal) and by source (bundled vs. user).

### 11.5 State & persistence

- All entities live in a single in-memory application state, hydrated from local storage on load and written back on change (FR-37).
- The **App Data envelope** is the unit of export/import (FR-35/36).
- Seed content is applied only when no local data exists (FR-2), so upgrades and imports never overwrite user data silently (NFR-6).

---

## 12. User Flow

### 12.1 Primary flow — project lifecycle (happy path)

```mermaid
flowchart LR
  START([New inquiry arrives]) --> C[Create Project]
  C --> I[Inquiry]
  I --> D[Discovery]
  D --> B[Booking]
  B --> P[Planning]
  P --> SE[Session]
  SE --> E[Editing]
  E --> DE[Delivery]
  DE --> F[Follow-up]
  F --> DONE([Mark Completed / Archive])

  I -.->|complete stage tasks| I
  D -.->|complete stage tasks| D
  B -.->|complete stage tasks| B
```

At every stage the user: (1) sees the stage checklist, (2) works the tasks, (3) uses surfaced prompts/resources, then (4) advances to the next stage. The Dashboard reflects progress throughout.

### 12.2 First-run flow

```mermaid
flowchart TD
  O[User opens index.html] --> Q{Existing local data?}
  Q -- No --> SEED[Seed starter content + sample project]
  SEED --> WELCOME[Show dismissible workflow intro]
  WELCOME --> DASH[Land on Dashboard]
  Q -- Yes --> HYDRATE[Load saved data]
  HYDRATE --> DASH
```

### 12.3 Create-and-work-a-project flow

```mermaid
flowchart TD
  N[Click + New Project] --> FRM[Enter name + optional details]
  FRM --> SAVE[Project created in Inquiry stage]
  SAVE --> DET[Open Project detail]
  DET --> TASKS[Work stage checklist]
  TASKS --> PROMPT[Copy relevant prompt to email client]
  PROMPT --> ADV{Stage tasks done?}
  ADV -- Yes --> NEXT[Advance to next stage]
  ADV -- No --> TASKS
  NEXT --> DET
```

### 12.4 Backup / restore flow

```mermaid
flowchart TD
  S[Settings → Data] --> EXP[Export → download JSON backup]
  S --> IMP[Import → choose JSON file]
  IMP --> VAL{Valid & version supported?}
  VAL -- No --> ERR[Show error, no changes made]
  VAL -- Yes --> MODE{Merge or Replace?}
  MODE -- Replace --> WARN[Confirm overwrite]
  WARN --> APPLY[Restore data]
  MODE -- Merge --> APPLY
  APPLY --> DASH[Return to Dashboard]
```

### 12.5 Edge & error flows (must be designed)

- **Persistence unavailable** (private browsing / storage disabled): warn clearly and recommend frequent export (FR-46).
- **Storage near capacity:** warn and suggest export/cleanup (FR-46).
- **Corrupt local data on load:** fail gracefully; offer restore-from-export or reset without silent data loss (NFR-14).
- **Import of incompatible/older schema:** attempt safe migration by version; if impossible, refuse with a clear message (NFR-7).
- **Delete/reset:** always gated by confirmation (FR-41).

---

## 13. Technical Constraints

These are hard constraints for v1.0. They shape the architecture and must be respected by engineering.

### 13.1 Platform & stack (mandatory)

| Constraint | Detail |
|-----------|--------|
| **Delivery** | A single folder/zip. The user opens `index.html`; the app runs from the local filesystem (`file://`) or any static host. |
| **Architecture** | Single-page application (SPA) with client-side view switching; no full-page reloads between modules. |
| **Languages** | HTML, CSS, and **vanilla JavaScript** only. |
| **No frameworks** | No React, Vue, Angular, Svelte, jQuery, or similar. |
| **No build tools** | No bundlers, transpilers, package managers, or compile step. Source ships as-is and runs as-is. |
| **No backend / API / server** | No server-side code, no runtime API calls, no external services. |
| **Data format** | JSON is the interchange format for seed content and export/import. |
| **Offline** | Zero network requests at runtime (FR-45). All assets (fonts, icons, styles, scripts) bundled locally. |

### 13.2 Data persistence architecture (critical design note)

Because the app runs from `file://` with no backend, persistence and seed-loading require deliberate design:

1. **User data persistence.** User-created data (projects, tasks, custom prompts/resources, settings) MUST persist in the browser's local storage mechanism (`localStorage` for simplicity, or `IndexedDB` if capacity/scale demands — see NFR-5). Data is hydrated on load and written on change (FR-37).
   - *Constraint:* browser storage is **origin/path-scoped**. Data saved from one location may not be visible if the folder is moved or opened via a different path. This MUST be documented for users, and **export/import is the supported portability mechanism** (FR-35/36), not reliance on browser storage moving with the files.

2. **Seed content loading.** Loading JSON seed files via `fetch()`/`XMLHttpRequest` is **blocked by browsers under the `file://` protocol** (CORS/`file` origin restrictions). Therefore seed content (default stages/tasks, starter prompts, resources, sample project) MUST be delivered in a way that does **not** require fetching from disk at runtime — e.g., embedded as JavaScript data assigned to a namespaced global, loaded via `<script>` tags. Engineering MUST NOT depend on `fetch('./data.json')` from `file://`.
   - *Rationale:* this is the single most common way a "just open index.html" app breaks in testing. It is called out here so it is designed correctly from day one.

3. **Export/import.** Export produces a downloadable `.json` file (via a Blob + object URL). Import reads a user-selected file via the File API (`<input type="file">` + `FileReader`) — this **is** permitted under `file://`. This is the sanctioned backup/restore/migration path (FR-35/36, NFR-7).

### 13.3 Distribution & licensing constraints

- **One-time purchase**, delivered as a download on Etsy/Gumroad. No license server, no activation, no phone-home (NFR-16). Licensing is honor-based; anti-piracy is out of scope.
- **Updates** are delivered as new downloadable versions. The export/import + schema `version` field (NFR-7) enables users to carry their data forward across versions.
- **No external assets:** all fonts and icons must be bundled/self-hosted or system-based to preserve NFR-1/FR-45.

### 13.4 Non-constraints (clarifications)

- The app MAY use modern standard browser APIs (Clipboard API, File API, Blob/URL, `localStorage`/`IndexedDB`, `matchMedia` for theme) provided they work offline and within the supported browser baseline (NFR-9).
- The app MAY be opened from a static web host as well as `file://`; behavior must be equivalent.

---

## 14. Success Metrics

> **Measurement reality (important):** StudioOS has **no backend and no telemetry (NFR-8)**, so most metrics **cannot be measured automatically**. This section separates **(A) commercial/market signals** the team *can* observe from the sales channels, from **(B) product/behavioral targets** that define success but are only measurable via voluntary user feedback or future opt-in. This honesty is intentional — do not design telemetry into v1.0.

### 14.1 (A) Commercial signals — observable via Etsy/Gumroad & support

| Metric | Target (first 6 months) | Source |
|--------|------------------------|--------|
| Refund rate | < 5% | Etsy/Gumroad |
| Average rating | ≥ 4.6 / 5 | Etsy/Gumroad reviews |
| Review sentiment: "easy to use / works offline / saves time" recurring themes | Dominant positive themes | Manual review reading |
| Support tickets per 100 sales | < 8 | Support inbox |
| "Doesn't open / doesn't save" tickets | < 1% of sales | Support inbox |
| Repeat/word-of-mouth indicators (referrals, bundle interest) | Positive/growing | Channel + outreach |

### 14.2 (B) Product/behavioral targets — success definition (measured via voluntary feedback)

| North-star intent | Target behavior | How it would be assessed |
|-------------------|-----------------|--------------------------|
| Time-to-value | User creates their first real project within the first session | User interviews / voluntary surveys |
| Core loop adoption | Users run projects through multiple stages (not just create-and-abandon) | Interviews; optional self-reported |
| Retention of habit | Users return to the app across multiple weeks | Interviews / survey |
| Template value | Prompt Library is used regularly (copy actions) | Interviews / survey |
| Trust in data | Users successfully export/import at least once | Interviews / survey |

### 14.3 Guardrail metrics

| Guardrail | Threshold |
|-----------|-----------|
| Data-loss reports | ~0 (any report is P0) |
| Load failure on supported browsers | 0% |
| Runtime network requests | 0 (verified in QA, FR-45) |

> **Roadmap note:** a strictly **opt-in, local-only** "usage summary the user can choose to share" could later make (B) measurable without violating NFR-8. Out of scope for v1.0.

---

## 15. Acceptance Criteria

Acceptance criteria are written as testable **Given/When/Then** statements grouped by area. A feature is "done" only when its criteria pass in all supported browsers (NFR-9). IDs map to functional requirements.

### 15.1 Offline & first run

- **AC-1 (FR-1):** *Given* a machine with networking disabled, *when* the user opens `index.html`, *then* the full app loads and is interactive with no errors and no network requests.
- **AC-2 (FR-2):** *Given* a fresh environment with no saved data, *when* the app first loads, *then* default stages/tasks, starter prompts, starter resources, and a sample project are present.
- **AC-3 (FR-45):** *Given* the app is running, *when* network activity is inspected, *then* zero external requests are observed during any user action.

### 15.2 Projects & workflow

- **AC-4 (FR-11/12):** *Given* the Projects module, *when* the user creates a project with a name, *then* it is saved, appears in the list, and opens to a detail view starting in the **Inquiry** stage.
- **AC-5 (FR-14/37):** *Given* an open project, *when* the user edits a field and reloads the page, *then* the change persists.
- **AC-6 (FR-16):** *Given* a project in a stage, *when* the user advances it, *then* the current stage and status update and are reflected on the Dashboard.
- **AC-7 (FR-20/21):** *Given* two projects, *when* the user checks a task on one, *then* the other project's identical task is unaffected, and per-stage progress updates on the edited project.
- **AC-8 (FR-15):** *Given* many projects, *when* the user searches by client name and filters by stage, *then* only matching projects are shown.
- **AC-9 (FR-7/18):** *Given* a project with an upcoming delivery deadline, *when* the user opens the Dashboard, *then* that deadline appears in the attention area ordered by urgency.

### 15.3 Prompt Library

- **AC-10 (FR-27/28):** *Given* the Prompt Library, *when* the user searches and clicks copy on a prompt, *then* the prompt body is on the clipboard and a confirmation is shown.
- **AC-11 (FR-29):** *Given* the Prompt Library, *when* the user creates, edits, then deletes a custom prompt, *then* each change persists across reload.
- **AC-12 (FR-31, if implemented):** *Given* a prompt with `{{clientName}}` opened in a project context, *when* copied, *then* the token is replaced with that project's client name.

### 15.4 Resources

- **AC-13 (FR-32/33/34):** *Given* the Resources module, *when* the user adds a resource and searches for it, *then* it appears; bundled guides are present on first run.

### 15.5 Data management

- **AC-14 (FR-35):** *Given* existing data, *when* the user exports, *then* a `.json` file downloads containing all data and a `version` field.
- **AC-15 (FR-36):** *Given* an exported file, *when* the user imports it with "replace" after confirming, *then* the app state matches the exported data.
- **AC-16 (FR-36/NFR-7):** *Given* an invalid or unsupported file, *when* the user imports it, *then* the app shows a clear error and makes no changes.
- **AC-17 (FR-41):** *Given* any delete/reset/replace action, *when* triggered, *then* an explicit confirmation is required before it proceeds.
- **AC-18 (NFR-14):** *Given* deliberately corrupted local data, *when* the app loads, *then* it does not crash and offers recovery/reset without silently discarding recoverable data.

### 15.6 Quality bars

- **AC-19 (NFR-3/4):** Load < 2s and common interactions feel instant on the reference low-end laptop.
- **AC-20 (NFR-5):** With 200 projects and 500 prompts/resources, list rendering, search, and navigation remain responsive.
- **AC-21 (NFR-9/10):** All acceptance criteria pass on current Chrome, Edge, Firefox, and Safari at desktop and tablet (≥768px) widths.
- **AC-22 (NFR-11):** All primary actions are reachable and operable by keyboard with visible focus states; core text meets AA contrast.
- **AC-23 (NFR-12/FR-39):** Light and dark themes are visually complete and consistent; theme choice persists.

### 15.7 Release Definition of Done

The v1.0 build is releasable when: all **Must** requirements pass their acceptance criteria in all supported browsers; guardrail metrics (§14.3) are green; export→import round-trips losslessly; the app runs identically from `file://` after the folder is copied to a new location; and a fresh download produces the seeded first-run experience.

---

## 16. Future Roadmap

Post-MVP, sequenced by value and by respect for the offline/no-backend constraints. Nothing here is committed for v1.0.

### Near-term (v1.1–v1.2) — polish & depth within constraints
- **Stage rename/reorder** promoted from "Could" to shipped (US-21).
- **Placeholder token engine** fully productized across the Prompt Library (FR-31).
- **PDF/print export** of a project brief, shot list, or client prep guide (offline, client-side).
- **Duplicate-as-template**: clone a completed project (and its checklists) to start a similar one fast.
- **Simple reminders view**: an aggregated "this week" agenda derived from key dates.
- **Localization** of UI strings (NFR-17).

### Mid-term (v2) — power & personalization
- **Workflow presets by photography type** (wedding vs. portrait vs. brand) as selectable starting templates.
- **Custom fields** on projects.
- **Basic financial summary** (amounts already captured) — non-accounting, read-only rollups.
- **Tagging & saved views** for projects.
- **Optional, self-hosted static deployment guide** (host on the user's own space) — still no backend.

### Longer-term (exploratory) — only if it preserves the core promise
- **Native desktop packaging** (e.g., a wrapper) for an installable experience while remaining offline.
- **Opt-in, local-only "shareable usage summary"** to make behavioral metrics measurable without telemetry (see §14).
- **Companion mobile-optimized view**.
- **Client-facing export pages** (static, generated locally) for prep guides/galleries links.
- **Marketplace of downloadable prompt/resource packs** (sold separately) to extend the library.

> Each roadmap item must be re-tested against the [Non-Goals](#3-non-goals) and [Technical Constraints](#13-technical-constraints) before it enters a release.

---

## 17. Risks

| ID | Risk | Impact | Likelihood | Mitigation |
|----|------|--------|-----------|------------|
| R1 | **`fetch()` of seed JSON fails on `file://`**, breaking first run. | High | High (if not designed for) | Embed seed data as JS globals via `<script>`; never fetch from `file://` (§13.2). Test from `file://` early. |
| R2 | **Browser storage is path/origin-scoped**; moving the folder appears to "lose" data. | High | Medium | Document clearly; make export/import the supported portability path; prompt periodic backups; consider a first-run tip. |
| R3 | **Data loss** from cleared browser data, private browsing, or storage limits. | High | Medium | Auto-persist + prominent, easy export; warn when persistence unavailable/near-full (FR-46); never a silent wipe (NFR-14). |
| R4 | **Perceived value too low for $49–$79** if the app feels like a static template. | High | Medium | Rich seeded content, premium design (NFR-12), genuine workflow engine, smooth UX; strong listing screenshots/demo. |
| R5 | **Scope creep toward CRM/SaaS features** dilutes focus and timeline. | Medium | Medium | Enforce Non-Goals; route requests to Roadmap; PM gatekeeps. |
| R6 | **Cross-browser inconsistencies** (Clipboard/File APIs, storage behavior) on Safari/Firefox. | Medium | Medium | Establish browser baseline (NFR-9); test matrix in QA; graceful fallbacks. |
| R7 | **Users expect AI ("prompts") to generate text.** | Medium | Medium | Clear naming/copy: "reusable templates," not AI; set expectations in listing and in-app. |
| R8 | **Support burden** from non-technical users ("won't open," "lost data"). | Medium | Medium | Bundled quick-start guide, in-app help, robust first-run, backup nudges; low support target (§14). |
| R9 | **Piracy / redistribution** of an unprotected local app. | Medium | Medium | Accept as a cost of the offline model; compete on updates, brand, and content packs rather than DRM. |
| R10 | **Accessibility gaps** hurt reviews and exclude users. | Low-Med | Medium | Build AA basics in from the start (NFR-11); include in Definition of Done. |
| R11 | **Single large `index.html`/state file** becomes unmaintainable. | Low | Medium | Modular file structure and clear state layer (NFR-13) even without a bundler. |
| R12 | **Long-term browser API drift** breaks the app years later. | Low | Low | Use stable, widely supported standards only; avoid experimental APIs (NFR-16). |

---

## 18. Open Questions

Decisions needed from stakeholders before or during build. Owner and a recommended default are noted where useful.

| ID | Question | Owner | Recommended default (if undecided) |
|----|----------|-------|-----------------------------------|
| OQ-1 | Persistence engine: `localStorage` (simple, ~5MB) vs. `IndexedDB` (scalable) for v1.0? | Eng | Start with `localStorage`; abstract the storage layer so `IndexedDB` can replace it if scale (NFR-5) demands. |
| OQ-2 | Are workflow **stages fixed** in v1.0 (rename/reorder deferred to v1.1), or is stage customization a launch requirement? | PM | Fixed stages in v1.0; editable checklists yes; rename/reorder in v1.1 (matches US-21 = Could). |
| OQ-3 | Exact **first-run seed content** — how many starter prompts/resources, and their copy? Who writes them? | PM/Content | Curate ~20–30 professional prompts across 5 categories + ~8 resources; content owner to draft. |
| OQ-4 | **Placeholder tokens** (FR-31/US-28): in v1.0 or deferred? | PM | Defer to v1.1 unless cheap; ensure prompt data model can support tokens later. |
| OQ-5 | Project **type taxonomy** — fixed list vs. free text? | PM/UX | Fixed list (wedding, portrait, brand, event, other) with an "other + label" escape. |
| OQ-6 | Import behavior default — **merge vs. replace**, and how to handle ID collisions? | Eng/PM | Offer explicit choice; default to replace with confirmation; define deterministic merge rules for IDs. |
| OQ-7 | **Minimum browser versions** to officially support? | Eng | Latest 2 versions of Chrome/Edge/Firefox/Safari; publish the baseline. |
| OQ-8 | **Phone (<768px)** support — best-effort or explicitly unsupported in v1.0? | UX/PM | Best-effort, not a v1.0 acceptance target (NFR-10). |
| OQ-9 | **Command palette / global search** (FR-44) — v1.0 Should, or trim to simple search? | PM | Ship a keyboard-invokable global search; full command palette can grow later. |
| OQ-10 | **Sample project** — keep it after onboarding or auto-remove on first real project? | UX | Keep, clearly labeled "Sample," with easy delete; never mix into real counts confusingly. |
| OQ-11 | **Update/migration story** across purchased versions — what's the user's supported upgrade path? | PM/Eng | Export from old → import into new; schema `version` drives migration (NFR-7). Document it. |
| OQ-12 | **Branding & theming** — how much studio branding (logo, accent color) in v1.0? | UX/PM | Studio name + initials/logo + light/dark; custom accent color optional/roadmap. |
| OQ-13 | **Licensing text / EULA** to include with the download? | Founder/Legal | Include a simple personal-use license and a plain-language privacy statement (all-local). |

---

## Appendix A — Data Model

Field-level reference for engineering. Types are logical (implementation may vary). All records carry stable IDs and timestamps. This is the shape of the exported **App Data envelope**.

### A.1 App Data envelope (export/import unit)

| Field | Type | Notes |
|-------|------|-------|
| `version` | string | Schema version (semantic), drives migration (NFR-7). |
| `exportedAt` | ISO datetime | When the export was produced. |
| `studioProfile` | object | See A.2. |
| `settings` | object | Appearance, preferences. |
| `stages` | array | Stage definitions + default task templates (A.5). |
| `projects` | array | All projects (A.3). |
| `prompts` | array | All prompts, bundled + user (A.6). |
| `resources` | array | All resources, bundled + user (A.7). |

### A.2 Studio Profile

| Field | Type | Notes |
|-------|------|-------|
| `studioName` | string | Personalizes UI and tokens. |
| `contactEmail` | string | Optional. |
| `contactPhone` | string | Optional. |
| `logoOrInitials` | string | Text initials or embedded image reference. |

### A.3 Project

| Field | Type | Notes |
|-------|------|-------|
| `id` | string | Stable unique ID. |
| `title` | string | Project/job name (required). |
| `clientName` | string | |
| `clientEmail` | string | Optional. |
| `clientPhone` | string | Optional. |
| `type` | enum | wedding / portrait / brand / event / other. |
| `sessionDate` | date | Optional key date. |
| `deliveryDeadline` | date | Optional key date; feeds Dashboard. |
| `location` | string | Optional. |
| `amount` | number/string | Budget/quoted amount (tracking only, NG8). |
| `deliverables` | string/array | What's promised. |
| `currentStage` | enum | One of the 8 stages. |
| `status` | enum | active / archived / completed / cancelled. |
| `tasks` | array | Task instances (A.4). |
| `notes` | string | Freeform. |
| `createdAt` | ISO datetime | |
| `updatedAt` | ISO datetime | |

### A.4 Task (project-scoped instance)

| Field | Type | Notes |
|-------|------|-------|
| `id` | string | |
| `stage` | enum | Owning stage. |
| `label` | string | Task text. |
| `done` | boolean | Completion state. |
| `custom` | boolean | True if user-added ad-hoc (FR-24). |
| `order` | number | Display order. |

### A.5 Stage (definition + default template)

| Field | Type | Notes |
|-------|------|-------|
| `key` | enum | inquiry … followup. |
| `name` | string | Display name (rename = v1.1). |
| `order` | number | 1–8. |
| `defaultTasks` | array | Template task labels seeded into new projects (FR-19/23). |

### A.6 Prompt

| Field | Type | Notes |
|-------|------|-------|
| `id` | string | |
| `title` | string | |
| `category` | enum | Client Emails / Discovery Questions / Posing & Direction / Delivery Messages / Social & Marketing. |
| `body` | string | Template text; may contain `{{tokens}}` (FR-31). |
| `stageKey` | enum? | Optional relevance to a stage (FR-22). |
| `favorite` | boolean | FR-30. |
| `source` | enum | bundled / user. |

### A.7 Resource

| Field | Type | Notes |
|-------|------|-------|
| `id` | string | |
| `title` | string | |
| `description` | string | |
| `category` | enum | Guides / Checklists / Contracts / Pricing / Personal. |
| `link` | string? | URL or local reference (optional). |
| `note` | string? | Text content (optional). |
| `source` | enum | bundled / user. |

### A.8 Settings

| Field | Type | Notes |
|-------|------|-------|
| `theme` | enum | light / dark / system. |
| `onboardingDismissed` | boolean | First-run intro state. |
| `preferences` | object | Reserved for future preferences. |

---

## Appendix B — Glossary

| Term | Definition |
|------|-----------|
| **Project** | A single client engagement tracked from inquiry to follow-up; the core entity. |
| **Stage** | One of the eight fixed phases of the guided workflow. |
| **Task** | A checklist item within a project's stage. |
| **Prompt** | A reusable **written template** (not AI-generated); e.g., an email or questionnaire. |
| **Resource** | A reference entry — a bundled guide/checklist or a user-added link/note. |
| **Seed content** | Default data applied on first run to make the app immediately useful. |
| **App Data envelope** | The single JSON object exported/imported for backup and migration. |
| **Offline-first** | The app requires and makes zero network calls at runtime. |
| **SPA** | Single-page application: one HTML page, client-side view switching. |

---

*End of document — StudioOS PRD v1.0.*
