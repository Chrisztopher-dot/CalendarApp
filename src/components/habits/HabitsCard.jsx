import React, { useState } from 'react';
import { format, subDays } from 'date-fns';
import { CheckCircle2, Circle, Flame, Plus, Trash2 } from 'lucide-react';
import { createItem, updateItem, deleteItem } from '../../services/storage.js';
import { useLanguage } from '../../i18n/LanguageContext.jsx';
import { useFeedback } from '../common/FeedbackContext.jsx';

export function calculateHabitStreak(completedDates = []) {
  const set = new Set(completedDates || []);
  let streak = 0;
  let cursor = new Date();
  const todayStr = format(cursor, 'yyyy-MM-dd');
  // Allow streak to stay alive if today isn't checked yet but yesterday was
  if (!set.has(todayStr)) {
    cursor = subDays(cursor, 1);
  }
  while (set.has(format(cursor, 'yyyy-MM-dd'))) {
    streak += 1;
    cursor = subDays(cursor, 1);
    if (streak > 3650) break;
  }
  return streak;
}

export default function HabitsCard({ habits = [], userEmail }) {
  const { t } = useLanguage();
  const { toast } = useFeedback();
  const [newHabitTitle, setNewHabitTitle] = useState('');
  const todayStr = format(new Date(), 'yyyy-MM-dd');

  const handleAddHabit = (e) => {
    e.preventDefault();
    const title = newHabitTitle.trim();
    if (!title || !userEmail) return;
    createItem(userEmail, 'habits', {
      title,
      completedDates: [],
    });
    setNewHabitTitle('');
  };

  const handleToggleToday = (habit) => {
    const dates = Array.isArray(habit.completedDates) ? habit.completedDates : [];
    const done = dates.includes(todayStr);
    const nextDates = done ? dates.filter((d) => d !== todayStr) : [...dates, todayStr];
    updateItem(userEmail, 'habits', habit.id, { completedDates: nextDates });
    toast(
      done ? t('ia.habitUnchecked', { title: habit.title }) : t('ia.habitChecked', { title: habit.title }),
      'info',
      5000,
      {
        label: t('common.undo'),
        onClick: () => updateItem(userEmail, 'habits', habit.id, { completedDates: dates }),
      }
    );
  };

  const handleDelete = (habit) => {
    const snapshot = { ...habit };
    deleteItem(userEmail, 'habits', habit.id);
    toast(`${t('common.remove')}: ${habit.title}`, 'info', 5000, {
      label: t('common.undo'),
      onClick: () => createItem(userEmail, 'habits', snapshot),
    });
  };

  const completedToday = habits.filter((h) => (h.completedDates || []).includes(todayStr)).length;

  return (
    <div className="bento-tile bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <Flame className="w-4 h-4 text-amber-400" />
          <h3 className="text-sm font-bold text-white">
            {t('habits.title')}
          </h3>
        </div>
        <span className="text-xs text-slate-400">
          {completedToday} / {habits.length} {t('habits.today')}
        </span>
      </div>

      {habits.length === 0 ? (
        <p className="text-xs text-slate-500 py-2">
          {t('habits.empty')}
        </p>
      ) : (
        <div className="space-y-2">
          {habits.map((habit) => {
            const done = (habit.completedDates || []).includes(todayStr);
            const streak = calculateHabitStreak(habit.completedDates || []);
            return (
              <div
                key={habit.id}
                className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-950/60 border border-slate-800"
              >
                <button
                  type="button"
                  onClick={() => handleToggleToday(habit)}
                  className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                >
                  {done ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                  ) : (
                    <Circle className="w-4 h-4 text-slate-500 hover:text-emerald-400 flex-shrink-0 transition" />
                  )}
                  <span className={`text-xs font-medium truncate ${done ? 'line-through text-slate-500' : 'text-white'}`}>
                    {habit.title}
                  </span>
                </button>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                      streak > 0
                        ? 'bg-amber-950/50 text-amber-300 border border-amber-800/50'
                        : 'bg-slate-800 text-slate-500'
                    }`}
                  >
                    <Flame className="w-3 h-3" />
                    {streak}d
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDelete(habit)}
                    aria-label="Delete habit"
                    className="p-1 text-slate-500 hover:text-red-400 transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <form onSubmit={handleAddHabit} className="flex gap-2">
        <input
          type="text"
          value={newHabitTitle}
          onChange={(e) => setNewHabitTitle(e.target.value)}
          placeholder={t('habits.placeholder')}
          className="flex-1 px-3 py-1.5 text-xs bg-slate-950 border border-slate-800 rounded-xl text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
        />
        <button
          type="submit"
          className="inline-flex items-center gap-1 px-3 py-1.5 bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold rounded-xl transition"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{t('common.add')}</span>
        </button>
      </form>
    </div>
  );
}
