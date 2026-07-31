/**
 * StudioOS — Shared resource helpers and actions
 * ============================================================================
 * Everything both resource views need: the global library
 * (js/modules/resources.js) and a project's Resources tab
 * (js/modules/projectResources.js).
 *
 * RESOURCES ARE SHARED
 *   A project links to a resource by id. Editing the resource updates it
 *   everywhere; unlinking it from a project only removes the reference. There is
 *   exactly one copy of any resource, in `storage.getResources()`.
 *
 * FIVE KINDS, ONE RECORD
 *   text / note  → prose in `note`
 *   checklist    → ordered lines in `items` (reference only; per-shoot ticking is
 *                  what project workflow tasks are for)
 *   link         → a URL in `link`
 *   file         → a file reference: the name, where it lives, and details.
 *                  StudioOS stores metadata only — it has no filesystem access
 *                  and never stores media (PRD NG9).
 *
 * Public API: StudioOS.resourceShared
 *   Display : kindLabel · categoryName · resourceText · buildCard · openPreview
 *   Actions : openEditor · duplicate · setArchived · setFavourite · confirmDelete
 *
 * @see docs/PRD.md FR-32…FR-34
 * @see docs/UX-Spec.md §4.12 (Resource card), §5.11 (Resources)
 */
(function (StudioOS) {
  'use strict';

  const { dom, storage, schema, constants, utils } = StudioOS;
  const C = StudioOS.components;
  const { RESOURCE_CATEGORIES, RESOURCE_KINDS, CONTENT_SOURCE } = constants;

  /* ======================================================================= */
  /* Display helpers                                                         */
  /* ======================================================================= */

  function kindLabel(key) {
    const match = RESOURCE_KINDS.filter((entry) => entry.key === key);
    return match.length ? match[0].name : key;
  }

  function categoryName(key) {
    const match = RESOURCE_CATEGORIES.filter((entry) => entry.key === key);
    return match.length ? match[0].name : key;
  }

  /** The copyable text for a resource, whatever kind it is. */
  function resourceText(resource) {
    if (resource.kind === 'checklist' && resource.items.length) {
      return resource.items.map((item) => `- ${item.label}`).join('\n');
    }
    if (resource.kind === 'link' || resource.kind === 'file') {
      return resource.link || resource.note || resource.title;
    }
    return resource.note || resource.description || resource.title;
  }

  /** A short line describing what is inside, for the card. */
  function resourceSummary(resource) {
    if (resource.kind === 'checklist') {
      const count = resource.items.length;
      return `${count} ${count === 1 ? 'item' : 'items'}`;
    }
    if (resource.kind === 'link') return resource.link || 'No link yet';
    if (resource.kind === 'file') return resource.link || 'No location recorded';
    const text = resource.note || '';
    return text ? text.split('\n')[0] : 'No content yet';
  }

  /**
   * Whether the browser can actually open what this resource stores. A web
   * address can be opened; a filesystem path recorded for a file resource
   * cannot — StudioOS has no filesystem access, so offering "Open" on
   * ~/Studio/Admin/contract.docx would just produce a dead tab. Keyed on the
   * value rather than the kind, so a file that lives behind a share link
   * still opens.
   */
  function isOpenable(resource) {
    return /^(https?|mailto):/i.test(String((resource && resource.link) || ''));
  }

  /* ======================================================================= */
  /* Preview                                                                 */
  /* ======================================================================= */

  /** Build the body of a preview: prose, a list, or a link, depending on kind. */
  function buildContent(resource) {
    if (resource.kind === 'checklist') {
      if (!resource.items.length) {
        return dom.el('p', { class: 'section-card__empty', text: 'This checklist is empty.' });
      }
      return dom.el(
        'ul',
        { class: 'resource-checklist', attrs: { role: 'list' } },
        resource.items
          .slice()
          .sort((a, b) => (a.order || 0) - (b.order || 0))
          .map((item) =>
            dom.el('li', { class: 'resource-checklist__item' }, [
              dom.el('span', { class: 'resource-checklist__box', attrs: { 'aria-hidden': 'true' } }),
              dom.el('span', { text: item.label }),
            ])
          )
      );
    }

    const parts = [];
    if (isOpenable(resource)) {
      parts.push(
        dom.el('p', { class: 'resource-preview__link' }, [
          dom.el('a', {
            href: resource.link,
            text: resource.link,
            attrs: { target: '_blank', rel: 'noopener noreferrer' },
          }),
        ])
      );
    } else if (resource.link) {
      // A recorded location, not a destination — shown as copyable text.
      parts.push(
        dom.el('p', { class: 'resource-preview__path' }, [
          dom.el('span', { class: 'resource-preview__path-label', text: 'Location' }),
          dom.el('code', { text: resource.link }),
        ])
      );
    }
    if (resource.note) {
      parts.push(dom.el('pre', { class: 'resource-preview__text', text: resource.note }));
    }
    if (!parts.length) {
      parts.push(dom.el('p', { class: 'section-card__empty', text: 'Nothing recorded yet.' }));
    }
    return dom.el('div', { class: 'resource-preview__body' }, parts);
  }

  /** Open the full resource, read-only, with a copy action. */
  function openPreview(resource) {
    const copyButton = C.Button.create({
      label: 'Copy',
      variant: 'secondary',
      icon: 'copy',
      onClick: () => copyResource(resource, copyButton),
    });
    const close = C.Button.create({
      label: 'Close',
      variant: 'ghost',
      onClick: () => modal.close(),
    });
    const footer = [close];

    if (isOpenable(resource)) {
      footer.push(
        C.Button.create({
          label: 'Open',
          variant: 'primary',
          iconRight: 'externalLink',
          onClick: () => openLink(resource),
        })
      );
    }
    footer.splice(1, 0, copyButton);

    const meta = dom.el('div', { class: 'resource-preview__meta' }, [
      C.Badge.create({ label: categoryName(resource.category), variant: 'neutral' }),
      C.Badge.create({ label: kindLabel(resource.kind), variant: 'neutral' }),
    ]);

    const body = [meta];
    if (resource.description) {
      body.push(dom.el('p', { class: 'resource-preview__description', text: resource.description }));
    }
    body.push(buildContent(resource));

    const modal = C.Modal.create({
      title: resource.title,
      size: 'lg',
      body: dom.el('div', { class: 'resource-preview' }, body),
      footer,
    });
    modal.open();
    close.focus();
  }

  /* ======================================================================= */
  /* Actions                                                                 */
  /* ======================================================================= */

  function openLink(resource) {
    if (!isOpenable(resource)) return;
    // Opens in a new tab; nothing is fetched by StudioOS itself.
    window.open(resource.link, '_blank', 'noopener');
  }

  function copyResource(resource, button) {
    StudioOS.modules.promptLibrary.copyText(resourceText(resource)).then((ok) => {
      if (!ok) {
        C.Toast.show({
          variant: 'error',
          title: "Couldn't copy",
          message: 'Open the resource and copy the text manually.',
        });
        return;
      }
      if (button) {
        const label = button.querySelector('.btn__label');
        if (label) {
          const previous = label.textContent;
          label.textContent = 'Copied';
          setTimeout(() => {
            label.textContent = previous;
          }, 1600);
        }
      }
      C.Toast.show({ variant: 'success', title: 'Copied to clipboard', message: resource.title });
    });
  }

  /**
   * Create or edit a resource.
   *
   * The form shows only the fields the chosen kind needs, and swaps them live when
   * the kind changes. Checklist items are edited as one line of text per item —
   * far quicker than a row of controls per item, and it round-trips cleanly.
   *
   * @param {Object|null} resource
   * @param {Object} [callbacks] { onSaved(resource, isNew) }
   */
  function openEditor(resource, callbacks) {
    const cb = callbacks || {};
    const isEdit = !!resource;

    const titleField = C.Input.create({
      label: 'Title',
      required: true,
      value: isEdit ? resource.title : '',
      placeholder: 'Shoot-day gear checklist',
    });
    const kindField = C.Input.create({
      label: 'Type',
      type: 'select',
      value: isEdit ? resource.kind : 'text',
      options: RESOURCE_KINDS.map((entry) => ({ value: entry.key, label: entry.name })),
    });
    const categoryField = C.Input.create({
      label: 'Category',
      type: 'select',
      value: isEdit ? resource.category : RESOURCE_CATEGORIES[0].key,
      options: RESOURCE_CATEGORIES.map((entry) => ({ value: entry.key, label: entry.name })),
    });
    const descriptionField = C.Input.create({
      label: 'Description',
      value: isEdit ? resource.description : '',
      placeholder: 'One line about what this is for.',
    });
    const linkField = C.Input.create({
      label: 'Link',
      value: isEdit && resource.link ? resource.link : '',
      placeholder: 'https://…',
    });
    const noteField = C.Input.create({
      label: 'Content',
      type: 'textarea',
      rows: 8,
      value: isEdit && resource.note ? resource.note : '',
      placeholder: 'Write the reference material here…',
    });
    const itemsField = C.Input.create({
      label: 'Checklist items',
      type: 'textarea',
      rows: 8,
      value:
        isEdit && resource.items.length
          ? resource.items.map((item) => item.label).join('\n')
          : '',
      placeholder: 'One item per line',
      helperText: 'One item per line.',
    });

    /** Show only what the selected kind needs. */
    function syncKindFields() {
      const kind = kindField.getValue();
      const isChecklist = kind === 'checklist';
      const isLink = kind === 'link';
      const isFile = kind === 'file';

      itemsField.hidden = !isChecklist;
      linkField.hidden = !(isLink || isFile);
      noteField.hidden = isChecklist;

      // Relabel the shared fields so each kind reads naturally.
      const linkLabel = linkField.querySelector('.field__label');
      if (linkLabel) linkLabel.textContent = isFile ? 'Where the file lives' : 'Link';
      linkField.input.setAttribute(
        'placeholder',
        isFile ? '/Volumes/Archive/2026/… or a share link' : 'https://…'
      );

      const noteLabel = noteField.querySelector('.field__label');
      if (noteLabel) noteLabel.textContent = isFile ? 'Details' : 'Content';
      noteField.input.setAttribute(
        'placeholder',
        isFile
          ? 'Format, size, what it contains — StudioOS records the details, not the file.'
          : 'Write the reference material here…'
      );

      validate();
    }

    const save = C.Button.create({
      label: isEdit ? 'Save resource' : 'Add resource',
      variant: 'primary',
      onClick: () => submit(),
    });
    const cancel = C.Button.create({
      label: 'Cancel',
      variant: 'ghost',
      onClick: () => modal.close(),
    });

    /** A resource needs a title, and something in it. */
    function contentPresent() {
      const kind = kindField.getValue();
      if (kind === 'checklist') return !!parseItems().length;
      if (kind === 'link') return !!linkField.getValue().trim();
      if (kind === 'file') {
        return !!(linkField.getValue().trim() || noteField.getValue().trim());
      }
      return !!noteField.getValue().trim();
    }

    function validate() {
      save.setDisabled(!titleField.getValue().trim() || !contentPresent());
    }

    function parseItems() {
      return itemsField
        .getValue()
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
    }

    function submit() {
      const title = titleField.getValue().trim();
      if (!title) {
        titleField.setError('Give the resource a title.');
        titleField.focus();
        return;
      }
      if (!contentPresent()) {
        const kind = kindField.getValue();
        if (kind === 'checklist') {
          itemsField.setError('Add at least one item.');
          itemsField.focus();
        } else if (kind === 'link') {
          linkField.setError('Add the link.');
          linkField.focus();
        } else {
          noteField.setError('Add some content.');
          noteField.focus();
        }
        return;
      }

      const kind = kindField.getValue();
      const values = {
        title,
        kind,
        category: categoryField.getValue(),
        description: descriptionField.getValue().trim(),
        link: kind === 'link' || kind === 'file' ? linkField.getValue().trim() || null : null,
        note: kind === 'checklist' ? null : noteField.getValue().trim() || null,
        items: kind === 'checklist' ? parseItems().map((label, index) => ({ label, order: index })) : [],
      };

      let saved;
      if (isEdit) {
        const record = storage.get('resources', resource.id);
        if (!record) return;
        Object.assign(record, values, {
          items: values.items.map((item, index) => ({
            id: utils.generateId('item'),
            label: item.label,
            order: index,
          })),
        });
        storage.put('resources', record);
        saved = record;
      } else {
        saved = schema.createResource(
          Object.assign({}, values, { source: CONTENT_SOURCE.USER })
        );
        storage.put('resources', saved);
      }

      modal.close();
      C.Toast.show({
        variant: 'success',
        title: isEdit ? 'Resource saved' : 'Resource added',
        message: saved.title,
      });
      if (typeof cb.onSaved === 'function') cb.onSaved(saved, !isEdit);
    }

    [titleField, linkField, noteField, itemsField].forEach((field) => {
      field.input.addEventListener('input', () => {
        if (field.getValue().trim()) field.setError(null);
        validate();
      });
    });
    kindField.input.addEventListener('change', syncKindFields);

    const form = dom.el(
      'form',
      {
        class: 'project-form',
        attrs: { novalidate: 'novalidate' },
        on: {
          submit: (event) => {
            event.preventDefault();
            submit();
          },
          keydown: (event) => {
            if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
              event.preventDefault();
              submit();
            }
          },
        },
      },
      [
        titleField,
        dom.el('div', { class: 'project-form__row' }, [kindField, categoryField]),
        descriptionField,
        linkField,
        noteField,
        itemsField,
      ]
    );

    const modal = C.Modal.create({
      title: isEdit ? 'Edit resource' : 'New resource',
      size: 'lg',
      body: form,
      footer: [cancel, save],
    });
    modal.open();
    syncKindFields();
    titleField.focus();
  }

  function duplicate(resource, callbacks) {
    const cb = callbacks || {};
    const copy = schema.createResource({
      title: `${resource.title} (copy)`,
      description: resource.description,
      category: resource.category,
      kind: resource.kind,
      link: resource.link,
      note: resource.note,
      items: resource.items.map((item, index) => ({ label: item.label, order: index })),
      favorite: false,
      source: CONTENT_SOURCE.USER,
    });
    storage.put('resources', copy);
    C.Toast.show({
      variant: 'success',
      title: 'Resource duplicated',
      message: `${copy.title} — yours to edit.`,
    });
    if (typeof cb.onDone === 'function') cb.onDone(copy);
    return copy;
  }

  function setFavourite(resource, callbacks) {
    const cb = callbacks || {};
    const record = storage.get('resources', resource.id);
    if (!record) return;
    record.favorite = !record.favorite;
    storage.put('resources', record);
    if (typeof cb.onDone === 'function') cb.onDone(record);
  }

  function setArchived(resource, archived, callbacks) {
    const cb = callbacks || {};
    const record = storage.get('resources', resource.id);
    if (!record) return;
    record.archived = archived;
    storage.put('resources', record);
    if (typeof cb.onDone === 'function') cb.onDone(record);
    C.Toast.show({
      variant: 'info',
      title: archived ? 'Resource archived' : 'Resource restored',
      message: record.title,
      action: { label: 'Undo', onClick: () => setArchived(record, !archived, callbacks) },
    });
  }

  function confirmDelete(resource, callbacks) {
    const cb = callbacks || {};
    const linkedCount = storage
      .getProjects()
      .filter((project) => !project.deletedAt && project.resourceIds.indexOf(resource.id) !== -1)
      .length;

    const cancel = C.Button.create({
      label: 'Cancel',
      variant: 'ghost',
      onClick: () => modal.close(),
    });
    const remove = C.Button.create({
      label: 'Delete resource',
      variant: 'destructive',
      icon: 'trash',
      onClick: () => {
        modal.close();
        applyDelete(resource, cb);
      },
    });

    const modal = C.Modal.create({
      title: 'Delete this resource?',
      size: 'sm',
      body: dom.el('div', { class: 'confirm-body' }, [
        dom.el('p', { text: `“${resource.title}” will be removed from your library.` }),
        linkedCount
          ? dom.el('p', {
              class: 'confirm-body__note',
              text:
                `It is linked to ${linkedCount} ${linkedCount === 1 ? 'project' : 'projects'}, ` +
                'which will lose the link. To keep it out of the way instead, archive it.',
            })
          : dom.el('p', {
              class: 'confirm-body__note',
              text: 'To keep it out of the way instead of deleting it, archive it.',
            }),
      ]),
      footer: [cancel, remove],
    });
    modal.open();
    cancel.focus();
  }

  /**
   * Delete a resource and drop it from any project that linked to it. Both the
   * record and the links are restored together by Undo.
   */
  function applyDelete(resource, cb) {
    const removed = utils.deepClone(storage.get('resources', resource.id));
    const linkedProjectIds = [];

    storage.getProjects().forEach((project) => {
      const index = project.resourceIds.indexOf(resource.id);
      if (index === -1) return;
      project.resourceIds.splice(index, 1);
      linkedProjectIds.push(project.id);
      storage.put('projects', project);
    });
    storage.remove('resources', resource.id);
    if (typeof cb.onDeleted === 'function') cb.onDeleted(removed);

    C.Toast.show({
      variant: 'info',
      title: 'Resource deleted',
      message: removed.title,
      duration: 8000,
      action: {
        label: 'Undo',
        onClick: () => {
          storage.put('resources', removed);
          linkedProjectIds.forEach((projectId) => {
            const project = storage.get('projects', projectId);
            if (project && project.resourceIds.indexOf(removed.id) === -1) {
              project.resourceIds.push(removed.id);
              storage.put('projects', project);
            }
          });
          C.Toast.show({ variant: 'success', title: 'Resource restored', message: removed.title });
          if (typeof cb.onRestored === 'function') cb.onRestored(removed);
        },
      },
    });
  }

  /* ======================================================================= */
  /* Card                                                                    */
  /* ======================================================================= */

  /**
   * One resource card, used by the library and by a project's Resources tab.
   *
   * @param {Object} resource
   * @param {Object} [options]
   *   mode      'library' (default) — full management actions
   *             'linked'            — a project's linked resource: use and unlink
   *   onChanged() — called after any write
   *   onRemove(resource) — 'linked' mode: unlink from the project
   */
  function buildCard(resource, options) {
    const o = options || {};
    const mode = o.mode || 'library';
    const changed = typeof o.onChanged === 'function' ? o.onChanged : utils.noop;

    const meta = [
      C.Badge.create({ label: categoryName(resource.category), variant: 'neutral' }),
      C.Badge.create({ label: kindLabel(resource.kind), variant: 'neutral' }),
    ];
    if (resource.archived) meta.push(C.Badge.create({ label: 'Archived', variant: 'warning' }));

    const favourite = C.IconButton.create({
      icon: resource.favorite ? 'starFilled' : 'star',
      ariaLabel: resource.favorite
        ? `Remove “${resource.title}” from favourites`
        : `Add “${resource.title}” to favourites`,
      size: 'sm',
      className: resource.favorite ? 'is-favourite' : '',
      onClick: () => setFavourite(resource, { onDone: changed }),
    });
    favourite.setAttribute('aria-pressed', resource.favorite ? 'true' : 'false');
    favourite.setAttribute('title', favourite.getAttribute('aria-label'));

    // The primary action is whatever makes sense for the kind.
    const primary = isOpenable(resource)
      ? C.Button.create({
          label: 'Open',
          variant: 'secondary',
          size: 'sm',
          iconRight: 'externalLink',
          onClick: () => openLink(resource),
        })
      : C.Button.create({
          label: 'View',
          variant: 'secondary',
          size: 'sm',
          icon: 'eye',
          onClick: () => openPreview(resource),
        });

    const actions = [];
    // Only offer a separate Preview when the primary button does something else:
    // everywhere but a link the primary IS "View", so a second control for the
    // same thing would just be clutter.
    if (isOpenable(resource)) {
      actions.push(
        C.IconButton.create({
          icon: 'eye',
          ariaLabel: `Preview “${resource.title}”`,
          size: 'sm',
          onClick: () => openPreview(resource),
        })
      );
    }
    actions.push(
      C.IconButton.create({
        icon: 'copy',
        ariaLabel: `Copy “${resource.title}”`,
        size: 'sm',
        onClick: () => copyResource(resource),
      })
    );

    if (mode === 'library') {
      actions.push(
        C.IconButton.create({
          icon: 'edit',
          ariaLabel: `Edit “${resource.title}”`,
          size: 'sm',
          onClick: () => openEditor(resource, { onSaved: changed }),
        }),
        C.IconButton.create({
          icon: 'copy',
          ariaLabel: `Duplicate “${resource.title}”`,
          size: 'sm',
          onClick: () => duplicate(resource, { onDone: changed }),
        }),
        C.IconButton.create({
          icon: resource.archived ? 'restore' : 'archive',
          ariaLabel: `${resource.archived ? 'Restore' : 'Archive'} “${resource.title}”`,
          size: 'sm',
          onClick: () => setArchived(resource, !resource.archived, { onDone: changed }),
        }),
        C.IconButton.create({
          icon: 'trash',
          ariaLabel: `Delete “${resource.title}”`,
          size: 'sm',
          className: 'icon-btn--danger',
          onClick: () =>
            confirmDelete(resource, { onDeleted: changed, onRestored: changed }),
        })
      );
    } else {
      actions.push(
        C.IconButton.create({
          icon: 'close',
          ariaLabel: `Remove “${resource.title}” from this project`,
          size: 'sm',
          onClick: () => {
            if (typeof o.onRemove === 'function') o.onRemove(resource);
          },
        })
      );
    }
    actions.forEach((button) => button.setAttribute('title', button.getAttribute('aria-label')));

    const classes = ['prompt-card', 'resource-card'];
    if (resource.archived) classes.push('is-archived');

    return C.Card.create({
      className: classes.join(' '),
      children: [
        dom.el('div', { class: 'prompt-card__head' }, [
          dom.el('div', { class: 'prompt-card__meta' }, meta),
          favourite,
        ]),
        // Same rule as a prompt card: h2 in the standalone library, where the
        // page h1 is the only heading above it, and h3 in a project, where the
        // workspace title is already an h2. The tag carries no styling.
        dom.el(mode === 'library' ? 'h2' : 'h3', {
          class: 'prompt-card__title',
          text: resource.title,
        }),
        resource.description
          ? dom.el('p', { class: 'resource-card__description', text: resource.description })
          : null,
        dom.el('p', { class: 'resource-card__summary', text: resourceSummary(resource) }),
        dom.el('div', { class: 'prompt-card__footer' }, [
          primary,
          dom.el('div', { class: 'prompt-card__actions' }, actions),
        ]),
      ].filter(Boolean),
    });
  }

  StudioOS.resourceShared = {
    kindLabel,
    categoryName,
    resourceText,
    resourceSummary,
    buildCard,
    openPreview,
    openLink,
    copyResource,
    openEditor,
    duplicate,
    setFavourite,
    setArchived,
    confirmDelete,
  };
})((window.StudioOS = window.StudioOS || {}));
