import fs from "fs";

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

const winners = {
  right: 0,
  wrong: 0,
  paid: 0,
  won: 0,
  profit: 0,
};

const outfile = fs.openSync("output.log", "w");
const winnerFile = fs.openSync("winners.log", "w");

const func = async (outfile: number, file: string, winnerFile: number) => {
  const datastr = fs.readFileSync(file);
  const data: TimeMarketData = JSON.parse(datastr.toString());

  Object.keys(data).map((e) => {
    const winner = findWinner(data[e]);
    const { bestOdds, pricePoint } = findDestOdds(data[e]);

    if (winner && bestOdds && winner?.Name !== null) {
      fs.writeSync(outfile, `${e}\n`);
      fs.writeSync(
        outfile,
        `${winner?.Name}, ${winner?.Prices[pricePoint].bestBack.price}, ${winner?.Prices[pricePoint].bestLay.price}\n`
      );
      fs.writeSync(
        outfile,
        `${bestOdds?.Name}, ${bestOdds?.Prices[pricePoint].bestBack.price}, ${bestOdds?.Prices[pricePoint].bestLay.price}\n`
      );
      fs.writeSync(outfile, `${bestOdds?.Prices[pricePoint].time}\n`);

      if (winner?.Name === bestOdds?.Name) {
        winners.right += 1;
        winners.paid += (bestOdds?.Prices[pricePoint].bestLay.price - 1) * 2;
        fs.writeSync(
          winnerFile,
          `${winner?.Name}, ${winner?.Prices[pricePoint].bestBack.price}, ${winner?.Prices[pricePoint].bestLay.price}\n`
        );
      } else {
        winners.wrong += 1;
        winners.won += 2;
      }
    }
  });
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

function findDestOdds(raceData: MarketData[]): {
  bestOdds: MarketData | undefined;
  pricePoint: number;
} {
  let bestOdds: MarketData | undefined = undefined;
  let bestOddsPrice = 1000;

  const pricePoint = Math.floor(raceData[0].Prices.length * 0.65);
  raceData.map((runner) => {
    if (runner.Prices[pricePoint].bestBack.price < bestOddsPrice) {
      bestOdds = runner;
      bestOddsPrice = runner.Prices[pricePoint].bestBack.price;
    }
  });

  return { bestOdds, pricePoint };
}

const files = fs.readdirSync(".");

files.map((file) => {
  console.log(file);
  if (file.startsWith("compiled_")) {
    func(outfile, file, winnerFile);
  }
});

fs.closeSync(outfile);
fs.closeSync(winnerFile);
console.log(winners);
