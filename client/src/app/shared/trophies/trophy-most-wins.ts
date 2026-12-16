import { ITrophy } from './trophy.model';
import { ApiService } from '../services/api.service';

export class TrophyMostWins extends ITrophy {
  constructor(sortOrder: number | null = null) {
    super(sortOrder, ['👑'], 'The Game Master', ['Goats can play boardgames?'], 'Highest Rank');
  }

  calculate(api: ApiService) {
    this.value = api.players.list.find((x) => x.Rank === 1)?.Wins.length ?? 0;
    this.array = api.players.list.filter((x) => x.Rank === 1);
  }
}
