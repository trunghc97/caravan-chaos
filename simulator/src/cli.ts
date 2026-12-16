import { parseArgs } from 'node:util';
import { BOT_LEVELS, type BotLevel } from '@caravan/bots';
import { simulate } from './simulate.js';

const { values } = parseArgs({
  options: {
    games: { type: 'string', default: '2000' },
    bots: { type: 'string', default: 'normal,normal,normal,normal' },
    seed: { type: 'string', default: 'caravan' },
    json: { type: 'boolean', default: false },
  },
});

const games = Number(values.games);
const bots = values.bots.split(',') as BotLevel[];
if (!Number.isInteger(games) || games <= 0 || bots.length < 2 || bots.length > 4 || bots.some((bot) => !BOT_LEVELS.includes(bot))) {
  console.error('Cách dùng: node simulator/dist/cli.js --games 2000 --bots hard,normal,easy,easy --seed caravan [--json]');
  process.exit(1);
}

const started = performance.now();
const report = simulate({ games, bots, seed: values.seed });
if (values.json) {
  console.log(JSON.stringify(report, null, 2));
} else {
  const percent = (value: number) => `${(value * 100).toFixed(1)}%`;
  console.log(`${games} ván, seed "${values.seed}", không vi phạm bất biến (${((performance.now() - started) / 1000).toFixed(1)} giây)`);
  bots.forEach((bot, seat) => console.log(`  ghế ${seat} ${bot.padEnd(6)}  thắng ${percent(report.winShare[seat]!)}  trung bình ${report.averageCoins[seat]!.toFixed(1)} dinar`));
  console.log(`  thắng theo thứ tự lượt: ${report.winShareByTurn.map(percent).join('  ')}`);
  console.log(`  ${report.averageActions.toFixed(1)} hành động mỗi ván (nhiều nhất ${report.maxActions}), hòa ${percent(report.tiedGames / games)}`);
  console.log(`  số ngày: ${Object.entries(report.days).map(([day, count]) => `${day} ngày ${percent(count / games)}`).join(', ')}`);
}
