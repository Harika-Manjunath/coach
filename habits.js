const express = require('express');
const db = require('../database');
const { verifyToken } = require('../middleware/auth');

const router = express.Router();

// Get today's date in YYYY-MM-DD format
const getToday = () => new Date().toISOString().split('T')[0];

// Calculate streak for a habit
const calculateStreak = async (habitId) => {
  const today = getToday();
  
  // Get all logs for this habit, ordered by date descending
  const logs = await db.allAsync(
    'SELECT date, completed FROM habit_logs WHERE habit_id = ? ORDER BY date DESC',
    [habitId]
  );

  if (!logs || logs.length === 0) return 0;

  let streak = 0;
  let currentDate = new Date(today);

  for (const log of logs) {
    const logDate = new Date(log.date);
    
    // Check if dates match
    if (currentDate.toISOString().split('T')[0] === log.date && log.completed === 1) {
      streak++;
      currentDate.setDate(currentDate.getDate() - 1);
    } else {
      break;
    }
  }

  return streak;
};

// Create a new habit
router.post('/habits', verifyToken, async (req, res) => {
  try {
    const { habit_name, daily_goal } = req.body;
    const userId = req.userId;

    if (!habit_name || !daily_goal) {
      return res.status(400).json({ error: 'habit_name and daily_goal required' });
    }

    const result = await db.runAsync(
      'INSERT INTO habits (user_id, habit_name, daily_goal) VALUES (?, ?, ?)',
      [userId, habit_name, daily_goal]
    );

    res.status(201).json({ 
      message: 'Habit created',
      habit: { id: result.id, habit_name, daily_goal }
    });
  } catch (err) {
    console.error('Create habit error:', err);
    res.status(500).json({ error: 'Failed to create habit' });
  }
});

// Get all habits for a user
router.get('/habits', verifyToken, async (req, res) => {
  try {
    const userId = req.userId;
    const today = getToday();

    const habits = await db.allAsync(
      'SELECT id, habit_name, daily_goal, created_at FROM habits WHERE user_id = ? ORDER BY created_at DESC',
      [userId]
    );

    // For each habit, get today's log status and calculate streak
    const habitsWithStatus = await Promise.all(
      habits.map(async (habit) => {
        const todayLog = await db.getAsync(
          'SELECT completed FROM habit_logs WHERE habit_id = ? AND date = ?',
          [habit.id, today]
        );

        const streak = await calculateStreak(habit.id);

        return {
          ...habit,
          completed_today: todayLog ? todayLog.completed === 1 : false,
          streak: streak
        };
      })
    );

    res.json(habitsWithStatus);
  } catch (err) {
    console.error('Get habits error:', err);
    res.status(500).json({ error: 'Failed to fetch habits' });
  }
});

// Mark habit as completed for today
router.post('/habits/:habitId/complete', verifyToken, async (req, res) => {
  try {
    const { habitId } = req.params;
    const userId = req.userId;
    const today = getToday();

    // Verify habit belongs to user
    const habit = await db.getAsync(
      'SELECT user_id FROM habits WHERE id = ?',
      [habitId]
    );

    if (!habit || habit.user_id !== userId) {
      return res.status(404).json({ error: 'Habit not found' });
    }

    // Insert or update log for today
    await db.runAsync(
      'INSERT INTO habit_logs (habit_id, date, completed) VALUES (?, ?, 1) ON CONFLICT(habit_id, date) DO UPDATE SET completed = 1',
      [habitId, today]
    );

    const streak = await calculateStreak(habitId);

    res.json({ message: 'Habit marked complete', streak });
  } catch (err) {
    console.error('Complete habit error:', err);
    res.status(500).json({ error: 'Failed to mark habit complete' });
  }
});

// Unmark habit (undo completion)
router.post('/habits/:habitId/uncomplete', verifyToken, async (req, res) => {
  try {
    const { habitId } = req.params;
    const userId = req.userId;
    const today = getToday();

    // Verify habit belongs to user
    const habit = await db.getAsync(
      'SELECT user_id FROM habits WHERE id = ?',
      [habitId]
    );

    if (!habit || habit.user_id !== userId) {
      return res.status(404).json({ error: 'Habit not found' });
    }

    // Update log for today
    await db.runAsync(
      'INSERT INTO habit_logs (habit_id, date, completed) VALUES (?, ?, 0) ON CONFLICT(habit_id, date) DO UPDATE SET completed = 0',
      [habitId, today]
    );

    res.json({ message: 'Habit marked incomplete' });
  } catch (err) {
    console.error('Uncomplete habit error:', err);
    res.status(500).json({ error: 'Failed to mark habit incomplete' });
  }
});

// Edit a habit
router.put('/habits/:habitId', verifyToken, async (req, res) => {
  try {
    const { habitId } = req.params;
    const { habit_name, daily_goal } = req.body;
    const userId = req.userId;

    // Verify habit belongs to user
    const habit = await db.getAsync(
      'SELECT user_id FROM habits WHERE id = ?',
      [habitId]
    );

    if (!habit || habit.user_id !== userId) {
      return res.status(404).json({ error: 'Habit not found' });
    }

    await db.runAsync(
      'UPDATE habits SET habit_name = ?, daily_goal = ? WHERE id = ?',
      [habit_name || habit.habit_name, daily_goal || habit.daily_goal, habitId]
    );

    res.json({ message: 'Habit updated' });
  } catch (err) {
    console.error('Edit habit error:', err);
    res.status(500).json({ error: 'Failed to edit habit' });
  }
});

// Delete a habit
router.delete('/habits/:habitId', verifyToken, async (req, res) => {
  try {
    const { habitId } = req.params;
    const userId = req.userId;

    // Verify habit belongs to user
    const habit = await db.getAsync(
      'SELECT user_id FROM habits WHERE id = ?',
      [habitId]
    );

    if (!habit || habit.user_id !== userId) {
      return res.status(404).json({ error: 'Habit not found' });
    }

    await db.runAsync(
      'DELETE FROM habits WHERE id = ?',
      [habitId]
    );

    res.json({ message: 'Habit deleted' });
  } catch (err) {
    console.error('Delete habit error:', err);
    res.status(500).json({ error: 'Failed to delete habit' });
  }
});

// Get weekly progress for a habit
router.get('/habits/:habitId/weekly', verifyToken, async (req, res) => {
  try {
    const { habitId } = req.params;
    const userId = req.userId;

    // Verify habit belongs to user
    const habit = await db.getAsync(
      'SELECT user_id FROM habits WHERE id = ?',
      [habitId]
    );

    if (!habit || habit.user_id !== userId) {
      return res.status(404).json({ error: 'Habit not found' });
    }

    // Get logs for last 7 days
    const today = new Date();
    const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
    const weekAgoStr = weekAgo.toISOString().split('T')[0];

    const logs = await db.allAsync(
      'SELECT date, completed FROM habit_logs WHERE habit_id = ? AND date >= ? ORDER BY date ASC',
      [habitId, weekAgoStr]
    );

    const completed = logs.filter(log => log.completed === 1).length;
    const percentage = logs.length > 0 ? Math.round((completed / logs.length) * 100) : 0;

    res.json({ 
      week_completion: completed,
      total_days: logs.length,
      completion_percentage: percentage,
      logs
    });
  } catch (err) {
    console.error('Get weekly progress error:', err);
    res.status(500).json({ error: 'Failed to fetch weekly progress' });
  }
});

module.exports = router;
