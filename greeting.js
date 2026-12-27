// What the home page says and shows at each time of day.

export function greetingAt(hour) {
  if (hour >= 5 && hour < 12) return { time: 'morning', words: '早晨' };
  if (hour >= 12 && hour < 18) return { time: 'afternoon', words: '午安' };
  return { time: 'evening', words: '晚上好' };
}
