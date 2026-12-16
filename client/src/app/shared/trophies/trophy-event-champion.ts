import { ITrophy } from './trophy.model';
import { ApiService } from '../services/api.service';
import { PlayerEntity } from 'libs/index';

export class TrophyEventChampion extends ITrophy {
  constructor(sortOrder: number | null = null) {
    super(sortOrder, ['🏆'], '{event} Champion', ['Rising to the challenge'], 'Most Wins during {event} event');
  }

  calculate(api: ApiService) {
    const options = new Map<PlayerEntity, number>();

    const event = api.events.list[0];
    this.extra['event'] = event?.Name ?? '';
    event?.Games.forEach((g) => {
      g.Scores.filter((s) => s.ScoringPlayer && s.Won).forEach((s) => {
        s.Players.forEach((p) => {
          options.set(p, (options.get(p) ?? 0) + 1);
        });
      });
    });

    this.applyValues(options);
  }
}
