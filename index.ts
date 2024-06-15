import fs from 'fs';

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


const file = 'compiled_2024_05_13.json'

const func = async () => {

    const outfile = fs.openSync('output.log', 'w')
    const datastr = fs.readFileSync(file);
    const data: TimeMarketData = JSON.parse(datastr.toString());

    Object.keys(data).map(e => {
        fs.writeSync(outfile, `${e}\n`);
        const winner = findWinner(data[e])
        fs.writeSync(outfile, `${winner?.Name}, ${winner?.Prices[0].bestBack.price}, ${winner?.Prices[0].bestLay.price}\n`)
    })

    fs.closeSync(outfile);
}

func();

function findWinner(raceData: MarketData[]): MarketData | undefined {

    let result: MarketData | undefined = undefined;

    raceData.map(runner => {
        runner.Prices.map(price => {
            if (price.state === "WINNER") {
                result = runner;
            }
        })
    })

    return result;
}
