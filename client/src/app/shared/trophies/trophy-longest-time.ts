import { ITrophy } from './trophy.model';
import { ApiService } from '../services/api.service';
import { PlayerEntity } from 'libs/index';

export class TrophyLongestTime extends ITrophy {
  constructor(sortOrder: number | null = null) {
    super(sortOrder, ['⌛'], 'The Time Saver', ['OUTATTME'], 'Most total time, for games where most time wins');
    this.isTime = true;
  }

  calculate(api: ApiService) {
    const pointTotals = new Map<PlayerEntity, number>();
    api.players.list.forEach((player: PlayerEntity) => {
      pointTotals.set(
        player,
        player.PlayerGames.reduce(
          (p, c) =>
            p +
            ((c.Game?.BoardGame?.ScoreType ?? '') === 'time' && (c.Game?.HigherWins ?? true) && !c.Team
              ? c.Points ?? 0
              : 0),
          0,
        ),
      );
    });

    this.applyValues(pointTotals);
  }
}
