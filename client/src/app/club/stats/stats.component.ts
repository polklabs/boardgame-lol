import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { addDays, addYears, format } from 'date-fns';
import { ApiService } from '../../shared/services/api.service';
import { TooltipModule } from 'primeng/tooltip';
import { ChartModule } from 'primeng/chart';
import { GameEntity, ScoreTypeMapping, ScoreTypes } from 'libs/index';
import { Subscription } from 'rxjs';
import { TrophyService } from '../../shared/services/trophy.service';
import { ChartData, ChartOptions } from 'chart.js';
import { clone } from 'lodash-es';
import { MeterGroupModule, MeterItem } from 'primeng/metergroup';
import { SelectButtonModule } from 'primeng/selectbutton';
import { NameValue } from '../../shared/models/name-value.model';
import { FormsModule } from '@angular/forms';
import { TrophyListComponent } from '../trophy-list/trophy-list.component';

type DayItem = { color: string; tooltip?: string; icon?: string; colorAll: string; tooltipAll?: string };

const COLORS = [
  '#0A84FF',
  '#FF3B30',
  '#30D158',
  '#FFD60A',
  '#5E5CE6',
  '#FF9F0A',
  '#64D2FF',
  '#FF375F',
  '#BF5AF2',
  '#665755',
];

@Component({
  selector: 'app-stats',
  imports: [
    TooltipModule,
    ChartModule,
    CommonModule,
    MeterGroupModule,
    SelectButtonModule,
    FormsModule,
    TrophyListComponent,
  ],
  templateUrl: './stats.component.html',
  styleUrl: './stats.component.scss',
})
export class StatsComponent implements OnInit {
  private apiService = inject(ApiService);
  private trophyService = inject(TrophyService);

  heatmap: { days: DayItem[]; month: string; key: string }[] = [];
  colors = ['#1C2532', '#0E4429', '#006D32', '#26A641', '#39D353'];
  heatmapState: NameValue<boolean>[] = [
    { name: '1 Year', value: false },
    { name: 'All Time', value: true },
  ];
  heatmapStateValue: boolean = false;

  ShowCharts = false;

  winsOverTimeData: ChartData = { labels: [], datasets: [] };
  winsOverTimeOptions?: ChartOptions;
  rankOverTimeData: ChartData = { labels: [], datasets: [] };
  rankOverTimeOptions?: ChartOptions;
  countByDayData: ChartData = { labels: [], datasets: [] };
  countByDayOptions?: ChartOptions;
  countByMonthData: ChartData = { labels: [], datasets: [] };
  countByMonthOptions?: ChartOptions;


  gameTypeMeterMax = 0;
  gameTypeMeter: MeterItem[] = [
    { label: ScoreTypeMapping['win-lose'], color: COLORS[0], value: 0 },
    { label: ScoreTypeMapping['points'], color: COLORS[1], value: 0 },
    { label: ScoreTypeMapping['rank'], color: COLORS[2], value: 0 },
    { label: ScoreTypeMapping['time'], color: COLORS[3], value: 0 },
  ];

  boardGameMeterMax = 0;
  boardGameMeter: MeterItem[] = [];

  private textColor = '--p-text-color';
  private textColorSecondary = '--p-surface-50';
  private surfaceBorder = 'transparent';

  subscriptions = new Subscription();

  ngOnInit(): void {
    this.calculateChartColors();
    this.subscriptions.add(
      this.apiService.dataUpdate$.subscribe(() => {
        this.generateMeters();
        const [wins, dates] = this.generateWins();
        this.generateWinsOverTimeChart(wins, dates);
        this.generateRankOverTimeChart(wins, dates);
        this.generateCountByDayChart();
        this.generateCountByMonthChart();
        this.ShowCharts = this.apiService.games.list.length > 0;
      }),
    );
    this.subscriptions.add(
      this.trophyService.trophies$.subscribe(() => {
        this.updateHeatmap();
      }),
    );
  }

  calculateChartColors() {
    const documentStyle = getComputedStyle(document.documentElement);
    this.textColor = documentStyle.getPropertyValue(this.textColor);
    this.textColorSecondary = documentStyle.getPropertyValue(this.textColorSecondary);
  }

