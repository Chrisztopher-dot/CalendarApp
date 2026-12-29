import { format } from 'date-fns';
import { idbGet, idbSet, idbDelete } from './idbStorage.js';
import { getLanguageInfo } from '../i18n/languages.js';
import { expandEventsForRange } from '../utils/recurrence.js';
import { calculateDailyEnergyBudget, resolveEnergyCapacity } from './energyBudget.js';
import { generateOnDeviceInsights } from './analyticsEngine.js';

/**
 * Loom Assistant — Provider/Adapter Pattern with BYOK & Zero-Cost Local Demo Fallback.
 *
 * Security & Privacy guarantees:
 * 1. API keys are stored strictly in a dedicated IndexedDB record (`loom_ai_config`),
 *    NEVER in localStorage, NEVER in JSON/gzip/encrypted backups, and NEVER logged.
 * 2. When no API key is configured (default), prompts never leave the browser:
 *    responses are generated deterministically on-device over opted-in context only.
 * 3. Action cards emitted by any adapter pass through a strict allowlist validator.
 */

export const AI_CONFIG_IDB_KEY = 'loom_ai_config';
const ALLOWED_ACTION_TYPES = new Set([
  'create_event',
  'start_pomodoro',
  'save_journal',
  'open_ritual',
  'open_weekly_review',
]);

export const DEFAULT_AI_CONFIG = {
  provider: 'local', // 'local' | 'gemini' | 'openai'
  apiKey: '',
  endpoint: 'https://api.openai.com/v1/chat/completions',
  model: '',
};

export function isValidAiEndpoint(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol === 'https:') return true;
    // Allow plain HTTP solely for local developer models (Ollama / LM Studio)
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost')
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export async function loadAiConfig() {
  const stored = await idbGet(AI_CONFIG_IDB_KEY);
  if (!stored || typeof stored !== 'object') {
    return { ...DEFAULT_AI_CONFIG };
  }
  return {
    provider: ['local', 'gemini', 'openai'].includes(stored.provider) ? stored.provider : 'local',
    apiKey: typeof stored.apiKey === 'string' ? stored.apiKey : '',
    endpoint:
      typeof stored.endpoint === 'string' && stored.endpoint.trim()
        ? stored.endpoint.trim()
        : DEFAULT_AI_CONFIG.endpoint,
    model: typeof stored.model === 'string' ? stored.model.trim() : '',
  };
}

export async function saveAiConfig(config) {
  const clean = {
    provider: ['local', 'gemini', 'openai'].includes(config?.provider) ? config.provider : 'local',
    apiKey: typeof config?.apiKey === 'string' ? config.apiKey.trim() : '',
    endpoint:
      typeof config?.endpoint === 'string' && config.endpoint.trim()
        ? config.endpoint.trim()
        : DEFAULT_AI_CONFIG.endpoint,
    model: typeof config?.model === 'string' ? config.model.trim() : '',
  };
  await idbSet(AI_CONFIG_IDB_KEY, clean);
  return clean;
}

export async function clearAiConfig() {
  await idbDelete(AI_CONFIG_IDB_KEY);
  return { ...DEFAULT_AI_CONFIG };
}

/**
 * Strictly opt-in read-only context builder. Only includes sections toggled on by the user.
 */
