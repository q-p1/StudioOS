/**
 * StudioOS — Component Showcase (DEVELOPMENT ONLY)
 * ============================================================================
 * A hidden internal gallery that renders every component and its states, for
 * development and visual QA. It is NOT part of the product.
 *
 * Activation: open the app with `?components` in the URL, e.g.
 *   index.html?components
 * A query parameter is used rather than a hash because the hash belongs to the
 * router (see isRequested below).
 *
 * Loaded LAST. When activated it replaces the (already-mounted) shell in #app
 * with the showcase and lazy-loads its own stylesheet — so nothing here affects
 * the normal product experience.
 *
 * Public API: StudioOS.showcase.isRequested() / render(root)
 */
(function (StudioOS) {
  'use strict';

  const { dom } = StudioOS;
  const C = StudioOS.components;

  /**
   * Opened with `index.html?components` only.
   *
   * The `#components` form was retired in Phase 9: the router now owns the URL
   * fragment, and it rewrites anything it does not recognise to the default
   * route before this file runs. A query parameter sits outside the router's
   * namespace, so it cannot be clobbered.
   */
  function isRequested() {
    return /(^|[?&])components($|[=&])/.test(window.location.search);
  }

  function injectStyles() {
    if (document.getElementById('showcase-styles')) return;
    const link = dom.el('link', {
      id: 'showcase-styles',
      rel: 'stylesheet',
      href: 'css/showcase.css',
    });
    document.head.appendChild(link);
  }

  /* --- Small layout helpers ------------------------------------------------ */
  function specimen(label, node) {
    return dom.el('div', { class: 'showcase__specimen' }, [
      node,
      dom.el('span', { class: 'showcase__label', text: label }),
    ]);
  }
  function row(nodes) {
    return dom.el('div', { class: 'showcase__row' }, nodes);
  }
  function section(title, description, content) {
    return dom.el('section', { class: 'showcase__section' }, [
      dom.el('h2', { class: 'showcase__title', text: title }),
      description ? dom.el('p', { class: 'showcase__desc', text: description }) : null,
      content,
    ]);
  }

  /* --- Component demos ----------------------------------------------------- */
  function buttonsSection() {
    const variants = row([
      specimen('primary', C.Button.create({ label: 'Primary', variant: 'primary' })),
      specimen('secondary', C.Button.create({ label: 'Secondary', variant: 'secondary' })),
      specimen('ghost', C.Button.create({ label: 'Ghost', variant: 'ghost' })),
      specimen('destructive', C.Button.create({ label: 'Delete', variant: 'destructive' })),
    ]);
    const sizes = row([
      specimen('sm', C.Button.create({ label: 'Small', size: 'sm' })),
      specimen('md', C.Button.create({ label: 'Medium', size: 'md' })),
      specimen('lg', C.Button.create({ label: 'Large', size: 'lg' })),
      specimen('with icon', C.Button.create({ label: 'New', icon: 'plus' })),
    ]);
    const states = row([
      specimen('disabled', C.Button.create({ label: 'Disabled', disabled: true })),
      specimen('loading', C.Button.create({ label: 'Saving', loading: true })),
      specimen('secondary disabled', C.Button.create({ label: 'Disabled', variant: 'secondary', disabled: true })),
    ]);
    return section(
      'Button',
      'Variants, sizes and states. Hover / active / focus are live interaction states.',
      dom.el('div', { class: 'showcase__stack' }, [variants, sizes, states])
    );
  }

  function iconButtonsSection() {
    return section(
      'Icon Button',
      'Icon-only buttons require an aria-label.',
      row([
        specimen('default', C.IconButton.create({ icon: 'settings', ariaLabel: 'Settings' })),
        specimen('ghost', C.IconButton.create({ icon: 'help', ariaLabel: 'Help', variant: 'ghost' })),
        specimen('circular', C.IconButton.create({ icon: 'plus', ariaLabel: 'Add', variant: 'circular' })),
        specimen('sm', C.IconButton.create({ icon: 'search', ariaLabel: 'Search', size: 'sm' })),
        specimen('lg', C.IconButton.create({ icon: 'search', ariaLabel: 'Search', size: 'lg' })),
        specimen('disabled', C.IconButton.create({ icon: 'close', ariaLabel: 'Close', disabled: true })),
      ])
    );
  }

  function inputsSection() {
    return section(
      'Input',
      'Label, placeholder, helper text, error, disabled and required.',
      row([
        specimen('basic', C.Input.create({ label: 'Studio name', placeholder: 'Aperture Studio' })),
        specimen('helper', C.Input.create({ label: 'Email', placeholder: 'you@studio.com', helperText: "We'll never share this." })),
        specimen('error', C.Input.create({ label: 'Email', value: 'not-an-email', errorMessage: 'Enter a valid email address.' })),
        specimen('required', C.Input.create({ label: 'Client name', placeholder: 'Required', required: true })),
        specimen('disabled', C.Input.create({ label: 'Locked', value: 'Read only', disabled: true })),
      ])
    );
  }

  function searchSection() {
    return section(
      'Search Input',
      'Visual only — no search behavior.',
      row([
        specimen('default', C.SearchInput.create({ placeholder: 'Search projects' })),
        specimen('disabled', C.SearchInput.create({ placeholder: 'Search', disabled: true })),
      ])
    );
  }

  function cardsSection() {
    const body = (t) => dom.el('div', {}, [
      dom.el('p', { class: 'showcase__cardtitle', text: t }),
      dom.el('p', { class: 'showcase__carddesc', text: 'A surface container built from tokens.' }),
    ]);
    return section(
      'Card',
      'Default, elevated and interactive (keyboard-operable).',
      row([
        specimen('default', C.Card.create({ children: body('Default') })),
        specimen('elevated', C.Card.create({ variant: 'elevated', children: body('Elevated') })),
        specimen('interactive', C.Card.create({
          variant: 'interactive',
          ariaLabel: 'Interactive card',
          children: body('Interactive'),
          onClick: () => C.Toast.show({ variant: 'info', title: 'Card activated' }),
        })),
      ])
    );
  }

  function badgesSection() {
    return section(
      'Badge',
      'Semantic status pills.',
      row([
        specimen('neutral', C.Badge.create({ label: 'Draft', variant: 'neutral' })),
        specimen('success', C.Badge.create({ label: 'Delivered', variant: 'success' })),
        specimen('warning', C.Badge.create({ label: 'Due soon', variant: 'warning' })),
        specimen('error', C.Badge.create({ label: 'Overdue', variant: 'error' })),
        specimen('info', C.Badge.create({ label: 'Info', variant: 'info' })),
        specimen('with dot', C.Badge.create({ label: 'Active', variant: 'success', dot: true })),
        specimen('with icon', C.Badge.create({ label: 'Done', variant: 'success', icon: 'check' })),
      ])
    );
  }

  function checkboxSection() {
    return section(
      'Checkbox',
      'Native input with a custom box.',
      row([
        specimen('unchecked', C.Checkbox.create({ label: 'Send prep guide' })),
        specimen('checked', C.Checkbox.create({ label: 'Contract signed', checked: true })),
        specimen('disabled', C.Checkbox.create({ label: 'Disabled', disabled: true })),
        specimen('disabled checked', C.Checkbox.create({ label: 'Disabled', checked: true, disabled: true })),
      ])
    );
  }

  function progressSection() {
    const live = C.ProgressBar.create({ value: 40, showValue: true, label: 'Editing progress' });
    const advance = C.Button.create({
      label: 'Advance',
      variant: 'secondary',
      size: 'sm',
      onClick: () => {
        const next = (Number(live.querySelector('.progress__track').getAttribute('aria-valuenow')) + 20);
        live.setValue(next > 100 ? 0 : next);
      },
    });
    return section(
      'Progress Bar',
      'Determinate, with animated width transitions.',
      dom.el('div', { class: 'showcase__stack' }, [
        row([
          specimen('0%', C.ProgressBar.create({ value: 0 })),
          specimen('50%', C.ProgressBar.create({ value: 50 })),
          specimen('100%', C.ProgressBar.create({ value: 100 })),
        ]),
        row([specimen('interactive', dom.el('div', { class: 'showcase__progresslive' }, [live, advance]))]),
      ])
    );
  }

  function emptyStateSection() {
    return section(
      'Empty State',
      'Configurable icon, title, description and action slot.',
      C.Card.create({
        children: C.EmptyState.create({
          icon: 'projects',
          title: 'No items yet',
          description: 'This reusable empty state accepts any icon, copy and action.',
          action: C.Button.create({ label: 'Create item', variant: 'primary', icon: 'plus' }),
        }),
      })
    );
  }

  function tabsSection() {
    const panel = (text) =>
      dom.el('p', { class: 'showcase__carddesc', text });
    return section(
      'Tabs',
      'Arrow keys move between tabs; panels are built the first time they are shown.',
      C.Tabs.create({
        ariaLabel: 'Example sections',
        tabs: [
          { id: 'one', label: 'Overview', icon: 'dashboard', panel: () => panel('First panel.') },
          { id: 'two', label: 'Details', icon: 'note', panel: () => panel('Second panel.') },
          { id: 'three', label: 'History', icon: 'clock', panel: () => panel('Third panel.') },
        ],
      })
    );
  }

  function dividerSection() {
    const vertical = dom.el('div', { class: 'showcase__inline' }, [
      dom.el('span', { text: 'Left' }),
      C.Divider.create({ orientation: 'vertical' }),
      dom.el('span', { text: 'Right' }),
    ]);
    return section(
      'Divider',
      'Horizontal, labelled and vertical.',
      dom.el('div', { class: 'showcase__stack' }, [
        C.Divider.create({ orientation: 'horizontal' }),
        C.Divider.create({ orientation: 'horizontal', label: 'OR' }),
        vertical,
      ])
    );
  }

  function tooltipSection(pendingTooltips) {
    const top = C.Button.create({ label: 'Hover / focus me', variant: 'secondary' });
    const right = C.IconButton.create({ icon: 'info', ariaLabel: 'Info' });
    pendingTooltips.push([top, { text: 'Tooltip on top', placement: 'top' }]);
    pendingTooltips.push([right, { text: 'Tooltip on the right', placement: 'right' }]);
    return section(
      'Tooltip',
      'Shows on hover and keyboard focus; Escape dismisses.',
      row([specimen('top', top), specimen('right', right)])
    );
  }

  function toastSection() {
    const mk = (variant, title, message) =>
      C.Button.create({
        label: variant,
        variant: 'secondary',
        size: 'sm',
        onClick: () => C.Toast.show({ variant, title, message }),
      });
    return section(
      'Toast',
      'Bottom-right, fade + upward motion, auto-dismiss (pauses on hover).',
      row([
        specimen('success', mk('success', 'Saved', 'Your changes were saved.')),
        specimen('error', mk('error', 'Something went wrong', 'Could not save. Try again.')),
        specimen('warning', mk('warning', 'Heads up', 'Storage is almost full.')),
        specimen('info', mk('info', 'FYI', 'A new version is available.')),
      ])
    );
  }

  function modalSection() {
    const open = C.Button.create({
      label: 'Open modal',
      variant: 'primary',
      onClick: () => {
        const cancel = C.Button.create({ label: 'Cancel', variant: 'ghost', onClick: () => modal.close() });
        const confirm = C.Button.create({ label: 'Confirm', variant: 'primary', onClick: () => modal.close() });
        const modal = C.Modal.create({
          title: 'Generic modal',
          body: dom.el('div', { class: 'showcase__stack' }, [
            dom.el('p', { text: 'This is the modal body. It traps focus, closes on Escape or overlay click, and restores focus on close.' }),
            C.Input.create({ label: 'A field inside the modal', placeholder: 'Type here' }),
          ]),
          footer: [cancel, confirm],
        });
        modal.open();
      },
    });
    return section(
      'Modal',
      'Header, body, footer, close button, overlay, Escape + focus trap.',
      row([specimen('dialog', open)])
    );
  }

  function render(root) {
    injectStyles();
    document.title = 'StudioOS — Component Showcase';
    dom.clear(root);
    root.dataset.appState = 'showcase';

    const pendingTooltips = [];

    const page = dom.el('div', { class: 'showcase' }, [
      dom.el('header', { class: 'showcase__header' }, [
        dom.el('h1', { class: 'showcase__heading', text: 'Component Library' }),
        dom.el('p', {
          class: 'showcase__sub',
          text: 'Development-only showcase — not part of the product. Toggle your OS light/dark to check both themes.',
        }),
      ]),
      buttonsSection(),
      iconButtonsSection(),
      inputsSection(),
      searchSection(),
      cardsSection(),
      badgesSection(),
      checkboxSection(),
      progressSection(),
      emptyStateSection(),
      tabsSection(),
      dividerSection(),
      tooltipSection(pendingTooltips),
      toastSection(),
      modalSection(),
    ]);

    root.appendChild(page);

    // Attach tooltips once their targets are in the document.
    pendingTooltips.forEach(([target, opts]) => C.Tooltip.attach(target, opts));
  }

  StudioOS.showcase = { isRequested, render };

  // Self-activate: if requested, take over #app after the shell has mounted.
  function boot() {
    if (!isRequested()) return;
    const root = document.getElementById('app');
    if (root) render(root);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})((window.StudioOS = window.StudioOS || {}));
