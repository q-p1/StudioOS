/**
 * StudioOS — Seed Data / Demo Workspace
 * ============================================================================
 * The default workspace applied on first run (PRD FR-2). It is DATA, not logic.
 *
 * WHY THIS IS A `.js` FILE AND NOT `.json`
 *   Under the file:// protocol, browsers block `fetch()`/XHR of local JSON
 *   (CORS), which would break "just open index.html" (PRD Risk R1, §13.2). Seed
 *   content is therefore embedded as JavaScript and attached to the global
 *   namespace via a normal <script> tag — no network request, ever.
 *
 * THE DEMO WORKSPACE
 *   This ships a complete, believable studio: ten client projects spread across
 *   all eight workflow stages (with completed and upcoming tasks), the full
 *   prompt/template library, reference resources, notes, and settings. It exists
 *   so that the app is immediately useful and demonstrable, and doubles as the
 *   fixture for screenshots, the marketplace listing, onboarding and testing.
 *
 *   Every project carries `isSample: true`, and bundled prompts/resources carry
 *   `source: 'bundled'`, so a later onboarding phase can label or clear the demo
 *   content without guessing what came from the user.
 *
 *   Dates are generated RELATIVE TO THE INSTALL DATE, so a fresh install always
 *   shows plausible upcoming shoots and deadlines rather than stale ones. Pass a
 *   reference date to `create()` for deterministic output in tests.
 *
 *   All people, businesses, domains (.example) and phone numbers (555-01xx) are
 *   fictional.
 *
 * Public API (exports): StudioOS.seedData
 *   - create(referenceDate?) → a complete envelope-shaped workspace
 *   - createStages()         → just the eight stages + default task templates
 *
 * @see docs/PRD.md — §7.3 (stages + representative tasks), Appendix A
 */
