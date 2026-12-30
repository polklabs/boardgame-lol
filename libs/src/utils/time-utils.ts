export function pointsToTime(points: number) {
  let num = points;
  const hours = Math.floor(num / (60 * 60));
  num -= hours * 60 * 60;
  const minutes = Math.floor(num / 60);
  num -= minutes * 60;
  return { hours, minutes, seconds: num };
}

export function TimeToPoints(duration: { hours: number; minutes: number; seconds: number }) {
  return duration.seconds + duration.minutes * 60 + duration.hours * 60 * 60;
}
