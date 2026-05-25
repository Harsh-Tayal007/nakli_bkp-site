/**
 * scheduleUtils.js
 * Zoned timezone-aware dynamic scheduling utilities for BKP Quizzes.
 * Uses native Intl APIs to perform zoned day & time evaluations.
 */

const DAY_MAP = {
  Sunday: 0,
  Monday: 1,
  Tuesday: 2,
  Wednesday: 3,
  Thursday: 4,
  Friday: 5,
  Saturday: 6
};

/**
 * Extracts the hour, minute, and day of the week in a target timezone.
 * @param {Date} date 
 * @param {string} tz - IANA Timezone string (e.g. "Asia/Kolkata")
 * @returns {{ hour: number, minute: number, day: number }}
 */
export function getZonedTimeInfo(date = new Date(), tz = "Asia/Kolkata") {
  try {
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23"
    });
    
    const parts = formatter.formatToParts(date);
    const partMap = {};
    parts.forEach(p => {
      partMap[p.type] = p.value;
    });
    
    const year = parseInt(partMap.year);
    const month = parseInt(partMap.month) - 1; // 0-indexed in Date constructor
    const day = parseInt(partMap.day);
    const hour = parseInt(partMap.hour);
    const minute = parseInt(partMap.minute);
    const second = parseInt(partMap.second);
    
    // Create UTC date locked to local time digits of target timezone
    const tempDate = new Date(Date.UTC(year, month, day, hour, minute, second));
    const zonedDay = tempDate.getUTCDay();
    
    return { hour, minute, day: zonedDay };
  } catch (err) {
    console.error("Zoned timezone conversion error, falling back to system clock:", err);
    return {
      hour: date.getHours(),
      minute: date.getMinutes(),
      day: date.getDay()
    };
  }
}

/**
 * Determines if a quiz is currently active and within its scheduled availability window.
 * @param {object} quiz 
 * @param {Date} now 
 * @returns {boolean}
 */
export function isQuizActive(quiz, now = new Date()) {
  if (!quiz) return false;
  if (!quiz.is_active) return false;
  if (quiz.archived_at) return false;
  
  const type = quiz.schedule_type || "always";
  if (type === "always") return true;
  
  const nowMs = now.getTime();
  
  if (type === "fixed") {
    if (!quiz.schedule_start || !quiz.schedule_end) return false;
    const startMs = new Date(quiz.schedule_start).getTime();
    const endMs = new Date(quiz.schedule_end).getTime();
    return nowMs >= startMs && nowMs <= endMs;
  }
  
  if (type === "recurring") {
    const tz = quiz.schedule_timezone || "Asia/Kolkata";
    const info = getZonedTimeInfo(now, tz);
    
    const freq = quiz.recurring_frequency || "none";
    if (freq === "none") return false;
    
    // 1. Verify Day of the Week
    if (freq === "weekdays") {
      if (info.day === 0 || info.day === 6) return false;
    } else if (freq === "weekends") {
      if (info.day !== 0 && info.day !== 6) return false;
    } else if (freq === "weekly") {
      if (!quiz.recurring_days) return false;
      
      const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
      const activeDays = quiz.recurring_days.split(",").map(d => d.trim());
      if (!activeDays.includes(dayNames[info.day])) return false;
    } // daily matches all days
    
    // 2. Verify Time Window
    if (quiz.recurring_start_time && quiz.recurring_end_time) {
      const [startH, startM] = quiz.recurring_start_time.split(":").map(Number);
      const [endH, endM] = quiz.recurring_end_time.split(":").map(Number);
      
      const startMinutes = startH * 60 + startM;
      const endMinutes = endH * 60 + endM;
      const currentMinutes = info.hour * 60 + info.minute;
      
      if (startMinutes <= endMinutes) {
        // Standard range (e.g. 10:00 - 22:00)
        if (currentMinutes < startMinutes || currentMinutes > endMinutes) return false;
      } else {
        // Overnight rollover (e.g. 22:00 - 02:00 next day)
        if (currentMinutes < startMinutes && currentMinutes > endMinutes) return false;
      }
    }
    
    return true;
  }
  
  return false;
}

/**
 * Returns visual details and colors for admin/dashboard list pills.
 * @param {object} quiz 
 * @param {Date} now 
 * @returns {{ text: string, color: string, bgColor: string }}
 */
export function getScheduleLabel(quiz, now = new Date()) {
  if (!quiz) return { text: "Unknown", color: "#888", bgColor: "rgba(255,255,255,0.05)" };
  if (!quiz.is_active) return { text: "Inactive", color: "rgba(255,255,255,0.3)", bgColor: "rgba(255,255,255,0.02)" };
  if (quiz.archived_at) return { text: "Archived", color: "#f47373", bgColor: "rgba(220,60,60,0.08)" };
  
  const type = quiz.schedule_type || "always";
  const active = isQuizActive(quiz, now);
  
  if (type === "always") {
    return { text: "Always Active", color: "#86EFAC", bgColor: "rgba(134,239,172,0.1)" };
  }
  
  if (active) {
    return { text: "Active Now", color: "#86EFAC", bgColor: "rgba(134,239,172,0.1)" };
  }
  
  if (type === "fixed") {
    const endMs = new Date(quiz.schedule_end).getTime();
    if (now.getTime() > endMs) {
      return { text: "Expired", color: "rgba(255,100,100,0.7)", bgColor: "rgba(220,60,60,0.08)" };
    }
  }
  
  return { text: "Scheduled", color: "#f59e0b", bgColor: "rgba(245,158,11,0.1)" };
}

/**
 * Builds a human-readable schedule preview string.
 * @param {object} quiz 
 * @returns {string}
 */
export function getHumanScheduleDescription(quiz) {
  if (!quiz) return "";
  const type = quiz.schedule_type || "always";
  
  if (type === "always") return "Always available";
  
  if (type === "fixed") {
    if (!quiz.schedule_start || !quiz.schedule_end) return "Fixed range (unscheduled)";
    const start = new Date(quiz.schedule_start).toLocaleDateString(undefined, { month: "short", day: "numeric" });
    const end = new Date(quiz.schedule_end).toLocaleDateString(undefined, { month: "short", day: "numeric" });
    return `Available from ${start} to ${end}`;
  }
  
  if (type === "recurring") {
    const freq = quiz.recurring_frequency || "none";
    const start = quiz.recurring_start_time || "00:00";
    const end = quiz.recurring_end_time || "23:59";
    const tz = quiz.schedule_timezone || "Asia/Kolkata";
    
    let daysStr = "daily";
    if (freq === "weekdays") daysStr = "on weekdays";
    else if (freq === "weekends") daysStr = "on weekends";
    else if (freq === "weekly") {
      daysStr = quiz.recurring_days ? `on ${quiz.recurring_days}` : "weekly";
    }
    
    return `Active ${daysStr} from ${start} to ${end} (${tz.split("/").pop().replace("_", " ")})`;
  }
  
  return "";
}