(function (StudioOS) {
  'use strict';

  const { config, constants } = StudioOS;
  const { CONTENT_SOURCE, PROJECT_STATUS, THEME } = constants;

  /* ----------------------------------------------------------------------- */
  /* Date helpers — everything is relative to the install (or given) date    */
  /* ----------------------------------------------------------------------- */

  function makeClock(referenceDate) {
    const base = referenceDate instanceof Date ? new Date(referenceDate) : new Date();
    base.setHours(9, 0, 0, 0);

    /** @returns {string} YYYY-MM-DD, `offset` days from the reference date. */
    function day(offset) {
      const d = new Date(base);
      d.setDate(d.getDate() + offset);
      return d.toISOString().slice(0, 10);
    }
    /** @returns {string} full ISO timestamp, `offset` days from reference. */
    function stamp(offset, hour) {
      const d = new Date(base);
      d.setDate(d.getDate() + offset);
      if (typeof hour === 'number') d.setHours(hour, 0, 0, 0);
      return d.toISOString();
    }
    return { base, day, stamp };
  }

  /* ----------------------------------------------------------------------- */
  /* Workflow — the eight stages and the tasks new projects inherit          */
  /* ----------------------------------------------------------------------- */

  const STAGE_BLUEPRINT = [
    {
      key: 'inquiry',
      name: 'Inquiry',
      order: 1,
      description: 'Capture the lead and respond quickly.',
      tasks: [
        'Log inquiry details and source',
        'Send inquiry reply with pricing guide',
        'Check date availability',
        'Note budget and fit',
      ],
    },
    {
      key: 'discovery',
      name: 'Discovery',
      order: 2,
      description: "Understand the client's vision before quoting.",
      tasks: [
        'Schedule discovery call',
        'Send discovery questionnaire',
        'Capture vision and mood notes',
        'Confirm scope and deliverables',
      ],
    },
    {
      key: 'booking',
      name: 'Booking',
      order: 3,
      description: 'Turn the lead into a confirmed job.',
      tasks: [
        'Send proposal',
        'Send contract for signature',
        'Record retainer payment',
        'Hold the date in the calendar',
        'Send welcome guide',
      ],
    },
    {
      key: 'planning',
      name: 'Planning',
      order: 4,
      description: 'Prepare everything for a smooth shoot day.',
      tasks: [
        'Build shot list',
        'Confirm timeline and logistics',
        'Scout or confirm location',
        'Send client prep guide',
        'Confirm second shooter or assistant',
      ],
    },
    {
      key: 'session',
      name: 'Session',
      order: 5,
      description: 'Shoot day.',
      tasks: [
        'Pack and check gear',
        'Confirm day-of details with client',
        'Shoot the session',
        'Back up cards on site',
        'Log on-site notes',
      ],
    },
    {
      key: 'editing',
      name: 'Editing',
      order: 6,
      description: 'Turn the raw files into finished images.',
      tasks: [
        'Ingest and back up files',
        'Cull selects',
        'Edit and colour grade',
        'Prepare proof gallery',
        'Handle revision requests',
      ],
    },
    {
      key: 'delivery',
      name: 'Delivery',
      order: 7,
      description: 'Hand over the finished work.',
      tasks: [
        'Export final files',
        'Deliver gallery link',
        'Send delivery message',
        'Offer prints and add-ons',
        'Archive the project files',
      ],
    },
    {
      key: 'followup',
      name: 'Follow-up',
      order: 8,
      description: 'Close the loop and grow the relationship.',
      tasks: [
        'Request a review or testimonial',
        'Ask for referrals',
        'Offer a rebooking or anniversary session',
        'Add to mailing list',
      ],
    },
  ];

  const STAGE_KEYS = STAGE_BLUEPRINT.map((s) => s.key);

  /** @returns {Array} the eight stages with their default task templates. */
  function createStages() {
    return STAGE_BLUEPRINT.map((stage) => ({
      key: stage.key,
      name: stage.name,
      order: stage.order,
      description: stage.description,
      defaultTasks: stage.tasks.map((label, index) => ({
        id: `tpl_${stage.key}_${index + 1}`,
        label,
        order: index,
      })),
    }));
  }

  /* ----------------------------------------------------------------------- */
  /* Task generation — realistic completed / upcoming mix                    */
  /* ----------------------------------------------------------------------- */

  /**
   * Build a project's task list from the stage templates: every stage before the
   * current one is complete, the current stage is partially complete, and later
   * stages are still ahead.
   *
   * @param {string} projectId
   * @param {string} currentStage
   * @param {Object} options { currentDone?:number, extras?:Array, clock, ageDays?:number }
   */
  function buildTasks(projectId, currentStage, options) {
    const o = options || {};
    const clock = o.clock;
    const currentIndex = STAGE_KEYS.indexOf(currentStage);
    const ageDays = o.ageDays == null ? 30 : o.ageDays;
    const tasks = [];
    let counter = 0;

    STAGE_BLUEPRINT.forEach((stage, stageIndex) => {
      stage.tasks.forEach((label, taskIndex) => {
        counter += 1;
        const isPastStage = stageIndex < currentIndex;
        const isCurrentStage = stageIndex === currentIndex;
        const done = isPastStage || (isCurrentStage && taskIndex < (o.currentDone || 0));

        // Spread completion timestamps back across the project's life so the
        // history looks worked-through rather than bulk-checked.
        const spread = Math.max(1, Math.round((ageDays * (stageIndex + 1)) / 8));
        tasks.push({
          id: `${projectId}_task_${counter}`,
          stage: stage.key,
          label,
          done,
          doneAt: done ? clock.stamp(-Math.max(1, ageDays - spread), 14) : null,
          custom: false,
          order: taskIndex,
        });
      });
    });

    (o.extras || []).forEach((extra, index) => {
      counter += 1;
      tasks.push({
        id: `${projectId}_task_${counter}`,
        stage: extra.stage || currentStage,
        label: extra.label,
        done: !!extra.done,
        doneAt: extra.done ? clock.stamp(-2, 11) : null,
        custom: true,
        order: 90 + index,
      });
    });

    return tasks;
  }

  /* ----------------------------------------------------------------------- */
  /* Projects — ten jobs spread across every stage                           */
  /* ----------------------------------------------------------------------- */

  function createProjects(clock) {
    const { day, stamp } = clock;

    const blueprint = [
      {
        id: 'demo_project_bright_lane',
        title: 'Bright Lane Yoga — Brand Library',
        clientName: 'Nadia Okonkwo',
        clientEmail: 'nadia@brightlaneyoga.example',
        clientPhone: '+1 (503) 555-0117',
        type: 'brand',
        currentStage: 'inquiry',
        currentDone: 2,
        status: PROJECT_STATUS.ACTIVE,
        sessionDate: null,
        deliveryDeadline: null,
        location: 'Bright Lane Studio, Portland',
        amount: 2400,
        deliverables: '40 lifestyle images for web and social, 6-month licence',
        ageDays: 4,
        createdOffset: -4,
        notes:
          'Found us through the Alberta St. studio tour. Wants warm, natural-light ' +
          'imagery of classes and the new retail corner.\n\n' +
          'Budget sounds close to our brand half-day. Needs images before their ' +
          'website relaunch — confirm that date on the call.',
      },
      {
        id: 'demo_project_priya_sam',
        title: 'Priya & Sam — Wedding',
        clientName: 'Priya Raman',
        clientEmail: 'priya.raman@example.com',
        clientPhone: '+1 (503) 555-0164',
        type: 'wedding',
        currentStage: 'discovery',
        currentDone: 2,
        status: PROJECT_STATUS.ACTIVE,
        sessionDate: day(181),
        deliveryDeadline: day(223),
        location: 'Hood River, OR (venue TBC)',
        amount: 6800,
        deliverables: 'Full-day coverage, second shooter, 600+ edited images, album',
        ageDays: 12,
        createdOffset: -12,
        notes:
          'Two-day celebration: mehndi on the Friday, ceremony and reception Saturday.\n\n' +
          'Priya is the main contact; Sam is happy to be surprised. They want the ' +
          'documentary-leaning look from the Whitfield gallery. Asked about a ' +
          'second shooter for the mehndi — quote both options.',
      },
      {
        id: 'demo_project_nordgren',
        resourceIds: ['demo_resource_contract_checklist', 'demo_resource_pricing_notes', 'demo_resource_lab_portal'],
        title: 'Nordgren Coffee — Autumn Campaign',
        clientName: 'Ellis Nordgren',
        clientEmail: 'ellis@nordgrencoffee.example',
        clientPhone: '+1 (503) 555-0188',
        type: 'brand',
        currentStage: 'booking',
        currentDone: 3,
        status: PROJECT_STATUS.ACTIVE,
        sessionDate: day(45),
        deliveryDeadline: day(72),
        location: 'Roastery + SE Division cafe',
        amount: 3950,
        deliverables: '60 images, 12-month licence, 3 short vertical clips',
        ageDays: 21,
        createdOffset: -21,
        extras: [{ label: 'Confirm licence wording with Ellis', done: true }],
        notes:
          'Third year working with Nordgren — repeat client, keep the pricing ' +
          'consistent with last autumn plus the agreed 6% increase.\n\n' +
          'Retainer invoice sent; contract signed. Waiting on the shot brief from ' +
          'their designer before planning can start.',
      },
      {
        id: 'demo_project_ava_liam',
        resourceIds: ['demo_resource_shoot_day_checklist', 'demo_resource_wedding_timeline', 'demo_resource_second_shooter', 'demo_resource_contract_template'],
        title: 'Ava & Liam — Wedding',
        clientName: 'Ava Bennett',
        clientEmail: 'ava.bennett@example.com',
        clientPhone: '+1 (503) 555-0132',
        type: 'wedding',
        currentStage: 'planning',
        currentDone: 3,
        status: PROJECT_STATUS.ACTIVE,
        sessionDate: day(21),
        deliveryDeadline: day(63),
        location: 'Cascade Barn, Corbett OR',
        amount: 7200,
        deliverables: 'Full-day coverage, second shooter, 700+ edited images, 40-page album',
        ageDays: 96,
        createdOffset: -96,
        extras: [
          { label: 'Confirm golden-hour window with the venue', done: true },
          { label: 'Pack backup flash for the barn reception', done: false },
        ],
        stageNotes: {
          booking: 'Contract signed 12 weeks out. Retainer cleared the same week.',
          planning:
            'Sunset 8:12pm — hold 7:45–8:00pm for couple portraits in the orchard.\n' +
            'Venue coordinator is Wren (best reached by text). Family photos to be ' +
            'staged near the barn entrance for Ava’s grandmother.',
        },
        notes:
          'Ceremony 4:30pm, first look at 2:15pm behind the orchard.\n\n' +
          'Ava’s grandmother has limited mobility — plan family photos close to ' +
          'the barn entrance. Liam’s brother is the best man and is handling the ' +
          'toasts timeline.\n\n' +
          'Prep guide goes out two weeks before. Second shooter: Marta (confirmed).',
      },
      {
        id: 'demo_project_marchetti',
        resourceIds: ['demo_resource_shoot_day_checklist', 'demo_resource_client_faq'],
        title: 'The Marchetti Family — Autumn Portraits',
        clientName: 'Gio Marchetti',
        clientEmail: 'gio.marchetti@example.com',
        clientPhone: '+1 (503) 555-0143',
        type: 'portrait',
        currentStage: 'session',
        currentDone: 2,
        status: PROJECT_STATUS.ACTIVE,
        sessionDate: day(2),
        deliveryDeadline: day(23),
        location: 'Laurelhurst Park',
        amount: 650,
        deliverables: '35 edited images, online gallery, print release',
        ageDays: 26,
        createdOffset: -26,
        notes:
          'Family of five, two dogs. Youngest is three — keep the session to 45 ' +
          'minutes and start at the playground end of the park.\n\n' +
          'Meeting by the east gate at 4:45pm for golden hour. Rain date is the ' +
          'following Sunday.',
      },
      {
        id: 'demo_project_sofia_marcus',
        resourceIds: ['demo_resource_editing_workflow', 'demo_resource_backup_policy'],
        title: 'Sofia & Marcus — Engagement Session',
        clientName: 'Sofia Delgado',
        clientEmail: 'sofia.delgado@example.com',
        clientPhone: '+1 (503) 555-0175',
        type: 'portrait',
        currentStage: 'editing',
        currentDone: 3,
        status: PROJECT_STATUS.ACTIVE,
        sessionDate: day(-6),
        deliveryDeadline: day(8),
        location: 'Sauvie Island',
        amount: 850,
        deliverables: '50 edited images, save-the-date crops',
        ageDays: 34,
        createdOffset: -34,
        extras: [{ label: 'Crop three verticals for save-the-date cards', done: false }],
        stageNotes: {
          editing:
            '620 frames, culled to 68 selects. Warmer grade than the gallery samples ' +
            '(+8 temp, lifted shadows). Two black-and-white conversions of the pier ' +
            'shots requested.',
        },
        notes:
          'Beautiful light on the day — 620 frames, culled to 68 selects.\n\n' +
          'They want a warmer grade than the gallery samples. Sofia asked for two ' +
          'black-and-white conversions of the pier shots.',
      },
      {
        id: 'demo_project_hollis',
        title: 'Hollis Studio — Founder Headshots',
        clientName: 'Dana Hollis',
        clientEmail: 'dana@hollisstudio.example',
        clientPhone: '+1 (503) 555-0159',
        type: 'brand',
        currentStage: 'delivery',
        currentDone: 2,
        status: PROJECT_STATUS.ACTIVE,
        sessionDate: day(-12),
        deliveryDeadline: day(1),
        location: 'Client office, Pearl District',
        amount: 1450,
        deliverables: '8 retouched headshots per founder (3 founders), press kit crops',
        ageDays: 40,
        createdOffset: -40,
        notes:
          'Deadline is tight — their funding announcement goes out this week.\n\n' +
          'Gallery is exported and uploaded; send the delivery email with the press ' +
          'kit crops attached, then offer the team-photo add-on.',
      },
      {
        id: 'demo_project_delgado',
        title: 'Delgado Anniversary Session',
        clientName: 'Renata Delgado',
        clientEmail: 'renata.delgado@example.com',
        clientPhone: '+1 (503) 555-0126',
        type: 'portrait',
        currentStage: 'followup',
        currentDone: 2,
        status: PROJECT_STATUS.ACTIVE,
        sessionDate: day(-25),
        deliveryDeadline: day(-8),
        location: 'Columbia River Gorge',
        amount: 700,
        deliverables: '30 edited images, gallery',
        ageDays: 52,
        createdOffset: -52,
        notes:
          'Delivered ahead of schedule and they loved it. Review request sent — ' +
          'follow up once more if nothing lands by the end of the month.\n\n' +
          'Mention the family session they hinted at for the spring.',
      },
      {
        id: 'demo_project_whitfield',
        title: 'The Whitfield Wedding',
        clientName: 'Imogen Whitfield',
        clientEmail: 'imogen.whitfield@example.com',
        clientPhone: '+1 (503) 555-0198',
        type: 'wedding',
        currentStage: 'followup',
        currentDone: 4,
        status: PROJECT_STATUS.COMPLETED,
        sessionDate: day(-124),
        deliveryDeadline: day(-89),
        location: 'Timberline Lodge',
        amount: 7600,
        deliverables: 'Full-day coverage, 800 edited images, album, parent albums',
        ageDays: 210,
        createdOffset: -210,
        notes:
          'Reference job — the gallery clients keep asking about.\n\n' +
          'Five-star review received and permission granted to use the ceremony ' +
          'images in marketing. Albums delivered in person.',
      },
      {
        id: 'demo_project_kestrel',
        title: 'Kestrel Coworking — Space Tour',
        clientName: 'Tomas Vidal',
        clientEmail: 'tomas@kestrelcoworking.example',
        clientPhone: '+1 (503) 555-0107',
        type: 'event',
        currentStage: 'booking',
        currentDone: 1,
        status: PROJECT_STATUS.ARCHIVED,
        sessionDate: day(-60),
        deliveryDeadline: null,
        location: 'Kestrel, Central Eastside',
        amount: 1200,
        deliverables: '25 interior images',
        ageDays: 78,
        createdOffset: -78,
        notes:
          'Postponed indefinitely — their fit-out slipped and the marketing budget ' +
          'was paused. Archived rather than cancelled; Tomas asked us to keep the ' +
          'quote on file for next spring.',
      },
    ];

    return blueprint.map((p) => ({
      id: p.id,
      title: p.title,
      clientName: p.clientName,
      clientEmail: p.clientEmail,
      clientPhone: p.clientPhone,
      type: p.type,
      typeLabel: '',
      sessionDate: p.sessionDate,
      deliveryDeadline: p.deliveryDeadline,
      location: p.location,
      amount: p.amount,
      currency: 'USD',
      deliverables: p.deliverables,
      currentStage: p.currentStage,
      status: p.status,
      tasks: buildTasks(p.id, p.currentStage, {
        currentDone: p.currentDone,
        extras: p.extras,
        clock,
        ageDays: p.ageDays,
      }),
      notes: p.notes,
      stageNotes: p.stageNotes || {},
      resourceIds: p.resourceIds || [],
      isSample: true,
      createdAt: stamp(p.createdOffset, 10),
      updatedAt: stamp(Math.min(-1, p.createdOffset + Math.round(p.ageDays / 2)), 16),
    }));
  }

  /* ----------------------------------------------------------------------- */
  /* Prompts — the reusable template library                                 */
  /* ----------------------------------------------------------------------- */

  function createPrompts(clock) {
    const created = clock.stamp(-120, 9);

    const blueprint = [
      {
        id: 'demo_prompt_inquiry_reply',
        title: 'Inquiry reply — first response',
        category: 'client-emails',
        stageKey: 'inquiry',
        favorite: true,
        body:
          'Hi {{clientName}},\n\n' +
          'Thank you for reaching out about {{projectTitle}} — I would love to hear ' +
          'more. I have {{sessionDate}} available at the moment, and I am holding it ' +
          'loosely until we have had a chance to talk.\n\n' +
          'I have attached my pricing guide so you can see what is included. If it ' +
          'feels like a fit, reply with a couple of times that suit you this week and ' +
          'I will send a short call invite.\n\n' +
          'Warmly,\n{{studioName}}',
      },
      {
        id: 'demo_prompt_pricing_followup',
        title: 'Inquiry follow-up — no reply after 5 days',
        category: 'client-emails',
        stageKey: 'inquiry',
        body:
          'Hi {{clientName}},\n\n' +
          'Just floating this back to the top of your inbox in case it got buried. ' +
          'I still have {{sessionDate}} open, though I usually only hold a date for ' +
          'about a week.\n\n' +
          'No pressure at all — if your plans have changed, a quick note is all I ' +
          'need and I will free the date up.\n\n' +
          'Best,\n{{studioName}}',
      },
      {
        id: 'demo_prompt_discovery_questionnaire',
        title: 'Discovery questionnaire',
        category: 'discovery-questions',
        stageKey: 'discovery',
        favorite: true,
        body:
          'A few questions before we talk — answer as much or as little as you like.\n\n' +
          '1. How would you describe the feeling you want these photos to have?\n' +
          '2. Where will they live: prints, an album, your website, social?\n' +
          '3. Who absolutely must be photographed together?\n' +
          '4. Is there anything you are self-conscious about in front of a camera?\n' +
          '5. What is one photo you would be heartbroken not to have?\n' +
          '6. Have you worked with a photographer before? What did you like or not like?',
      },
      {
        id: 'demo_prompt_wedding_timeline_questions',
        title: 'Wedding timeline questions',
        category: 'discovery-questions',
        stageKey: 'discovery',
        body:
          '- What time is the ceremony, and how long will it run?\n' +
          '- Are you planning a first look?\n' +
          '- Where are you each getting ready, and how far apart are those places?\n' +
          '- What time is sunset, and do you want a golden-hour portrait window?\n' +
          '- Which family groupings matter most, and who can help gather people?\n' +
          '- Are there any traditions or surprises I should plan for?\n' +
          '- What time do you expect the party to end?',
      },
      {
        id: 'demo_prompt_brand_scope_questions',
        title: 'Brand shoot scope questions',
        category: 'discovery-questions',
        stageKey: 'discovery',
        body:
          '- What are these images being used for, and where will they appear?\n' +
          '- How long do you need the licence to run?\n' +
          '- Who is the audience, and what should they feel?\n' +
          '- Do you have brand guidelines or reference imagery?\n' +
          '- Which products, spaces or people are must-haves?\n' +
          '- Who signs off on the final selection, and by when?',
      },
      {
        id: 'demo_prompt_proposal',
        title: 'Proposal email',
        category: 'client-emails',
        stageKey: 'booking',
        body:
          'Hi {{clientName}},\n\n' +
          'It was lovely talking with you. Based on what you described, I have put ' +
          'together a proposal for {{projectTitle}} on {{sessionDate}}.\n\n' +
          'Everything we discussed is included, along with the deliverables and ' +
          'timeline. To book, I need the signed agreement and the retainer — the date ' +
          'is not held until both are in.\n\n' +
          'Any questions at all, just ask.\n\n' +
          'Warmly,\n{{studioName}}',
      },
      {
        id: 'demo_prompt_contract_send',
        title: 'Contract and retainer request',
        category: 'client-emails',
        stageKey: 'booking',
        favorite: true,
        body:
          'Hi {{clientName}},\n\n' +
          'Wonderful — here is the agreement for {{projectTitle}}. Two things to ' +
          'finish the booking:\n\n' +
          '1. Sign the agreement (it takes about two minutes).\n' +
          '2. Pay the retainer, which comes off your total.\n\n' +
          'Once both are in, {{sessionDate}} is yours and I will send your welcome ' +
          'guide.\n\n' +
          'Thank you,\n{{studioName}}',
      },
      {
        id: 'demo_prompt_welcome_guide',
        title: 'Welcome message after booking',
        category: 'client-emails',
        stageKey: 'booking',
        body:
          'Hi {{clientName}},\n\n' +
          'You are booked — I am so glad. {{sessionDate}} is officially in the diary.\n\n' +
          'Nothing is needed from you yet. About two weeks before, I will send a prep ' +
          'guide covering what to wear, where to meet and how the day runs.\n\n' +
          'In the meantime, send me anything that inspires you.\n\n' +
          'Warmly,\n{{studioName}}',
      },
      {
        id: 'demo_prompt_prep_guide',
        title: 'Client prep guide',
        category: 'client-emails',
        stageKey: 'planning',
        favorite: true,
        body:
          'Hi {{clientName}},\n\n' +
          '{{sessionDate}} is nearly here. Here is everything you need.\n\n' +
          'WHERE AND WHEN\nWe are meeting at {{location}}. Please arrive five minutes ' +
          'early so we can start in the best light.\n\n' +
          'WHAT TO WEAR\nChoose colours that go together rather than matching exactly. ' +
          'Soft, muted tones photograph beautifully. Avoid bold logos and bring a ' +
          'second option if you cannot decide.\n\n' +
          'WHAT TO EXPECT\nI will guide you the whole way — you do not need to know how ' +
          'to pose. Expect a relaxed session with lots of small prompts.\n\n' +
          'IF THE WEATHER TURNS\nLight rain is usually fine and often gorgeous. If it ' +
          'looks severe, I will call you the morning of to reschedule.\n\n' +
          'See you soon,\n{{studioName}}',
      },
      {
        id: 'demo_prompt_shot_list_starter',
        title: 'Shot list starter — family session',
        category: 'posing-direction',
        stageKey: 'planning',
        body:
          '- Everyone together, walking towards camera\n' +
          '- Parents with each child individually\n' +
          '- Siblings only, seated and interacting\n' +
          '- Each child solo, eye-level\n' +
          '- Parents alone (they always forget to ask)\n' +
          '- Detail: hands, shoes, a held object that matters\n' +
          '- Wide environmental frame for print\n' +
          '- One deliberately silly frame to end on',
      },
      {
        id: 'demo_prompt_day_of_confirm',
        title: 'Day-before confirmation',
        category: 'client-emails',
        stageKey: 'session',
        body:
          'Hi {{clientName}},\n\n' +
          'Quick confirmation for tomorrow: we are meeting at {{location}}. The ' +
          'forecast looks workable and I have your number saved if anything changes.\n\n' +
          'Bring water, comfortable shoes for walking between spots, and nothing else ' +
          'to worry about.\n\n' +
          'See you tomorrow,\n{{studioName}}',
      },
      {
        id: 'demo_prompt_posing_couples',
        title: 'Posing prompts — couples',
        category: 'posing-direction',
        stageKey: 'session',
        favorite: true,
        body:
          'Movement beats posing. Try these in order:\n\n' +
          '- Walk together, hands linked, talk about your week\n' +
          '- Stop. Forehead to forehead, eyes closed, breathe\n' +
          '- Whisper the least romantic thing you can think of\n' +
          '- One of you hugs from behind; the other looks away, then back\n' +
          '- Slow dance, no music, quarter turn towards the light\n' +
          '- Sit down together and look at each other, not me\n' +
          '- Count down from ten and kiss on three',
      },
      {
        id: 'demo_prompt_posing_families',
        title: 'Posing prompts — families with young children',
        category: 'posing-direction',
        stageKey: 'session',
        body:
          '- Everyone hold hands and walk towards me, then stop and swing arms\n' +
          '- Parents lift the youngest between them on the count of three\n' +
          '- Group hug, squeeze until someone laughs\n' +
          '- Tell the kids to whisper a secret to a parent\n' +
          '- Sit in a circle and play a quick clapping game\n' +
          '- Ask each child their favourite thing about a sibling\n' +
          '- Chase the parents, then reverse it',
      },
      {
        id: 'demo_prompt_proof_gallery',
        title: 'Proof gallery ready',
        category: 'delivery-messages',
        stageKey: 'editing',
        body:
          'Hi {{clientName}},\n\n' +
          'Your proofs from {{projectTitle}} are ready to view. Take your time and ' +
          'note any images you would like adjusted — colour, crop, small retouching.\n\n' +
          'One round of revisions is included, so send everything in one message if ' +
          'you can.\n\n' +
          'I hope you love them,\n{{studioName}}',
      },
      {
        id: 'demo_prompt_gallery_delivery',
        title: 'Final gallery delivery',
        category: 'delivery-messages',
        stageKey: 'delivery',
        favorite: true,
        body:
          'Hi {{clientName}},\n\n' +
          'Your gallery from {{projectTitle}} is ready — this is the full set, edited ' +
          'and finished.\n\n' +
          'Your download link and print release are inside. The gallery stays online ' +
          'for twelve months; please download and back up your favourites before then.\n\n' +
          'It was a genuine pleasure. Thank you for trusting me with these.\n\n' +
          'Warmly,\n{{studioName}}',
      },
      {
        id: 'demo_prompt_print_offer',
        title: 'Print and album offer',
        category: 'delivery-messages',
        stageKey: 'delivery',
        body:
          'Hi {{clientName}},\n\n' +
          'Now that you have lived with your gallery for a few days — would you like ' +
          'any of it on a wall or in an album?\n\n' +
          'I handle the printing with a professional lab, so the colour matches what ' +
          'you see on screen. Send me three or four favourites and I will suggest sizes.\n\n' +
          'No obligation at all,\n{{studioName}}',
      },
      {
        id: 'demo_prompt_review_request',
        title: 'Review request',
        category: 'delivery-messages',
        stageKey: 'followup',
        favorite: true,
        body:
          'Hi {{clientName}},\n\n' +
          'I hope you are still enjoying your photos from {{projectTitle}}.\n\n' +
          'If you have two minutes, would you leave me a short review? A sentence about ' +
          'what the experience was like helps future clients more than anything I could ' +
          'write myself.\n\n' +
          'Thank you either way — it was a joy working with you.\n\n' +
          '{{studioName}}',
      },
      {
        id: 'demo_prompt_rebooking',
        title: 'Anniversary or rebooking offer',
        category: 'delivery-messages',
        stageKey: 'followup',
        body:
          'Hi {{clientName}},\n\n' +
          'It has been almost a year since {{projectTitle}} — which feels impossible.\n\n' +
          'I keep a few dates each season for returning clients before I open the ' +
          'calendar publicly. If you would like one, reply and I will send what is left.\n\n' +
          'Either way, it was lovely to photograph you.\n\n' +
          '{{studioName}}',
      },
      {
        id: 'demo_prompt_social_caption',
        title: 'Social caption — recent session',
        category: 'social-marketing',
        body:
          '{{clientName}} at {{location}} — and the kind of light you cannot plan for.\n\n' +
          'We walked, they talked, I mostly stayed out of the way. My favourite kind ' +
          'of session.\n\n' +
          'Booking a handful of dates for next season.',
      },
      {
        id: 'demo_prompt_newsletter',
        title: 'Newsletter — season openings',
        category: 'social-marketing',
        body:
          'Hello,\n\n' +
          'A short note: I am opening a limited number of sessions for the coming ' +
          'season, and past clients get first look before anything goes public.\n\n' +
          'If you have been meaning to update your family photos or your team ' +
          'headshots, reply and I will send the available dates.\n\n' +
          'Thank you for being here,\n{{studioName}}',
      },
    ];

    return blueprint.map((p) => ({
      id: p.id,
      title: p.title,
      category: p.category,
      body: p.body,
      stageKey: p.stageKey || null,
      favorite: !!p.favorite,
      source: CONTENT_SOURCE.BUNDLED,
      createdAt: created,
      updatedAt: created,
    }));
  }

  /* ----------------------------------------------------------------------- */
  /* Resources — bundled reference material                                  */
  /* ----------------------------------------------------------------------- */

  function createResources(clock) {
    const created = clock.stamp(-120, 9);

    const blueprint = [
      {
        id: 'demo_resource_workflow_guide',
        title: 'How the eight stages work',
        description: 'A short guide to running a project from inquiry to follow-up.',
        category: 'guides',
        note:
          'Every project moves through the same eight stages. The point is not ' +
          'bureaucracy — it is that you never have to remember what comes next.\n\n' +
          'Inquiry: respond fast, qualify gently.\n' +
          'Discovery: understand the vision before you quote.\n' +
          'Booking: contract and retainer before the date is held.\n' +
          'Planning: shot list, timeline, logistics, prep guide.\n' +
          'Session: gear check, shoot, back up on site.\n' +
          'Editing: cull, edit, proof, one revision round.\n' +
          'Delivery: gallery, delivery note, print offer.\n' +
          'Follow-up: review, referral, rebooking.\n\n' +
          'Advance a stage only when its tasks are genuinely done. The checklist is ' +
          'there to catch the thing you would otherwise forget at 11pm.',
      },
      {
        id: 'demo_resource_shoot_day_checklist',
        title: 'Shoot-day gear checklist',
        description: 'Pack list and pre-flight checks for session day.',
        category: 'checklists',
        kind: 'checklist',
        favorite: true,
        items: [
          'Two bodies, batteries charged (4+ spares)',
          'Cards formatted, spares in the front pocket',
          'Primary lenses cleaned; check the sensor for dust',
          'Speedlight plus spare AAs',
          'Reflector',
          'Tripod if the venue is dark',
          'Timeline printed and in the bag',
          'Family-photo list',
          'Venue contact number saved to the phone',
          'Second shooter briefed',
          'Water, food, comfortable shoes, rain shell',
          'Back up both cards before leaving site',
        ],
        note:
          'CAMERA\n- Two bodies, batteries charged (4+ spares)\n' +
          '- Cards formatted, spares in the front pocket\n' +
          '- Primary lenses cleaned; check for dust on the sensor\n\n' +
          'LIGHT\n- Speedlight plus spare AAs\n- Reflector\n- Tripod if the venue is dark\n\n' +
          'ADMIN\n- Timeline printed and in the bag\n- Family-photo list\n' +
          '- Venue contact number saved to the phone\n- Second shooter briefed\n\n' +
          'PERSONAL\n- Water and food\n- Comfortable shoes\n- Rain shell\n\n' +
          'BEFORE LEAVING SITE\n- Back up both cards to the laptop or SSD\n' +
          '- Confirm the count matches\n- Never format a card on site',
      },
      {
        id: 'demo_resource_wedding_timeline',
        title: 'Wedding day timeline template',
        description: 'A sensible default timeline to adapt per couple.',
        category: 'checklists',
        note:
          'Working backwards from a 4:30pm ceremony:\n\n' +
          '12:30 Arrive, detail shots (dress, rings, invitation)\n' +
          '13:15 Getting-ready coverage\n' +
          '14:15 First look\n' +
          '14:45 Couple portraits\n' +
          '15:30 Wedding party\n' +
          '16:00 Hide guests arriving; final ceremony details\n' +
          '16:30 Ceremony\n' +
          '17:15 Family photos (list in hand, someone to gather people)\n' +
          '17:45 Golden-hour couple portraits (15 minutes, non-negotiable)\n' +
          '18:15 Reception details before guests enter\n' +
          '18:30 Dinner and toasts\n' +
          '20:00 First dance, open dancing\n' +
          '21:30 Coverage ends or night portraits\n\n' +
          'Always add 15 minutes of slack before the ceremony. It gets used.',
      },
      {
        id: 'demo_resource_contract_checklist',
        title: 'Contract essentials',
        description: 'What every client agreement should cover.',
        category: 'contracts',
        note:
          '- Names, date, location, and exact hours of coverage\n' +
          '- Total fee, retainer amount, and payment schedule\n' +
          '- Deliverables: image count, format, delivery window\n' +
          '- Licence and usage terms (and duration, for brand work)\n' +
          '- Cancellation and rescheduling terms on both sides\n' +
          '- Illness or emergency substitution clause\n' +
          '- Model release and portfolio usage permission\n' +
          '- Copyright retention statement\n' +
          '- Late-payment terms\n' +
          '- Limit of liability\n\n' +
          'Have a lawyer review the template once. It is the cheapest insurance in ' +
          'this business.',
      },
      {
        id: 'demo_resource_pricing_notes',
        title: 'Pricing structure notes',
        description: 'Current packages and the reasoning behind them.',
        category: 'pricing',
        note:
          'PORTRAIT\nMini (30 min, 15 images) — 350\n' +
          'Standard (60 min, 35 images) — 650\n' +
          'Extended (90 min, 60 images, two locations) — 950\n\n' +
          'WEDDING\nHalf day (6 hours) — 3,800\n' +
          'Full day (10 hours, second shooter) — 6,800\n' +
          'Full day plus album — 7,600\n\n' +
          'BRAND\nHalf day (40 images, 6-month licence) — 2,400\n' +
          'Full day (60 images, 12-month licence) — 3,950\n' +
          'Add extended licence — 25% of the session fee\n\n' +
          'RULES\n- Retainer is 30%, non-refundable, due with the signed contract.\n' +
          '- Travel beyond 40 miles is billed per mile.\n' +
          '- Raise prices once a year, not per enquiry.\n' +
          '- Never discount; add or remove scope instead.',
      },
      {
        id: 'demo_resource_editing_workflow',
        title: 'Editing workflow',
        description: 'From card to delivered gallery, in order.',
        category: 'guides',
        note:
          '1. Ingest to the working drive; second copy to the archive drive.\n' +
          '2. Verify counts before formatting anything.\n' +
          '3. First pass: flag keepers only, no rejects, no thinking.\n' +
          '4. Second pass: narrow flagged to the final count.\n' +
          '5. Edit one hero frame, then sync settings across similar light.\n' +
          '6. Refine individually; retouch only what was agreed.\n' +
          '7. Export web-size proofs; sleep on it.\n' +
          '8. Final review at 100% for focus and skin tone.\n' +
          '9. Export full-size plus print files.\n' +
          '10. Upload, test the download link, then deliver.',
      },
      {
        id: 'demo_resource_backup_policy',
        title: 'Backup policy',
        description: 'The 3-2-1 rule, applied to a photography business.',
        category: 'guides',
        note:
          'THREE copies of everything, on TWO kinds of media, with ONE off site.\n\n' +
          '- On site: working SSD plus a mirrored archive drive.\n' +
          '- Off site: rotating drive kept away from the studio.\n' +
          '- Cards are never formatted until two copies exist and are verified.\n' +
          '- Delivered galleries are archived per year, per client.\n' +
          '- Export a StudioOS backup on the first of every month.\n\n' +
          'The day you lose a wedding is the day the business ends. Be boring about ' +
          'this.',
      },
      {
        id: 'demo_resource_lab_portal',
        title: 'Print lab ordering portal',
        description: 'Where album and print orders are placed.',
        category: 'personal',
        kind: 'link',
        link: 'https://portal.northlightlab.example/orders',
        note:
          'Account is under the studio email. Turnaround is 5 working days for prints, ' +
          '3 weeks for albums. Order album proofs before promising a delivery date.',
      },
      {
        id: 'demo_resource_contract_template',
        title: 'Client agreement template (2026).docx',
        description: 'The current contract template used for every booking.',
        category: 'contracts',
        kind: 'file',
        link: '~/Studio/Admin/Contracts/client-agreement-2026.docx',
        note:
          'Reviewed by a lawyer in January 2026. Editable copy — duplicate it per ' +
          'client rather than editing the original. A signed PDF of each contract is ' +
          'filed alongside the project folder.',
      },
      {
        id: 'demo_resource_client_faq',
        title: 'Client FAQ answers',
        description: 'Stock answers to the questions that come up every time.',
        category: 'personal',
        note:
          '"How many photos do we get?" — A number is in your package, but I deliver ' +
          'every frame worth keeping rather than padding to a target.\n\n' +
          '"How long until we see them?" — Proofs in two weeks, the full gallery in ' +
          'four. Weddings can run to six in peak season, and I will tell you upfront.\n\n' +
          '"Can we get the raw files?" — No, in the same way a chef does not send home ' +
          'the raw ingredients. The edit is part of the work you hired me for.\n\n' +
          '"What if it rains?" — Light rain is often the best light of the day. If it ' +
          'is genuinely unsafe, we reschedule at no cost.\n\n' +
          '"We are awkward in front of a camera." — Everyone says this, and it is ' +
          'never true by the twenty-minute mark. I will direct you the whole way.',
      },
      {
        id: 'demo_resource_second_shooter',
        title: 'Second shooter brief',
        description: 'What to send an assistant before a wedding.',
        category: 'checklists',
        kind: 'checklist',
        items: [
          'Send the timeline with your arrival time (48 hours before)',
          'Send addresses and parking notes',
          'Confirm dress code: all black, comfortable shoes',
          'Agree which cards to hand over and when',
          'You cover the partner getting ready',
          'Ceremony: stay at the back, longer lens, reaction shots',
          'Family photos: gather people, do not shoot over my shoulder',
          'Reception: candids and details while I cover the formal moments',
          'Match my white balance preset',
          'No posting before I do',
          'Cards stay with me at the end of the night',
        ],
        note:
          'SEND 48 HOURS BEFORE\n- Timeline with your arrival time\n' +
          '- Addresses and parking notes\n- Dress code (all black, comfortable)\n' +
          '- Which cards to hand over and when\n\n' +
          'ON THE DAY\n- You cover the partner getting ready\n' +
          '- During the ceremony: stay at the back, longer lens, reaction shots\n' +
          '- Family photos: gather people, do not shoot over my shoulder\n' +
          '- Reception: candids and details while I cover the formal moments\n\n' +
          'RULES\n- Match my white balance preset\n- No posting before I do\n' +
          '- Cards stay with me at the end of the night',
      },
    ];

    return blueprint.map((r) => ({
      id: r.id,
      title: r.title,
      description: r.description,
      category: r.category,
      // Most bundled resources are prose; a couple are checklists or links, so
      // every resource type is represented in the demo workspace.
      kind: r.kind || 'text',
      link: r.link || null,
      note: r.note || null,
      items: (r.items || []).map((label, index) => ({
        id: `${r.id}_item_${index + 1}`,
        label,
        order: index,
      })),
      favorite: !!r.favorite,
      archived: false,
      source: CONTENT_SOURCE.BUNDLED,
      createdAt: created,
      updatedAt: created,
    }));
  }

  /* ----------------------------------------------------------------------- */
  /* The workspace                                                           */
  /* ----------------------------------------------------------------------- */

  /**
   * Build the complete demo workspace.
   * @param {Date} [referenceDate] — anchor for all relative dates (defaults to now)
   * @returns {Object} envelope-shaped workspace (normalized by the storage layer)
   */
  function create(referenceDate) {
    const clock = makeClock(referenceDate);
    const created = clock.stamp(-210, 9);

    return {
      kind: 'studioos.backup',
      version: config.schemaVersion,
      exportedAt: null,
      meta: {
        appName: config.appName,
        appVersion: config.version,
        createdAt: created,
        updatedAt: clock.stamp(0, 9),
      },
      studioProfile: {
        studioName: 'Northlight Studio',
        ownerName: 'Robin Vale',
        contactEmail: 'hello@northlightstudio.example',
        contactPhone: '+1 (503) 555-0142',
        website: 'northlightstudio.example',
        location: 'Portland, Oregon',
        logoOrInitials: 'NS',
      },
      settings: {
        theme: THEME.SYSTEM,
        // Left false so a fresh install still gets the first-run introduction.
        onboardingDismissed: false,
        defaultProjectType: 'portrait',
        currency: 'USD',
        lastExportAt: null,
        preferences: {},
      },
      stages: createStages(),
      projects: createProjects(clock),
      prompts: createPrompts(clock),
      resources: createResources(clock),
    };
  }

  /** The bundled prompt library on its own, for "restore starter prompts". */
  function createBundledPrompts(referenceDate) {
    return createPrompts(makeClock(referenceDate));
  }

  StudioOS.seedData = { create, createStages, createBundledPrompts };
})((window.StudioOS = window.StudioOS || {}));