  updateHeatmap() {
    this.heatmap = [];

    const today = new Date();
    let date = addYears(today, -1);
    if (date.getDay() === 0) {
      // Continue
    } else {
      date = addDays(date, 7 - date.getDay());
    }

    const gameDateMap: Record<string, number> = {};
    this.apiService.games.list.forEach((g) => {
      const date = `${g.Date}`;
      if (date in gameDateMap) {
        gameDateMap[date] += 1;
      } else {
        gameDateMap[date] = 1;
      }

      const dateAll = format(g.DateObj, 'MM-dd');
      if (dateAll in gameDateMap) {
        gameDateMap[dateAll] += 1;
      } else {
        gameDateMap[dateAll] = 1;
      }
    });

    let currentMonth = '';
    // eslint-disable-next-line no-constant-condition
    let weekIndex = 0;
    while (date <= today) {
      weekIndex++;
      const week: DayItem[] = [];
      const key = format(date, 'yyyy MM d');

      for (let d = 0; d < 7; d++) {
        const dateStr = format(date, 'yyyy-MM-dd');
        const dateStrAll = format(date, 'MM-dd');
        const dateText = format(date, 'MMMM do, yyyy');
        const dateTextAll = format(date, 'MMMM do');

        const count = gameDateMap[dateStr] ?? 0;
        const countAll = gameDateMap[dateStrAll] ?? 0;
        week.push({
          color: this.getHeatmapColor(count),
          tooltip: count > 0 ? `${count} game${count > 1 ? 's' : ''} on ${dateText}` : undefined,
          colorAll: this.getHeatmapColor(countAll),
          tooltipAll: countAll > 0 ? `${countAll} game${countAll > 1 ? 's' : ''} on ${dateTextAll}` : undefined,
        });
        date = addDays(date, 1);
        if (date > today) {
          break;
        } else {
          // Continue
        }
      }

      let month = format(date > today ? addDays(date, -1) : date, 'MMM');
      if (month === currentMonth) {
        month = '';
      } else {
        currentMonth = month;

        // Delete first month text if it only lasts one week.
        if (weekIndex === 2) {
          this.heatmap[0].month = '';
        } else {
          // Continue
        }
      }
      this.heatmap.push({ days: week, month, key });
    }
  }

  getHeatmapColor(count: number) {
    const mostPlays = this.trophyService.getTrophy('MostPlaysOneDay').value;
    const division = Math.max(mostPlays / 5, 1);

    let section = division;
    let index = 0;
    while (count > section) {
      section += division;
      index++;
    }
    if (count > 0 && index === 0) {
      index++;
    } else {
      // Continue
    }

    return this.colors[index];
  }

  generateMeters() {
    const plays = this.apiService.games.list;
    this.gameTypeMeterMax = plays.length;
    this.gameTypeMeter[0].value = plays.reduce((prev, curr) => prev + (curr.ScoreType === 'win-lose' ? 1 : 0), 0);
    this.gameTypeMeter[1].value = plays.reduce((prev, curr) => prev + (curr.ScoreType === 'points' ? 1 : 0), 0);
    this.gameTypeMeter[2].value = plays.reduce((prev, curr) => prev + (curr.ScoreType === 'rank' ? 1 : 0), 0);
    this.gameTypeMeter[3].value = plays.reduce((prev, curr) => prev + (curr.ScoreType === 'time' ? 1 : 0), 0);
    this.gameTypeMeter.sort((a, b) => (b.value ?? 0) - (a.value ?? 0));

    this.boardGameMeter = [];
    const boardGames = this.apiService.boardGames.list.toSorted((a, b) => b.PlayCount - a.PlayCount);
    this.boardGameMeterMax = boardGames.reduce((prev, curr) => prev + curr.PlayCount, 0);
    boardGames.forEach((bg, i) => {
      if (i < COLORS.length - 1) {
        this.boardGameMeter.push({ label: bg.Name, color: COLORS[i], value: bg.PlayCount });
      } else if (i === COLORS.length - 1) {
        this.boardGameMeter.push({ label: 'Other', color: COLORS[i], value: bg.PlayCount });
      } else if (this.boardGameMeter.at(-1)?.value) {
        this.boardGameMeter.at(-1)!.value! += bg.PlayCount;
      } else {
        // Skip
      }
    });
  }

