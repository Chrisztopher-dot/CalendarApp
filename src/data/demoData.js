/**
 * Rich demo dataset dynamically generated around the user's current date for Loom.
 * Populates calendar events (with energy tags & Pomodoro focus blocks),
 * 3x daily moods with meaningful correlation signals (e.g. Outdoors -> higher evening mood),
 * goals across all horizons & sections, daily habits with streaks, journal entries, and PNG photos.
 */

function offsetDate(baseDate, daysOffset) {
  const d = new Date(baseDate);
  d.setDate(d.getDate() + daysOffset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function generateDemoData(userEmail = 'demo@organizer.app') {
  const today = new Date();
  const todayStr = offsetDate(today, 0);

  // Generate 15 days of mood tracking history (3 check-ins per day) with realistic correlations
  const moods = [];

  for (let i = -14; i <= 0; i++) {
    const dStr = offsetDate(today, i);
    const hasOutdoors = i % 2 === 0;

    // Morning check-in
    moods.push({
      id: `mood-${dStr}-morning`,
      date: dStr,
      slot: 'morning',
      score: Math.min(5, Math.max(1, i % 3 === 0 ? 4 : i % 5 === 0 ? 2 : 3)),
      activities: hasOutdoors ? ['rest', 'food', 'outdoors'] : ['rest', 'food', 'reading'],
      note: i === 0 ? 'Woke up feeling refreshed with morning coffee and sunlight.' : 'Early start and quiet morning routine.'
    });

    // Afternoon check-in
    moods.push({
      id: `mood-${dStr}-afternoon`,
      date: dStr,
      slot: 'afternoon',
      score: Math.min(5, Math.max(1, hasOutdoors ? 4 : (i % 4 === 0 ? 2 : 3))),
      activities: hasOutdoors ? ['work', 'outdoors', 'socialize'] : ['work', 'food'],
      note: i === 0 ? 'Productive architecture review with the team.' : 'Completed deep work sprint before fika.'
    });

    // Evening check-in (strong positive signal on Outdoors / Workout days)
    const eveningScore = hasOutdoors ? (i % 4 === 0 ? 5 : 4) : (i % 3 === 0 ? 3 : 2);
    moods.push({
      id: `mood-${dStr}-evening`,
      date: dStr,
      slot: 'evening',
      score: Math.min(5, Math.max(1, eveningScore)),
      activities: hasOutdoors
        ? ['friends', 'food', 'workout', 'outdoors']
        : ['home', 'gaming'],
      note: i === 0 ? 'Cooked Swedish salmon dinner with friends after an evening walk.' : 'Unwound calmly and read a few chapters.'
    });
  }

  // Calendar Events across sections with energy tags + morning Pomodoro focus blocks
  const events = [
    {
      id: 'evt-1',
      title: 'Q3 Architectural Review',
      date: todayStr,
      startTime: '10:00',
      endTime: '11:30',
      section: 'Work',
      energy: 'draining',
      description: 'Discuss EC2 deployment, containerization, and IndexedDB caching strategy.'
    },
    {
      id: 'evt-pomo-today',
      title: '⏱️ Ship Loom Design System (25m)',
      date: todayStr,
      startTime: '09:00',
      endTime: '09:25',
      section: 'Work',
      energy: 'neutral',
      description: 'Logged from Focus Timer.'
    },
    {
      id: 'evt-2',
      title: 'Fika & Team Catch-up',
      date: todayStr,
      startTime: '14:30',
      endTime: '15:15',
      section: 'Activities',
      energy: 'energizing',
      description: 'Traditional Swedish cinnamon buns and strategy brainstorm.'
    },
    {
      id: 'evt-3',
      title: 'Gym: Upper Body & Cardio',
      date: todayStr,
      startTime: '18:00',
      endTime: '19:15',
      section: 'Health',
      energy: 'energizing',
      description: 'Bench press, pull-ups, and 20 min interval running.'
    },
    {
      id: 'evt-4',
      title: 'Guitar Jam Session',
      date: offsetDate(today, 1),
      startTime: '19:00',
      endTime: '20:30',
      section: 'Hobbies',
      energy: 'energizing',
      description: 'Practicing acoustic fingerstyle songs.'
    },
    {
      id: 'evt-5',
      title: 'Sprint Planning & Backlog Grooming',
      date: offsetDate(today, 2),
      startTime: '09:30',
      endTime: '11:00',
      section: 'Work',
      energy: 'draining',
      description: 'Plan upcoming 2-week deliverable sprints.'
    },
    {
      id: 'evt-6',
      title: 'Pottery & Ceramic Workshop',
      date: offsetDate(today, 3),
      startTime: '13:00',
      endTime: '16:00',
      section: 'Production',
      energy: 'energizing',
      description: 'Glazing modern minimalist coffee mugs and vases.'
    },
    {
      id: 'evt-7',
      title: 'Trail Run in Djurgården Nature Reserve',
      date: offsetDate(today, 4),
      startTime: '08:30',
      endTime: '10:00',
      section: 'Health',
      energy: 'energizing',
      description: '10km morning run along scenic waterways.'
    },
    {
      id: 'evt-8',
      title: 'Dinner Party at Archipelago House',
      date: offsetDate(today, 5),
      startTime: '18:30',
      endTime: '22:30',
      section: 'Activities',
      energy: 'energizing',
      description: 'Seafood platter, sauna, and watching the sunset.'
    },
    {
      id: 'evt-9',
      title: 'Audio Production: Ambient Synth Track',
      date: offsetDate(today, -2),
      startTime: '15:00',
      endTime: '18:00',
      section: 'Production',
      energy: 'energizing',
      description: 'Arranging analog synth stems and reverb buses.'
    },
    // Recent Pomodoro sessions in the 09:00-11:30 window so Best Focus Window lights up
    {
      id: 'evt-pomo-1',
      title: '⏱️ Deep Work: Telemetry Pipeline (25m)',
      date: offsetDate(today, -1),
      startTime: '09:15',
      endTime: '09:40',
      section: 'Work',
      energy: 'neutral',
      description: 'Logged from Focus Timer.'
    },
    {
      id: 'evt-pomo-2',
      title: '⏱️ Refactor IndexedDB Layer (25m)',
      date: offsetDate(today, -3),
      startTime: '10:00',
      endTime: '10:25',
      section: 'Work',
      energy: 'neutral',
      description: 'Logged from Focus Timer.'
    },
    {
      id: 'evt-pomo-3',
      title: '⏱️ Write Vitest Coverage (25m)',
      date: offsetDate(today, -4),
      startTime: '09:30',
      endTime: '09:55',
      section: 'Work',
      energy: 'neutral',
      description: 'Logged from Focus Timer.'
    },
    {
      id: 'evt-pomo-4',
      title: '⏱️ Review Security Headers (25m)',
      date: offsetDate(today, -5),
      startTime: '10:45',
      endTime: '11:10',
      section: 'Work',
      energy: 'neutral',
      description: 'Logged from Focus Timer.'
    },
    {
      id: 'evt-heavy-1',
      title: 'Incident Post-Mortem Workshop',
      date: offsetDate(today, -1),
      startTime: '13:00',
      endTime: '14:30',
      section: 'Work',
      energy: 'draining',
      description: 'Root cause review and SLO action items.'
    },
    {
      id: 'evt-heavy-2',
      title: 'Budget & Roadmap Alignment',
      date: offsetDate(today, -1),
      startTime: '15:00',
      endTime: '16:30',
      section: 'Work',
      energy: 'draining',
      description: 'Quarterly planning across engineering & cloud infra.'
    },
    {
      id: 'evt-heavy-3',
      title: 'Vendor Compliance Audit',
      date: offsetDate(today, -1),
      startTime: '16:45',
      endTime: '18:00',
      section: 'Work',
      energy: 'draining',
      description: 'Finalizing encryption and data retention checklist.'
    }
  ];

  // Daily habits with active streaks
  const habits = [
    {
      id: 'hab-1',
      title: '15 min morning daylight walk',
      section: 'Health',
      completedDates: [-6, -5, -4, -3, -2, -1, 0].map((d) => offsetDate(today, d)),
    },
    {
      id: 'hab-2',
      title: 'Read 20 pages before bed',
      section: 'Hobbies',
      completedDates: [-4, -3, -2, -1].map((d) => offsetDate(today, d)),
    },
    {
      id: 'hab-3',
      title: 'Inbox zero & evening shutdown',
      section: 'Work',
      completedDates: [-5, -3, -2, -1].map((d) => offsetDate(today, d)),
    },
  ];

  // Goals (Yearly, Monthly, Weekly) across Work / Health / Activities / Hobbies / Production
  const goals = [
    {
      id: 'goal-y-1',
      title: 'Run Stockholm Half-Marathon under 1h 45m',
      period: 'yearly',
      section: 'Health',
      targetDate: offsetDate(today, 120),
      completed: false,
      progress: 65,
      notes: 'Weekly mileage currently at 35km. Long runs feel steady.'
    },
    {
      id: 'goal-y-2',
      title: 'Launch SaaS product on AWS with 1,000 active users',
      period: 'yearly',
      section: 'Work',
      targetDate: offsetDate(today, 180),
      completed: false,
      progress: 45,
      notes: 'Frontend & local-first storage layer completed; hardening EC2 infra.'
    },
    {
      id: 'goal-y-3',
      title: 'Master Swedish conversational fluency (C1 level)',
      period: 'yearly',
      section: 'Hobbies',
      targetDate: offsetDate(today, 90),
      completed: false,
      progress: 75,
      notes: 'Listening to Swedish podcasts daily and speaking at work.'
    },
    {
      id: 'goal-m-1',
      title: 'Complete 16 strength training workouts',
      period: 'monthly',
      section: 'Health',
      targetDate: offsetDate(today, 20),
      completed: false,
      progress: 70,
      notes: '11/16 sessions logged so far this month.'
    },
    {
      id: 'goal-m-2',
      title: 'Produce and master 2 ambient music tracks',
      period: 'monthly',
      section: 'Production',
      targetDate: offsetDate(today, 15),
      completed: false,
      progress: 50,
      notes: 'Track 1 mixed; working on vocals and mastering.'
    },
    {
      id: 'goal-m-3',
      title: 'Read 2 non-fiction books on systems thinking',
      period: 'monthly',
      section: 'Activities',
      targetDate: offsetDate(today, 18),
      completed: true,
      progress: 100,
      updatedAt: todayStr,
      notes: 'Finished Thinking in Systems and Antifragile.'
    },
    {
      id: 'goal-w-1',
      title: 'Ship Loom v2 release build',
      period: 'weekly',
      section: 'Work',
      targetDate: offsetDate(today, 3),
      completed: false,
      progress: 85,
      notes: 'Design system, Energy Budget, and BYOK assistant finalized.'
    },
    {
      id: 'goal-w-2',
      title: 'Daily 3x mood reflection streak',
      period: 'weekly',
      section: 'Health',
      targetDate: offsetDate(today, 4),
      completed: false,
      progress: 90,
      notes: 'Consistently tracking Morning, Afternoon, and Evening.'
    },
    {
      id: 'goal-w-3',
      title: 'Host Swedish Fika evening with friends',
      period: 'weekly',
      section: 'Activities',
      targetDate: offsetDate(today, 2),
      completed: false,
      progress: 50,
      notes: 'Cardamom buns prepped and coffee beans roasted.'
    }
  ];

  // Notes / Journal
  const notes = [
    {
      id: 'note-1',
      title: 'Reflections on Sustainable Routine & Energy',
      content: `### Energy Management Principles\n\n1. **Morning Light & Movement**: 15 minutes of outdoor light right after waking.\n2. **Deep Work Sprints**: Max 90-minute uninterrupted focus blocks.\n3. **Swedish Fika Culture**: Regular intentional breaks with coffee and conversation reset cognitive fatigue.\n4. **Evening Wind-down**: Disconnect screens 1 hour before sleep.`,
      section: 'Health',
      date: todayStr,
      updatedAt: todayStr
    },
    {
      id: 'note-2',
      title: 'Architecture Blueprint: Local-First Personal OS',
      content: `### Key Advantages of Static Client Architecture\n\n- **Zero Server State**: Eliminates database maintenance, operational toil, and cloud bills.\n- **True Privacy**: User data stays strictly in client-side \`IndexedDB\` partitioned by user email.\n- **BYOK AI Optionality**: Prompts never leave the browser unless the user supplies their own key.\n- **Cost Efficiency**: Runs effortlessly on AWS \`t4g.nano\`/\`t3.micro\` or any CDN.`,
      section: 'Work',
      date: offsetDate(today, -2),
      updatedAt: offsetDate(today, -2)
    },
    {
      id: 'note-3',
      title: 'Woodworking & Studio Design Ideas',
      content: `Planning a custom birch plywood standing desk with integrated cable channels and magnetic tool rack. Inspired by Scandinavian minimalist ergonomics.`,
      section: 'Production',
      date: offsetDate(today, -5),
      updatedAt: offsetDate(today, -5)
    }
  ];

  // Sample Media items (compact base64 PNG data URLs — safe for isSafeImageDataUrl, download & backup round-trip)
  const samplePngPlaceholder1 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGAAAABACAIAAABqVuVZAAABrklEQVR42u3QWSuEARTG8afc2/dtMOPDuSciIiIiIkRki4iI7NvY97HvPoobF+NGpjOv99U5Q0/9rs95+iO+dJEESChbIgESypdJgMSKFRIgsXKVBEiqWiMBkqrXSIDkmnUSILl2gwRIqdskAVLqt0iA1IZtEiCtMUgCpDXtkADpzbskQHrLHgmQ0bofC96Dge9iYRgy2vZtRUzzJZPpPGS2HxiKWifMcCEyOw6tOKzz2choJLI6j0z8qE6YyU5kdR3rc1Hns5H6VGR3n+hzHUh/KnJ6TpW5rhOmvBY5vWfKvAbSXYvcvnNlHgMpr0Vu/4Uyr4F01yJvIKTMYyDltcgbDCnzGkh3LfKHLpV5DKS8FvnDV/rc11GfCt/otT7XgfSnwjd2Y8JNHYudKBi/tfKjOlYjUThxZ8hhHcOFKJy8txW9juk8FE09xIKIaWJhGIqmH0kA/8wTCeCffSIBAnPPJEBg/sWjuJIRJ7w/MvmI4oVXdxyu/O5vfcSXQ4tvUbleGWG3g3fmH/GL7/8lBmIgBmIgBmIgBmIgBiIGYiAGYiAGYiAGYiBiIAb6NR840BycOeY78wAAAABJRU5ErkJggg==';

  const samplePngPlaceholder2 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGAAAABACAIAAABqVuVZAAACHElEQVR42u3Q2U4UQRgF4HOj14obbrjhhhu4cOM7+B4+BtvIMCyjw0wiyiaooIIKKvh2dlKk01ZXn6puO1F7TvLdTCfnzF8HR36OCIGj+yNCoGd/VAj07I0KgWN7Y0Lg+I8xIXDi+7gQGsg30Mlv40Lg1O6EEOjdnRACvTs1IXB6pyYEznytCYGzX54JoYF8A537PCkEzm9PCoG+7boQ6NuqC4ELW3UhcPHTlBC49HFKiGighhC4/KEhBK5sNoRA/+a0EOjfmBYCVzdmhMC19zNC4Pq7WSE0kG+gG29nhcDN9TkhMLA+JwQG1ppC4NZaUwjcftOMHeo8Tf4srEo9uLP63IhajPhLMRXrgdXyhzdVrwd3V15YLUb0Pa9K9uDesrso+p5XJXvgbDEGl1vhqtrjHujwk8cHXUutEFbKcVN2NkpZPextrlTWPaW8C84Ww/wcWmpxzlSaMxunhgLWiXuSqax7ynqXf6D7i/Nc4EDObJyKe7ysVNY9Zb0LWS3Jrgev57OQVJqVDUzxC533eFPh7wJp+b2rneZNuTY6yOZK8QutewJTge8KHSjy8FU7KTCVZuIlDmTdk2sg77vAW5JdjxbaSYGptChbIMX/K74nVyrkXfC2JLuGFzpGrlT4xX8rRd6FvH8//LLzLz+1cCrrXQhpcV7QJSkEtlhd3ZPSQKUOZLryRv7rFAp0dRUNpIE0kAbSQBpIA1XWL46nKBDfymUaAAAAAElFTkSuQmCC';

  const media = [
    {
      id: 'media-1',
      title: 'Archipelago Sunset Kayak',
      dataUrl: samplePngPlaceholder1,
      thumbnailUrl: samplePngPlaceholder1,
      date: offsetDate(today, -3),
      createdAt: offsetDate(today, -3),
      section: 'Activities',
      type: 'image'
    },
    {
      id: 'media-2',
      title: 'Morning Forest Trail',
      dataUrl: samplePngPlaceholder2,
      thumbnailUrl: samplePngPlaceholder2,
      date: offsetDate(today, -7),
      createdAt: offsetDate(today, -7),
      section: 'Health',
      type: 'image'
    }
  ];

  return {
    user: {
      email: userEmail,
      name: 'Demo Explorer',
      isDemo: true
    },
    events,
    moods,
    goals,
    notes,
    media,
    habits,
    calendarFeeds: [],
    settings: {
      theme: 'dark',
      defaultCalendarView: 'month',
      solarCity: 'stockholm',
      energyCapacity: 4,
      dailyFocus: {
        [todayStr]: 'Ship Loom v2 with quiet luxury craft and zero lint issues.'
      }
    }
  };
}
