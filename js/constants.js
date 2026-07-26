/**
 * StudioOS — Domain Constants
 * ============================================================================
 * Frozen, application-wide domain vocabulary: workflow stages, project statuses
 * and types, prompt/resource categories, theme modes, route names, and the
 * event bus channel names. These mirror the frozen PRD/UX spec and must not be
 * changed without a spec change.
 *
 * Keep DATA here (enumerations/identifiers). Keep BEHAVIOR out (no logic).
 *
 * Public API (exports):
 *   StudioOS.constants — frozen constants object.
 *
 * @see docs/PRD.md — Appendix A (Data Model)
 * @see docs/UX-Spec.md §2 (Navigation), §3.1 (Stage colors), §11.4 (Taxonomy)
 */
(function (StudioOS) {
  'use strict';

  /**
   * The eight workflow stages, in pipeline order. `key` is the stable
   * identifier persisted in data; `name` is the display label; `order` drives
   * the stepper sequence. Stage identity colors are defined in CSS as
   * `--color-stage-{order}` (variables.css) and keyed by `order`.
   */
  const WORKFLOW_STAGES = [
    { key: 'inquiry', name: 'Inquiry', order: 1 },
    { key: 'discovery', name: 'Discovery', order: 2 },
    { key: 'booking', name: 'Booking', order: 3 },
    { key: 'planning', name: 'Planning', order: 4 },
    { key: 'session', name: 'Session', order: 5 },
    { key: 'editing', name: 'Editing', order: 6 },
    { key: 'delivery', name: 'Delivery', order: 7 },
    { key: 'followup', name: 'Follow-up', order: 8 },
  ].map(Object.freeze);

  /** Lifecycle status of a project (UX-Spec §11.4). */
  const PROJECT_STATUS = {
    ACTIVE: 'active',
    ARCHIVED: 'archived',
    COMPLETED: 'completed',
    CANCELLED: 'cancelled',
  };

  /** Project type taxonomy (PRD OQ-5 default fixed list + escape hatch). */
  const PROJECT_TYPES = [
    { key: 'wedding', name: 'Wedding' },
    { key: 'portrait', name: 'Portrait' },
    { key: 'brand', name: 'Brand' },
    { key: 'event', name: 'Event' },
    { key: 'other', name: 'Other' },
  ].map(Object.freeze);

  /** Prompt library categories (UX-Spec §4.11, §5.9). */
  const PROMPT_CATEGORIES = [
    { key: 'client-emails', name: 'Client Emails' },
    { key: 'discovery-questions', name: 'Discovery Questions' },
    { key: 'posing-direction', name: 'Posing & Direction' },
    { key: 'delivery-messages', name: 'Delivery Messages' },
    { key: 'social-marketing', name: 'Social & Marketing' },
  ].map(Object.freeze);

  /** Resource hub categories (UX-Spec §4.12, §5.11). */
  const RESOURCE_CATEGORIES = [
    { key: 'guides', name: 'Guides' },
    { key: 'checklists', name: 'Checklists' },
    { key: 'contracts', name: 'Contracts' },
    { key: 'pricing', name: 'Pricing' },
    { key: 'personal', name: 'Personal' },
  ].map(Object.freeze);

  /**
   * What a resource holds. Everything stays local: a `file` resource records
   * where a file lives (name, path, details) rather than storing the file, since
   * StudioOS has no filesystem access and does not store media (PRD NG9).
   */
  const RESOURCE_KINDS = [
    { key: 'text', name: 'Reference text' },
    { key: 'checklist', name: 'Checklist' },
    { key: 'link', name: 'Link' },
    { key: 'file', name: 'File reference' },
    { key: 'note', name: 'Note' },
  ].map(Object.freeze);

  /** Source of a prompt/resource: shipped with the app, or created by the user. */
  const CONTENT_SOURCE = {
    BUNDLED: 'bundled',
    USER: 'user',
  };

  /** Theme modes (UX-Spec §3.11). */
  const THEME = {
    SYSTEM: 'system',
    LIGHT: 'light',
    DARK: 'dark',
  };

  /**
   * Top-level route identifiers (the five modules). Hash-based routing is used
   * for file:// compatibility (see router.js). UX-Spec §2.
   */
  const ROUTES = {
    DASHBOARD: 'dashboard',
    PROJECTS: 'projects',
    WORKFLOW: 'workflow',
    RESOURCES: 'resources',
    SETTINGS: 'settings',
  };

  /**
   * Event bus channel names for the pub/sub layer used by later phases (data
   * changes, navigation, transient UI). Centralized here to avoid stringly
   * typed events scattered through the codebase.
   */
  const EVENTS = {
    APP_READY: 'app:ready',
    DATA_CHANGED: 'data:changed',
    DATA_HYDRATED: 'data:hydrated',
    ROUTE_CHANGED: 'route:changed',
    THEME_CHANGED: 'theme:changed',
    TOAST_SHOW: 'toast:show',
    MODAL_OPEN: 'modal:open',
    MODAL_CLOSE: 'modal:close',
  };

  StudioOS.constants = Object.freeze({
    WORKFLOW_STAGES,
    PROJECT_STATUS: Object.freeze(PROJECT_STATUS),
    PROJECT_TYPES,
    PROMPT_CATEGORIES,
    RESOURCE_CATEGORIES,
    RESOURCE_KINDS,
    CONTENT_SOURCE: Object.freeze(CONTENT_SOURCE),
    THEME: Object.freeze(THEME),
    ROUTES: Object.freeze(ROUTES),
    EVENTS: Object.freeze(EVENTS),
  });
})((window.StudioOS = window.StudioOS || {}));