export function buildAssistantContext(
  userData = {},
  { includeCalendar = true, includeMood = true, includeGoals = true } = {},
  now = new Date()
) {
  const todayStr = format(now, 'yyyy-MM-dd');
  const capacity = resolveEnergyCapacity(userData?.settings);
  const ctx = {
    date: todayStr,
    time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
    includedScopes: [],
  };

  if (includeCalendar) {
    const todayEvents = expandEventsForRange(userData?.events || [], todayStr, todayStr)
      .sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''))
      .map((e) => ({
        title: e.title,
        startTime: e.startTime || '',
        endTime: e.endTime || '',
        section: e.section || 'Work',
        energy: e.energy || 'neutral',
      }));
    const energyBudget = calculateDailyEnergyBudget(todayEvents, capacity, todayStr);
    ctx.calendar = {
      todayEvents,
      energyBudget,
    };
    ctx.includedScopes.push('calendar');
  }

  if (includeMood) {
    const recentMoods = (userData?.moods || [])
      .slice()
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
      .slice(0, 21);
    const avgScore =
      recentMoods.length > 0
        ? Number((recentMoods.reduce((s, m) => s + (Number(m.score) || 0), 0) / recentMoods.length).toFixed(2))
        : null;
    const insights = generateOnDeviceInsights(userData);
    ctx.mood = {
      recentLogCount: recentMoods.length,
      averageScore: avgScore,
      topInsights: insights.slice(0, 3).map((ins) => ({
        id: ins.id,
        titleEn: ins.titleEn,
        detailEn: ins.detailEn,
        titleSv: ins.titleSv,
        detailSv: ins.detailSv,
        metric: ins.metric,
      })),
    };
    ctx.includedScopes.push('mood');
  }

  if (includeGoals) {
    const activeGoals = (userData?.goals || [])
      .filter((g) => !g.completed)
      .slice(0, 6)
      .map((g) => ({
        title: g.title,
        period: g.period || 'weekly',
        section: g.section || 'Work',
        progress: Number(g.progress) || 0,
        targetDate: g.targetDate || '',
      }));
    ctx.goals = {
      activeCount: activeGoals.length,
      activeGoals,
    };
    ctx.includedScopes.push('goals');
  }

  return ctx;
}

/**
 * Validate and sanitize structured action cards returned by any AI adapter.
 */
export function sanitizeAssistantActions(actions) {
  if (!Array.isArray(actions)) return [];
  const clean = [];
  for (const act of actions) {
    if (!act || typeof act !== 'object') continue;
    if (!ALLOWED_ACTION_TYPES.has(act.type)) continue;
    const label = typeof act.label === 'string' && act.label.trim() ? act.label.trim().slice(0, 64) : act.type;
    const payload = act.payload && typeof act.payload === 'object' && !Array.isArray(act.payload)
      ? {
          title: typeof act.payload.title === 'string' ? act.payload.title.slice(0, 120) : undefined,
          startTime: typeof act.payload.startTime === 'string' ? act.payload.startTime.slice(0, 5) : undefined,
          endTime: typeof act.payload.endTime === 'string' ? act.payload.endTime.slice(0, 5) : undefined,
          section: typeof act.payload.section === 'string' ? act.payload.section : undefined,
          energy: ['draining', 'neutral', 'energizing'].includes(act.payload.energy) ? act.payload.energy : undefined,
          content: typeof act.payload.content === 'string' ? act.payload.content.slice(0, 2000) : undefined,
          mode: act.payload.mode === 'evening' ? 'evening' : act.payload.mode === 'morning' ? 'morning' : undefined,
        }
      : {};
    clean.push({ type: act.type, label, payload });
    if (clean.length >= 4) break;
  }
  return clean;
}

/**
 * Deterministic Local Demo / On-Device Fallback Adapter (Zero Cost, Zero Network).
 */
