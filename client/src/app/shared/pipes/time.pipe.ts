import { Pipe, PipeTransform } from '@angular/core';
import { formatDuration, intervalToDuration } from 'date-fns';

@Pipe({
  name: 'time',
})
export class TimePipe implements PipeTransform {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  transform(value: any): string {
    if (value === null || value === undefined || value === Infinity || value === -Infinity) {
      return '';
    } else {
      const seconds: number = Number.isInteger(value) ? value : Number.parseInt(value);
      const duration = intervalToDuration({ start: 0, end: seconds * 1000 });
      return formatDuration(duration, { zero: false, delimiter: ', ' })
        .replace(' days', 'd')
        .replace(' hours', 'h')
        .replace(' minutes', 'min')
        .replace(' seconds', 'sec');
    }
  }
}
