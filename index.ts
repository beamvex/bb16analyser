import fs from "fs";
import { parse } from "ts-command-line-args";

interface MarketPrice {
  price: number;
  size: number;
}

interface PriceDetails {
  bestBack: MarketPrice;
  bestLay: MarketPrice;
  time: string;
  state: string;
}

interface MarketData {
  Name: string;
  Prices: PriceDetails[];
}

interface TimeMarketData {
  [time: string]: MarketData[];
}

interface IArguments {
  filePath?: string;
  pretime: number;
  stake: number;
  maxLay: number;
}

const winners = {
  right: 0,
  wrong: 0,
  paid: 0,
  won: 0,
  profit: 0,
};

function convertTimeToDate(time: string): Date {
  // Split the input time string by the colon
  const [hours, minutes] = time.split(":").map(Number);

  // Create a new Date object with the current date
  const date = new Date();

  // Set the hours and minutes on the date object
  date.setHours(hours, minutes, 0, 0); // seconds and milliseconds set to 0

  return date;
}

function convertTimeToUTCDate(time: string): Date {
  // Split the input time string by the colon and the period
  const [hours, minutes, seconds] = time.split(":");
  const [wholeSeconds, milliseconds] = seconds.split(".");

  // Convert the parsed strings to numbers
  const hoursNum = Number(hours);
  const minutesNum = Number(minutes);
  const secondsNum = Number(wholeSeconds);
  const millisecondsNum = Number(milliseconds);

  // Create a new Date object using Date.UTC() for the current date with the specified time
  const now = new Date();
  const utcDate = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate(),
      hoursNum,
      minutesNum,
      secondsNum,
      millisecondsNum
    )
  );

  return utcDate;
}

const func = async (
  outfile: number,
  file: string,
  winnerFile: number,
  loserFile: number,
  statsFile: number
) => {
  const datastr = fs.readFileSync(file);
  const data: TimeMarketData = JSON.parse(datastr.toString());

  const day = file.match(/compiled_([0-9_]{10}).json/);

  const daywinners = {
    date: day ? day[1] : "",
    right: 0,
    wrong: 0,
    paid: 0,
    won: 0,
    profit: 0,
  };

  Object.keys(data).map((e) => {
    const winner = findWinner(data[e]);
    const { bestOdds, pricePoint } = findDestOdds(data[e], e);

    if (
      winner &&
      bestOdds &&
      winner?.Name !== null &&
      bestOdds?.Prices[pricePoint].bestLay.size > args.stake &&
      bestOdds?.Prices[pricePoint].bestLay.price < args.maxLay
    ) {
      fs.writeSync(outfile, `${e}\n`);
      fs.writeSync(
        outfile,
        `${winner?.Name}, ${winner?.Prices[pricePoint].bestLay.size}, ${winner?.Prices[pricePoint].bestLay.price}\n`
      );
      fs.writeSync(
        outfile,
        `${bestOdds?.Name}, ${bestOdds?.Prices[pricePoint].bestLay.size}, ${bestOdds?.Prices[pricePoint].bestLay.price}\n`
      );
      fs.writeSync(outfile, `${bestOdds?.Prices[pricePoint].time}\n`);

      if (winner?.Name === bestOdds?.Name) {
        winners.right += 1;
        winners.paid +=
          (bestOdds?.Prices[pricePoint].bestLay.price - 1) * args.stake;
        daywinners.right += 1;
        daywinners.paid +=
          (bestOdds?.Prices[pricePoint].bestLay.price - 1) * args.stake;

        fs.writeSync(
          winnerFile,
          `${winner?.Name}, ${winner?.Prices[pricePoint].bestLay.size}, ${winner?.Prices[pricePoint].bestLay.price}\n`
        );
      } else {
        winners.wrong += 1;
        winners.won += args.stake;
        daywinners.wrong += 1;
        daywinners.won += args.stake;
        fs.writeSync(
          loserFile,
          `${bestOdds?.Name}, ${bestOdds?.Prices[pricePoint].bestLay.size}, ${bestOdds?.Prices[pricePoint].bestLay.price}\n`
        );
      }
    }
  });

  daywinners.profit = daywinners.won - daywinners.paid;

  fs.writeSync(statsFile, `${JSON.stringify(daywinners)}\n`);
};

function findWinner(raceData: MarketData[]): MarketData | undefined {
  let result: MarketData | undefined = undefined;

  raceData.map((runner) => {
    runner.Prices.map((price) => {
      if (price.state === "WINNER") {
        result = runner;
      }
    });
  });

  return result;
}

function getMinutesDifference(date1: Date, date2: Date): number {
  // Get the time values in milliseconds for both dates
  const time1 = date1.getTime();
  const time2 = date2.getTime();

  // Calculate the difference in milliseconds
  const diffInMillis = Math.abs(time1 - time2);

  // Convert the difference from milliseconds to minutes
  const diffInMinutes = diffInMillis / (1000 * 60);

  return diffInMinutes;
}

function findPricePoint(raceData1: MarketData, raceTime: Date): number {
  let result = 0;
  raceData1.Prices.map((p) => {
    const pointDate = convertTimeToUTCDate(p.time);
    const diff = getMinutesDifference(raceTime, pointDate);
    if (diff > args.pretime) {
      result++;
    }
  });
  return result;
}

function findDestOdds(
  raceData: MarketData[],
  e: string
): {
  bestOdds: MarketData | undefined;
  pricePoint: number;
} {
  const raceTime = convertTimeToDate(e);

  let bestOdds: MarketData | undefined = undefined;
  let bestOddsPrice = 1000;

  const pricePoint = findPricePoint(raceData[0], raceTime);

  raceData.map((runner) => {
    if (
      runner.Prices[pricePoint].bestLay.price &&
      runner.Prices[pricePoint].bestLay.price < bestOddsPrice
    ) {
      bestOdds = runner;
      bestOddsPrice = runner.Prices[pricePoint].bestLay.price;
    }
  });

  return { bestOdds, pricePoint };
}

const main = (args: IArguments) => {
  const outfile = fs.openSync("output.log", "w");
  const winnerFile = fs.openSync("winners.log", "w");
  const loserFile = fs.openSync("losers.log", "w");
  const statsFile = fs.openSync("stats.log", "w");

  if (args.filePath) {
    func(outfile, args.filePath, winnerFile, loserFile, statsFile);
  } else {
    const files = fs.readdirSync(".");

    files.map((file) => {
      console.log(file);
      if (file.startsWith("compiled_")) {
        func(outfile, file, winnerFile, loserFile, statsFile);
      }
    });
  }

  fs.closeSync(outfile);
  fs.closeSync(winnerFile);
  fs.closeSync(loserFile);

  winners.profit = winners.won - winners.paid;
  fs.writeSync(statsFile, `${JSON.stringify(winners)}\n`);

  fs.closeSync(statsFile);
};

// args typed as ICopyFilesArguments
export const args = parse<IArguments>({
  filePath: { type: String, optional: true },
  pretime: { type: Number, defaultValue: 5 },
  stake: { type: Number, defaultValue: 1 },
  maxLay: { type: Number, defaultValue: 5 },
});

main(args);
