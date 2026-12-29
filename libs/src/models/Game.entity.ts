import { TableName } from '../decorators/table-name.decorator';
import { BaseEntity } from './Base.entity';
import { PrimaryKey } from '../decorators/primary-key.decorator';
import { ForeignKey } from '../decorators/foreign-key.decorator';
import { MinMax } from '../decorators/min-max.decorator';
import { SecondaryKey } from '../decorators/secondary-key.decorator';
import { BoardGameEntity } from './BoardGame.entity';
import { PlayerGameEntity } from './PlayerGame.entity';
import { PlayerEntity } from './Player.entity';
import { Ignore } from '../decorators/ignore.decorator';
import { Nullable } from '../decorators/nullable.decorator';
import { CHARACTER_LIMIT_LONG } from '../constants';
import { TagEntity } from './Tag.entity';
import { TagGameEntity } from './TagGame.entity';
import { TagPlayerGameEntity } from './TagPlayerGame.entity';
import { PlayerGamePlayerEntity } from './PlayerGamePlayer.entity';
import { format, parse } from 'date-fns';
import { EventEntity } from './Event.entity';
import { Exclude } from 'class-transformer';

export type GameReturn = {
  Game: GameEntity;
  PlayerGamePlayers: PlayerGamePlayerEntity[];
  PlayerGames: PlayerGameEntity[];
  TagGames: TagGameEntity[];
  TagPlayerGames: TagPlayerGameEntity[];
};

@TableName('Game')
export class GameEntity extends BaseEntity {
  @PrimaryKey()
  GameId: string = '';

  @SecondaryKey
  @Exclude()
  ClubId: string = '';

  @ForeignKey(BoardGameEntity)
  BoardGameId: string = '';

  Date: string = format(new Date(), 'yyyy-MM-dd');

  @Nullable()
  @MinMax(0, 99999, 'number')
  SortIndex: number | null = null;

  @Nullable()
  @MinMax(1, 99999, 'number')
  Players: number | null = null;

  @Nullable()
  @MinMax(0, CHARACTER_LIMIT_LONG, 'string')
  Notes: string | null = null;

  @Nullable()
  HigherWins: boolean | null = null;

  get dateSortOrder() {
    return `${this.Date}T${String(this.SortIndex).padStart(6, '0')}`;
  }

  get year() {
    return format(this.DateObj, 'yyyy');
  }

  get ScoreType() {
    return this.BoardGame?.ScoreType ?? '';
  }

  get BoardGameName() {
    return this.BoardGame?.Name;
  }

  @Ignore()
  @MinMax(0, 8, 'array')
  Tags: TagEntity[] = [];

  @Ignore()
  DateObj: Date;

  @Ignore()
  BoardGame: BoardGameEntity | null = null;

  @Ignore()
  Scores: PlayerGameEntity[] = [];

  @Ignore()
  HighScore: number | null = null;

  @Ignore()
  private Places: Record<number, Set<PlayerGameEntity>> = {};

  @Ignore()
  Winners: PlayerEntity[] = [];

  @Ignore()
  WinnerTeams: PlayerGameEntity[] = [];

  @Ignore()
  Events: EventEntity[] = [];

  @Ignore()
  EventsName?: string;

  @Ignore()
  WinOverride = false;

  @Ignore()
  PlayerCount = 0;

  @Ignore()
  calculated = false;

  constructor(partial: Partial<GameEntity> = {}, copyIgnored = false) {
    super();
    this.assign(partial, GameEntity, copyIgnored);

    this.Tags = partial.Tags ?? [];
    this.DateObj = parse(this.Date, 'yyyy-MM-dd', new Date());
  }

  findPlace(pg: PlayerGameEntity): number | null {
    for (const key of Object.keys(this.Places)) {
      if (this.Places[+key].has(pg)) {
        return +key;
      }
    }
    return null;
  }

  place(place: number): PlayerGameEntity[] {
    if (place in this.Places) {
      return [...this.Places[place]];
    } else {
      return [];
    }
  }

  placePlayers(place: number): PlayerEntity[] {
    if (place in this.Places) {
      return [...this.Places[place]].flatMap((x) => x.Players).filter((x) => x !== null);
    } else {
      return [];
    }
  }

  getPlayerCount() {
    return (
      this.Players ??
      new Set(this.Scores.filter((x) => x.ScoringPlayer).flatMap((x) => x.Players.map((p) => p.PlayerId))).size
    );
  }

  calculate() {
    this.calculateWinners();
    this.Winners = this.placePlayers(0);
    this.WinnerTeams = this.place(0);
    this.HighScore = this.place(0).at(0)?.Points ?? null;
    this.EventsName =
      this.Events.length > 0
        ? this.Events.map((e) => e.Name)
            .toSorted((a, b) => a?.localeCompare(b))
            .join(', ')
        : undefined;
    this.WinOverride = this.Scores.some((s) => s.TieBreaker);
    this.PlayerCount = this.getPlayerCount();
    this.calculated = true;
  }

  calculateWinners() {
    const initialValues: number[] = this.ScoreType === 'win-lose' ? [0, 1] : [];

    this.Places = {};
    const scoreBuckets: number[] = [
      ...new Set([
        ...initialValues,
        ...this.Scores.filter((x) => x.ScoringPlayer)
          .map((x) => (this.ScoreType === 'points' || this.ScoreType === 'time' ? x.VirtualPoints : x.Points))
          .filter((x) => x !== null),
      ]),
    ];

    new Array(scoreBuckets.length).fill(0).forEach((_, i) => {
      this.Places[i] = new Set();
    });

    if (this.BoardGame?.ScoreType === 'rank') {
      scoreBuckets.sort((a, b) => a - b);
    } else {
      scoreBuckets.sort((a, b) => b - a);
    }

    this.Scores.forEach((s) => {
      const score = (this.ScoreType === 'points' || this.ScoreType === 'time') ? s.VirtualPoints : s.Points;
      if (score !== null) {
        const bucket = scoreBuckets.indexOf(score);
        this.Places[bucket].add(s);
      }
    });
  }
}