  generateWinsOverTimeChart(wins: Record<string, number[]>, dates: string[]) {
    if (dates.length <= 1) {
      return;
    } else {
      // Create chart
    }

    const lastYear = format(addYears(new Date(), -1), 'yyyy-MM-dd');
    const toDelete = dates.findIndex((d) => d > lastYear);

    wins = clone(wins);

    const pIds = Object.keys(wins);
    if (toDelete > 0) {
      dates = [lastYear, ...dates.slice(toDelete)];
      pIds.forEach((p) => {
        wins[p] = [wins[p][toDelete - 1], ...wins[p].slice(toDelete)];
      });
    } else {
      // Skip
    }

    this.winsOverTimeData = {
      labels: dates,
      datasets: [],
    };

    pIds.forEach((pId) => {
      this.winsOverTimeData.datasets.push({
        label: this.apiService.players.getOne(pId)?.ShortName ?? 'Unknown',
        data: wins[pId],
        fill: false,
        stepped: true,
        pointRadius: wins[pId].map((x, i) => (x !== wins[pId].at(i - 1) ? 4 : 0)),
      });
    });

    this.winsOverTimeData.datasets.sort(
      (a, b) => ((b.data.at(-1) ?? 0) as number) - ((a.data.at(-1) ?? 0) as number) || a.label!.localeCompare(b.label!),
    );
    this.winsOverTimeData.datasets = this.winsOverTimeData.datasets.slice(0, 7);

    this.winsOverTimeOptions = {
      maintainAspectRatio: false,
      aspectRatio: 0.6,
      plugins: {
        legend: {
          labels: {
            color: this.textColor,
          },
        },
        tooltip: {
          callbacks: {
            label: function (context) {
              console.log(context);
              const data = context.dataset.data as number[];
              if (context.dataIndex > 0) {
                const lastValue = data.at(context.dataIndex - 1) ?? 0;
                return `${context.dataset.label}: (+${+context.formattedValue - lastValue}) ${context.formattedValue} `;
              } else {
                return `${context.dataset.label}: ${context.formattedValue}`;
              }
            },
          },
        },
      },
      scales: {
        x: {
          ticks: {
            color: this.textColorSecondary,
          },
          grid: {
            color: this.surfaceBorder,
          },
        },
        y: {
          ticks: {
            color: this.textColorSecondary,
          },
          grid: {
            color: this.surfaceBorder,
          },
        },
      },
    };
  }

  generateRankOverTimeChart(wins: Record<string, number[]>, dates: string[]) {
    if (dates.length <= 1) {
      return;
    } else {
      // Create chart
    }

    let pIds = Object.keys(wins);

    const spots = 5;
    const ranks = ['5th', '4th', '3rd', '2nd', '1st'].slice(Math.max(0, 5 - pIds.length));

    const lastYear = format(addYears(new Date(), -1), 'yyyy-MM-dd');
    const toDelete = dates.findIndex((d) => d > lastYear);

    wins = clone(wins);

    if (toDelete > 0) {
      dates = [lastYear, ...dates.slice(toDelete)];
      pIds.forEach((p) => {
        wins[p] = [wins[p][toDelete - 1], ...wins[p].slice(toDelete)];
      });
    } else {
      // Skip
    }

    const maxValues = dates.map((_, i) =>
      pIds
        .map((id) => wins[id][i])
        .toSorted((a, b) => b - a)
        .slice(0, spots)
        .toReversed(),
    );

    pIds.forEach((id) => {
      wins[id] = wins[id].map((x, i) => Math.max(0, maxValues[i].lastIndexOf(x)));
      if (wins[id].every((x) => x <= 0)) {
        delete wins[id];
      } else {
        // Keep
      }
    });
    pIds = Object.keys(wins);

    this.rankOverTimeData = {
      labels: dates,
      datasets: [],
    };

    pIds.forEach((pId) => {
      this.rankOverTimeData.datasets.push({
        label: this.apiService.players.getOne(pId)?.ShortName ?? 'Unknown',
        data: wins[pId],
        fill: false,
        tension: 0.4,
      });
    });

    this.rankOverTimeData.datasets.sort(
      (a, b) => ((b.data.at(-1) ?? 0) as number) - ((a.data.at(-1) ?? 0) as number) || a.label!.localeCompare(b.label!),
    );
    this.rankOverTimeData.datasets = this.rankOverTimeData.datasets.slice(0, 7);

    this.rankOverTimeOptions = {
      maintainAspectRatio: false,
      aspectRatio: 0.6,
      plugins: {
        legend: {
          labels: {
            color: this.textColor,
          },
        },
        tooltip: {
          callbacks: {
            label: function (context) {
              return `${context.dataset.label}: ${ranks[+context.formattedValue]}`;
            },
          },
        },
      },
      scales: {
        x: {
          ticks: {
            color: this.textColorSecondary,
          },
          grid: {
            color: this.surfaceBorder,
          },
        },
        y: {
          ticks: {
            color: this.textColorSecondary,
            callback: (label: string | number) => {
              return ranks[+label] ?? '';
            },
          },
          grid: {
            color: this.surfaceBorder,
          },
        },
      },
      elements: {
        point: {
          pointStyle: false,
        },
      },
    };
  }