export function createLocalMockAdapter() {
  return {
    id: 'local',
    isMock: true,
    async respond(prompt, context, lang = 'en', t = null) {
      const q = String(prompt || '').toLowerCase();
      const isSv = lang === 'sv';
      const tr = (key, vars, fallback) => {
        if (typeof t === 'function') {
          const val = t(key, vars);
          if (val && val !== key) return val;
        }
        return fallback;
      };
      const lines = [];
      const actions = [];

      const wantsEnergy = /energ|load|overload|tired|break|paus|trött|kapacitet|belast|ermüd|carga|épuis|sliten|kuormit/i.test(q);
      const wantsMood = /mood|correlat|insight|pattern|feel|humör|mönster|insikt|känsl|stimmung|ánimo|humeur|humør|mieliala/i.test(q);
      const wantsFocus = /focus|pomodoro|goal|mål|fokus|plan|priorit|enfoque|objectif|tavoite|ziel/i.test(q);
      const wantsReview = /review|week|ritual|brief|shutdown|vecka|morgon|kväll|woche|semana|semaine|viikko/i.test(q);

      if (wantsReview) {
        lines.push(
          tr(
            'assistantExtra.replyRituals',
            null,
            isSv
              ? 'Här är dina snabbvägar för daglig och veckovis reflektion — allt beräknas lokalt på din enhet.'
              : 'Here are your reflection rituals — computed strictly on-device from your IndexedDB data.'
          )
        );
        actions.push(
          {
            type: 'open_ritual',
            label: tr('assistantExtra.actOpenMorning', null, isSv ? 'Öppna Morgonbrief' : 'Open Morning Brief'),
            payload: { mode: 'morning' },
          },
          {
            type: 'open_weekly_review',
            label: tr('assistantExtra.actStartReview', null, isSv ? 'Starta Veckoreflektion' : 'Start Weekly Review'),
            payload: {},
          }
        );
      } else if (wantsMood && context.mood) {
        const avg = context.mood.averageScore;
        const avgLabel = avg !== null ? `${avg}/5` : '—';
        lines.push(
          tr(
            'assistantExtra.replyMoodAvg',
            { count: context.mood.recentLogCount, avg: avgLabel },
            isSv
              ? `Ditt snitthumör över de senaste ${context.mood.recentLogCount} registreringarna är **${avgLabel}**.`
              : `Your recent average mood across ${context.mood.recentLogCount} check-ins is **${avgLabel}**.`
          )
        );
        if (context.mood.topInsights.length > 0) {
          lines.push('');
          context.mood.topInsights.forEach((ins) => {
            const title = ins.titleKey && typeof t === 'function' ? t(ins.titleKey, ins.params) : (isSv ? ins.titleSv : ins.titleEn);
            const detail = ins.detailKey && typeof t === 'function' ? t(ins.detailKey, ins.params) : (isSv ? ins.detailSv : ins.detailEn);
            lines.push(`- **${title}** — ${detail}`);
          });
        }
        actions.push({
          type: 'save_journal',
          label: tr('assistantExtra.actSaveInsights', null, isSv ? 'Spara insikter i dagboken' : 'Save Insights to Journal'),
          payload: {
            title: tr('assistantExtra.actInsightsTitle', { date: context.date }, isSv ? `Humörinsikter (${context.date})` : `Mood Insights (${context.date})`),
            section: 'Health',
            content: lines.join('\n'),
          },
        });
      } else if (wantsEnergy && context.calendar) {
        const eb = context.calendar.energyBudget;
        if (eb.isOverloaded) {
          lines.push(
            tr(
              'assistantExtra.replyEnergyOver',
              { hours: eb.drainingHours, capacity: eb.capacity },
              isSv
                ? `⚠️ Dagens schema har **${eb.drainingHours}h** krävande händelser (över din kapacitet på ${eb.capacity}h). Överväg att lägga in en återhämtningspaus eller flytta ett möte till imorgon.`
                : `⚠️ Today carries **${eb.drainingHours}h** of draining load (over your ${eb.capacity}h capacity). Consider inserting a recovery break or rolling a low-priority block to tomorrow.`
            )
          );
        } else {
          lines.push(
            tr(
              'assistantExtra.replyEnergyOk',
              { draining: eb.drainingHours, capacity: eb.capacity, energizing: eb.energizingHours },
              isSv
                ? `Din energibudget idag ser balanserad ut: **${eb.drainingHours}h / ${eb.capacity}h** krävande och **${eb.energizingHours}h** energigivande.`
                : `Your energy budget today looks sustainable: **${eb.drainingHours}h / ${eb.capacity}h** draining load and **${eb.energizingHours}h** energizing recovery.`
            )
          );
        }
        actions.push(
          {
            type: 'create_event',
            label: tr('assistantExtra.actRecoveryWalk', null, isSv ? 'Lägg in 20 min återhämtning' : 'Schedule 20m Recovery Walk'),
            payload: {
              title: tr('assistantExtra.actRecoveryTitle', null, isSv ? 'Återhämtningspromenad' : 'Recovery Walk'),
              startTime: '15:30',
              endTime: '15:50',
              section: 'Health',
              energy: 'energizing',
            },
          },
          {
            type: 'start_pomodoro',
            label: tr('assistantExtra.actStartPomodoro', null, isSv ? 'Starta 25m Pomodoro' : 'Start 25m Pomodoro'),
            payload: { title: tr('assistantExtra.focusBlock', null, isSv ? 'Fokuspass' : 'Deep Work Session'), section: 'Work' },
          }
        );
      } else if (wantsFocus && context.goals) {
        const topGoal = context.goals.activeGoals[0];
        if (topGoal) {
          lines.push(
            tr(
              'assistantExtra.replyFocusGoal',
              { title: topGoal.title, progress: topGoal.progress },
              isSv
                ? `Ditt närmaste fokusmål just nu är **${topGoal.title}** (${topGoal.progress}% klart). Ett 25-minuters Pomodoro-pass ger fart utan att belasta energibudgeten.`
                : `Your top active goal is **${topGoal.title}** (${topGoal.progress}% complete). A single 25-minute Pomodoro sprint builds momentum without overloading your day.`
            )
          );
          actions.push(
            {
              type: 'start_pomodoro',
              label: tr('assistantExtra.actStartPomodoro', null, isSv ? `Starta 25m på "${topGoal.title.slice(0, 22)}"` : `Start 25m Pomodoro`),
              payload: { title: topGoal.title, section: topGoal.section },
            },
            {
              type: 'create_event',
              label: tr('assistantExtra.actBlockFocus', null, isSv ? 'Blockera 60 min fokus' : 'Create Calendar Event'),
              payload: {
                title: `🎯 ${topGoal.title}`,
                startTime: '09:00',
                endTime: '10:00',
                section: topGoal.section,
                energy: 'neutral',
              },
            }
          );
        } else {
          lines.push(
            tr(
              'assistantExtra.replyNoGoals',
              null,
              isSv
                ? 'Inga aktiva mål delades i kontexten. Aktivera "Inkludera aktiva mål" eller skapa ett nytt mål.'
                : 'No active goals are in the shared context. Enable "Include Active Goals" or create one first.'
            )
          );
        }
      } else {
        // Comprehensive daily briefing over whatever scopes are opted in
        lines.push(
          tr(
            'assistantExtra.replyBriefTitle',
            { date: context.date },
            isSv ? `### Lokal dagssammanfattning (${context.date})` : `### Local Daily Briefing (${context.date})`
          )
        );
        if (context.calendar) {
          const evs = context.calendar.todayEvents;
          const eb = context.calendar.energyBudget;
          const flag = eb.isOverloaded ? tr('assistantExtra.replyBriefOverload', null, isSv ? ' ⚠️ överlast' : ' ⚠️ overloaded') : '';
          lines.push(
            tr(
              'assistantExtra.replyBriefCal',
              { count: evs.length, draining: eb.drainingHours, capacity: eb.capacity, flag },
              isSv
                ? `- **Kalender:** ${evs.length} händelser idag (${eb.drainingHours}h / ${eb.capacity}h krävande${flag}).`
                : `- **Calendar:** ${evs.length} event${evs.length === 1 ? '' : 's'} today (${eb.drainingHours}h / ${eb.capacity}h draining${flag}).`
            )
          );
        }
        if (context.mood) {
          const topIns = context.mood.topInsights[0];
          const topTitle = topIns
            ? (topIns.titleKey && typeof t === 'function' ? t(topIns.titleKey, topIns.params) : (isSv ? topIns.titleSv : topIns.titleEn))
            : null;
          const extra = topIns ? ` · ${topTitle} (${topIns.metric})` : '';
          lines.push(
            tr(
              'assistantExtra.replyBriefMood',
              { avg: context.mood.averageScore ?? '—', extra },
              isSv
                ? `- **Humör:** snitt ${context.mood.averageScore ?? '—'}/5${extra}.`
                : `- **Mood:** avg ${context.mood.averageScore ?? '—'}/5${extra}.`
            )
          );
        }
        if (context.goals) {
          const extra = context.goals.activeGoals[0]
            ? tr(
                'assistantExtra.replyBriefTopGoal',
                { title: context.goals.activeGoals[0].title },
                isSv ? ` (främst: *${context.goals.activeGoals[0].title}*)` : ` (top: *${context.goals.activeGoals[0].title}*)`
              )
            : '';
          lines.push(
            tr(
              'assistantExtra.replyBriefGoals',
              { count: context.goals.activeCount, extra },
              isSv
                ? `- **Aktiva mål:** ${context.goals.activeCount} st${extra}.`
                : `- **Active goals:** ${context.goals.activeCount}${extra}.`
            )
          );
        }
        if (context.includedScopes.length === 0) {
          lines.push(
            tr(
              'assistantExtra.replyNoScopes',
              null,
              isSv
                ? '_Inga datakällor är valda ovan — slå på minst en växlare för personliga insikter._'
                : '_No context scopes are enabled above — toggle one on for tailored on-device insights._'
            )
          );
        }

        actions.push(
          {
            type: 'start_pomodoro',
            label: tr('assistantExtra.actStartPomodoro', null, isSv ? 'Starta 25m Pomodoro' : 'Start 25m Pomodoro'),
            payload: { title: context.goals?.activeGoals?.[0]?.title || 'Deep Work', section: 'Work' },
          },
          {
            type: 'create_event',
            label: tr('assistantExtra.actAddFocus', null, isSv ? 'Lägg till fokustid' : 'Create Calendar Event'),
            payload: {
              title: tr('assistantExtra.focusBlock', null, isSv ? 'Fokusblock' : 'Focus Block'),
              startTime: '11:00',
              endTime: '11:45',
              section: 'Work',
              energy: 'neutral',
            },
          },
          {
            type: 'save_journal',
            label: tr('assistantExtra.actSaveJournal', null, isSv ? 'Spara i dagboken' : 'Save to Journal'),
            payload: {
              title: tr('assistantExtra.actDailyTitle', { date: context.date }, isSv ? `Dagssammanfattning (${context.date})` : `Daily Brief (${context.date})`),
              section: 'Work',
              content: lines.join('\n'),
            },
          }
        );
      }

      return {
        text: lines.join('\n'),
        actions: sanitizeAssistantActions(actions),
        mode: 'local',
      };
    },
  };
}

