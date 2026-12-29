/**
 * Rich demo dataset dynamically generated around the user's current date.
 * Populates calendar events, 3x daily moods with activities, goals across all horizons & sections,
 * journal entries, and photo memories.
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

  // Generate 15 days of mood tracking history (3 check-ins per day)
  const moods = [];

  for (let i = -14; i <= 0; i++) {
    const dStr = offsetDate(today, i);
    
    // Day cycle pattern: creating realistic waves for the mood curve
    const cycle = Math.sin((i + 14) * 0.7) * 1.5;
    const baseScore = Math.min(5, Math.max(1, Math.round(3.5 + cycle + (Math.random() * 0.8 - 0.4))));

    // Morning check-in
    moods.push({
      id: `mood-${dStr}-morning`,
      date: dStr,
      slot: 'morning',
      score: Math.min(5, Math.max(1, baseScore + (i % 2 === 0 ? 0 : -1))),
      activities: ['rest', 'food', (i % 3 === 0 ? 'workout' : 'reading')],
      note: i === 0 ? 'Woke up feeling refreshed with morning coffee.' : 'Early start and mindfulness meditation.'
    });

    // Afternoon check-in
    moods.push({
      id: `mood-${dStr}-afternoon`,
      date: dStr,
      slot: 'afternoon',
      score: baseScore,
      activities: ['work', (i % 2 === 0 ? 'socialize' : 'food'), 'outdoors'],
      note: i === 0 ? 'Productive project review with team.' : 'Completed focused coding block.'
    });

    // Evening check-in
    moods.push({
      id: `mood-${dStr}-evening`,
      date: dStr,
      slot: 'evening',
      score: Math.min(5, Math.max(1, baseScore + (i % 4 === 0 ? 1 : 0))),
      activities: ['friends', 'food', 'home', (i % 2 === 0 ? 'workout' : 'gaming')],
      note: i === 0 ? 'Cooked Swedish salmon dinner with friends.' : 'Relaxing evening walk under northern skies.'
    });
  }

  // Calendar Events across sections
  const events = [
    {
      id: 'evt-1',
      title: 'Q3 Architectural Review',
      date: todayStr,
      startTime: '10:00',
      endTime: '11:30',
      section: 'Work',
      description: 'Discuss EC2 deployment, containerization, and data caching strategy.'
    },
    {
      id: 'evt-2',
      title: 'Fika & Team Catch-up',
      date: todayStr,
      startTime: '14:30',
      endTime: '15:15',
      section: 'Activities',
      description: 'Traditional Swedish cinnamon buns and strategy brainstorm.'
    },
    {
      id: 'evt-3',
      title: 'Gym: Upper Body & Cardio',
      date: todayStr,
      startTime: '18:00',
      endTime: '19:15',
      section: 'Health',
      description: 'Bench press, pull-ups, and 20 min interval running.'
    },
    {
      id: 'evt-4',
      title: 'Guitar Jam Session',
      date: offsetDate(today, 1),
      startTime: '19:00',
      endTime: '20:30',
      section: 'Hobbies',
      description: 'Practicing acoustic fingerstyle songs.'
    },
    {
      id: 'evt-5',
      title: 'Sprint Planning & Backlog Grooming',
      date: offsetDate(today, 2),
      startTime: '09:30',
      endTime: '11:00',
      section: 'Work',
      description: 'Plan upcoming 2-week deliverable sprints.'
    },
    {
      id: 'evt-6',
      title: 'Pottery & Ceramic Workshop',
      date: offsetDate(today, 3),
      startTime: '13:00',
      endTime: '16:00',
      section: 'Production',
      description: 'Glazing modern minimalist coffee mugs and vases.'
    },
    {
      id: 'evt-7',
      title: 'Trail Run in Djurgården Nature Reserve',
      date: offsetDate(today, 4),
      startTime: '08:30',
      endTime: '10:00',
      section: 'Health',
      description: '10km morning run along scenic waterways.'
    },
    {
      id: 'evt-8',
      title: 'Dinner Party at Archipelago House',
      date: offsetDate(today, 5),
      startTime: '18:30',
      endTime: '22:30',
      section: 'Activities',
      description: 'Seafood platter, sauna, and watching the sunset.'
    },
    {
      id: 'evt-9',
      title: 'Audio Production: Ambient Synth Track',
      date: offsetDate(today, -2),
      startTime: '15:00',
      endTime: '18:00',
      section: 'Production',
      description: 'Arranging analog synth stems and reverb buses.'
    }
  ];

  // Goals (Yearly, Monthly, Weekly) across Work / Health / Activities / Hobbies / Production
  const goals = [
    // Yearly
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
      progress: 40,
      notes: 'Frontend & storage layer completed; deploying EC2 infrastructure.'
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

    // Monthly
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
      notes: 'Finished Thinking in Systems and Antifragile.'
    },

    // Weekly
    {
      id: 'goal-w-1',
      title: 'Ship Calendar Organizer EC2 release build',
      period: 'weekly',
      section: 'Work',
      targetDate: offsetDate(today, 3),
      completed: false,
      progress: 85,
      notes: 'Docker configuration and responsive curve chart finalized.'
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
      title: 'Architecture Blueprint: Zero-Backend Calendar on AWS EC2',
      content: `### Key Advantages of Static Client Architecture\n\n- **Zero Server State**: Eliminates database maintenance, security vulnerabilities, and connection pooling issues.\n- **True Privacy**: User data stays strictly in client-side \`localStorage\` partitioned by user email.\n- **Blazing Fast**: Assets served instantly by Nginx cached on EC2.\n- **Cost Efficiency**: Can run reliably on AWS t4g.nano/t3.micro free tier indefinitely.`,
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
    settings: {
      theme: 'dark',
      defaultCalendarView: 'month'
    }
  };
}