  generateWins(): [Record<string, number[]>, string[]] {
    const wins: Record<string, number[]> = {};

    if (this.apiService.games.list.length === 0) {
      return [{}, []];
    } else {
      // Continue
    }

    const pIds = this.apiService.players.list.filter((x) => x.IsRealPerson && x.Wins.length > 0).map((x) => x.PlayerId);

    const gameDayDict: Record<string, GameEntity[]> = {};
    const dateSet = new Set<string>();
    this.apiService.games.list.forEach((g) => {
      const dateStr = format(g.DateObj, 'yyyy-MM-dd');
      dateSet.add(dateStr);
      if (dateStr in gameDayDict) {
        gameDayDict[dateStr].push(g);
      } else {
        gameDayDict[dateStr] = [g];
      }
    });
    const dates = [...dateSet].sort((a, b) => a.localeCompare(b));

    pIds.forEach((p) => {
      wins[p] = [];
    });

    for (const date of dates) {
      const winners = gameDayDict[date]?.flatMap((x) => x.Winners).map((x) => x.PlayerId) ?? [];

      pIds.forEach((p) => {
        const v = winners.reduce((count, w) => count + (w === p ? 1 : 0), 0);
        wins[p].push((wins[p].at(-1) ?? 0) + v);
      });
    }

    return [wins, dates];
  }

  generateCountByDayChart() {
    const counts: { [scoreType: string]: { [day: string]: number } } = {};
    const countDays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

    if (this.apiService.games.list.length === 0) {
      return;
    } else {
      // Continue
    }

    const gameList = this.apiService.games.list;

    ScoreTypes.forEach((st) => (counts[st] = {}));

    gameList.forEach((game) => {
      const day = format(game.DateObj, 'eeee');
      if (counts[game.ScoreType][day] === undefined) {
        counts[game.ScoreType][day] = 1;
      } else {
        counts[game.ScoreType][day]++;
      }
    });

    this.countByDayData = {
      labels: countDays,
      datasets: [],
    };

    ScoreTypes.forEach((st) =>
      this.countByDayData.datasets.push({
        label: ScoreTypeMapping[st],
        data: countDays.map((d) => counts[st][d] ?? 0),
        fill: false,
        // borderColor: documentStyle.getPropertyValue('--blue-500'),
        tension: 0.4,
      }),
    );

    this.countByDayOptions = {
      maintainAspectRatio: false,
      aspectRatio: 0.6,
      plugins: {
        legend: {
          labels: {
            color: this.textColor,
          },
        },
      },
      scales: {
        x: {
          stacked: true,
          ticks: {
            color: this.textColorSecondary,
          },
          grid: {
            color: this.surfaceBorder,
          },
        },
        y: {
          stacked: true,
          ticks: {
            color: this.textColorSecondary,
            stepSize: 1,
          },
          grid: {
            color: this.surfaceBorder,
          },
        },
      },
      elements: {
        point: {
          pointStyle: false,
        },
      },
    };
  }

  generateCountByMonthChart() {
    const counts: { [scoreType: string]: { [month: string]: number } } = {};
    const countMonths: string[] = new Array(12).fill(0).map((_, i) => format(new Date(2000, i, 1), 'MMM'));

    if (this.apiService.games.list.length === 0) {
      return;
    } else {
      // Continue
    }

    const gameList = this.apiService.games.list;

    ScoreTypes.forEach((st) => (counts[st] = {}));

    gameList.forEach((game) => {
      const month = format(game.DateObj, 'MMM');
      const scoreTypeCount = counts[game.ScoreType];
      if (scoreTypeCount[month] === undefined) {
        scoreTypeCount[month] = 1;
      } else {
        scoreTypeCount[month]++;
      }
    });

    this.countByMonthData = {
      labels: countMonths,
      datasets: [],
    };

    ScoreTypes.forEach((st) =>
      this.countByMonthData.datasets.push({
        label: ScoreTypeMapping[st],
        data: countMonths.map((d) => counts[st][d] ?? 0),
        fill: false,
        // borderColor: documentStyle.getPropertyValue('--blue-500'),
        tension: 0.4,
      }),
    );

    this.countByMonthOptions = {
      maintainAspectRatio: false,
      aspectRatio: 0.6,
      plugins: {
        legend: {
          labels: {
            color: this.textColor,
          },
        },
      },
      scales: {
        x: {
          stacked: true,
          ticks: {
            color: this.textColorSecondary,
          },
          grid: {
            color: this.surfaceBorder,
          },
        },
        y: {
          stacked: true,
          ticks: {
            color: this.textColorSecondary,
            stepSize: 1,
          },
          grid: {
            color: this.surfaceBorder,
          },
        },
      },
      elements: {
        point: {
          pointStyle: false,
        },
      },
    };
  }
}