function buildSystemInstruction(lang) {
  const aiLangName = getLanguageInfo(lang).aiName;
  return [
    'You are Loom Assistant inside a calm, privacy-first personal OS.',
    `Respond in concise ${aiLangName}.`,
    'Provide grounded, practical advice strictly using the JSON context supplied by the user.',
    'Keep responses brief (under 140 words) and calm in tone.',
  ].join(' ');
}

/**
 * BYOK Google Gemini API Adapter (called directly from the user's browser using their own key).
 */
export function createGeminiAdapter({ apiKey, model = 'gemini-2.5-flash' }) {
  return {
    id: 'gemini',
    isMock: false,
    async respond(prompt, context, lang = 'en', t = null) {
      if (!apiKey) throw new Error('Gemini API key is missing.');
      const tr = (key, fallback) => {
        if (typeof t === 'function') {
          const val = t(key);
          if (val && val !== key) return val;
        }
        return fallback;
      };
      const chosenModel = model || 'gemini-2.5-flash';
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(chosenModel)}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: buildSystemInstruction(lang) }] },
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: `Opted-in user context (JSON):\n${JSON.stringify(context)}\n\nUser question: ${prompt}`,
                },
              ],
            },
          ],
        }),
      });

      if (!res.ok) {
        throw new Error(`Gemini API returned HTTP ${res.status}. Verify your API key and model name.`);
      }
      const data = await res.json();
      const text =
        data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('')?.trim() ||
        tr('assistantExtra.noReply', lang === 'sv' ? 'Inget svar mottogs.' : 'No response received.');

      return {
        text,
        actions: sanitizeAssistantActions([
          {
            type: 'save_journal',
            label: tr('assistantExtra.actSaveJournal', lang === 'sv' ? 'Spara i dagboken' : 'Save to Journal'),
            payload: { title: `Loom Assistant (${context.date})`, section: 'Work', content: text },
          },
          {
            type: 'start_pomodoro',
            label: tr('assistantExtra.actStartPomodoro', lang === 'sv' ? 'Starta 25m Pomodoro' : 'Start 25m Pomodoro'),
            payload: { title: 'Focus Session', section: 'Work' },
          },
        ]),
        mode: 'gemini',
      };
    },
  };
}

/**
 * BYOK OpenAI-compatible Chat Completions Adapter (OpenAI, local Ollama, LM Studio, etc.).
 */
export function createOpenAICompatibleAdapter({
  apiKey,
  endpoint = DEFAULT_AI_CONFIG.endpoint,
  model = 'gpt-4o-mini',
}) {
  return {
    id: 'openai',
    isMock: false,
    async respond(prompt, context, lang = 'en', t = null) {
      if (!isValidAiEndpoint(endpoint)) {
        throw new Error('Invalid endpoint URL. Use https:// (or http://localhost for local models).');
      }
      const tr = (key, fallback) => {
        if (typeof t === 'function') {
          const val = t(key);
          if (val && val !== key) return val;
        }
        return fallback;
      };
      const headers = { 'Content-Type': 'application/json' };
      if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

      const res = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: model || 'gpt-4o-mini',
          messages: [
            { role: 'system', content: buildSystemInstruction(lang) },
            {
              role: 'user',
              content: `Opted-in user context (JSON):\n${JSON.stringify(context)}\n\nUser question: ${prompt}`,
            },
          ],
          temperature: 0.4,
        }),
      });

      if (!res.ok) {
        throw new Error(`OpenAI-compatible endpoint returned HTTP ${res.status}.`);
      }
      const data = await res.json();
      const text =
        data?.choices?.[0]?.message?.content?.trim() ||
        tr('assistantExtra.noReply', lang === 'sv' ? 'Inget svar mottogs.' : 'No response received.');

      return {
        text,
        actions: sanitizeAssistantActions([
          {
            type: 'save_journal',
            label: tr('assistantExtra.actSaveJournal', lang === 'sv' ? 'Spara i dagboken' : 'Save to Journal'),
            payload: { title: `Loom Assistant (${context.date})`, section: 'Work', content: text },
          },
          {
            type: 'start_pomodoro',
            label: tr('assistantExtra.actStartPomodoro', lang === 'sv' ? 'Starta 25m Pomodoro' : 'Start 25m Pomodoro'),
            payload: { title: 'Focus Session', section: 'Work' },
          },
        ]),
        mode: 'openai',
      };
    },
  };
}

export function createAssistantAdapter(config) {
  if (config?.provider === 'gemini' && config.apiKey?.trim()) {
    return createGeminiAdapter({ apiKey: config.apiKey.trim(), model: config.model });
  }
  if (
    config?.provider === 'openai' &&
    isValidAiEndpoint(config.endpoint || DEFAULT_AI_CONFIG.endpoint) &&
    (config.apiKey?.trim() || /^http:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(config.endpoint || ''))
  ) {
    return createOpenAICompatibleAdapter({
      apiKey: config.apiKey?.trim() || '',
      endpoint: config.endpoint || DEFAULT_AI_CONFIG.endpoint,
      model: config.model,
    });
  }
  return createLocalMockAdapter();
}
