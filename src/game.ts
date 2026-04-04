import { addTransaction, getPrice, roads, updatePlayers } from "./board";
import { formatTransactionLogEntry } from "./format_message";

export type Player = {
  money: number;
  tile: number;
  owned_properties: Set<number>;
  bankrupt: boolean;
};

function getDefaultPlayers(): Player[] {
  return [0, 1, 2, 3].map((i) => ({
    money: 350,
    tile: 0,
    owned_properties: new Set(),
    bankrupt: false,
  }));
}

function sleep(duration_millis: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, duration_millis);
  });
}

function getTilesForRoad(road: number): number[] {
  return new Array(9 * 4)
    .fill(0)
    .map((_, tile) => tile)
    .filter((tile) => roads.get(tile) == road);
}

async function turn(players: Player[], turn_order: number) {
  const player = players[turn_order];
  if (player.bankrupt) {
    return;
  }
  const roll = Math.floor(Math.random() + Math.random() * 8 + 2);

  for (let i = 0; i < roll; i++) {
    player.tile += 1;
    if (player.tile > 9 * 4) {
      player.tile -= 9 * 4;
      player.money += 200;

      addTransaction(
        formatTransactionLogEntry`${{
          type: "player",
          id: turn_order,
        }} passed "Go" and earned €200`
      );
    }
    updatePlayers(players);
    await sleep(250);
  }

  let road: number | undefined = roads.get(players[turn_order].tile);
  let owner = players.findIndex((i) =>
    i.owned_properties.has(players[turn_order].tile)
  );
  if (road === undefined) {
    if (Math.random() < 0.25) {
      const price = Math.min(player.money, 50);
      player.money -= price;
      addTransaction(
        formatTransactionLogEntry`${{
          type: "player",
          id: turn_order,
        }} lost €${price} from a chance space`
      );
    } else if (Math.random() < 0.25) {
      addTransaction(
        formatTransactionLogEntry`${{
          type: "player",
          id: turn_order,
        }} landed on a chance spot and was teleported to the start`
      );
      player.tile = 0;
    }
  }
  if (owner >= 0 && road !== undefined) {
    let price = getPrice(road) * 0.2;

    const owns_all = getTilesForRoad(road).every((i) =>
      players[owner].owned_properties.has(i)
    );
    if (owns_all) {
      price *= 2;
    }

    players[owner].money += price;
    player.money -= price;
    if (turn_order != owner) {
      addTransaction(
        formatTransactionLogEntry`${{
          type: "player",
          id: turn_order,
        }} paid €${price} ${{
          type: "player",
          id: owner,
        }} €${price} for landing on ${{
          type: "tile",
          id: player.tile,
        }}`
      );
    }
  } else if (road !== undefined) {
    let price = getPrice(road);
    if (price <= player.money) {
      player.money -= price;
      player.owned_properties.add(player.tile);
      addTransaction(
        formatTransactionLogEntry`${{
          type: "player",
          id: turn_order,
        }} paid €${price} to buy ${{
          type: "tile",
          id: player.tile,
        }}`
      );
    }
  }

  if (player.money < 0) {
    player.bankrupt = true;
    player.owned_properties.clear();
  }
  updatePlayers(players);
  await sleep(500);

  if (trade(turn_order, players)) {
    await sleep(500);
  }
}

export type Trade = {
  priority: "finish" | "advance";
  player: number;
  road: number;
  trade_target: number;
};

function getOwner(players: Player[], tile: number): number | undefined {
  let owner = players.findIndex((i) => i.owned_properties.has(tile));
  return owner >= 0 ? owner : undefined;
}

function getGoodTrades(players: Player[]): Trade[][] {
  let trades = [];
  for (let turn_order = 0; turn_order < players.length; turn_order++) {
    let good_trades: Trade[] = [];
    for (const tile of players[turn_order].owned_properties) {
      let road = roads.get(tile)!;
      let tiles = getTilesForRoad(road);
      let owners = tiles.map((i) => getOwner(players, i));
      let owned_by_player = owners.filter((i) => i == turn_order).length;
      if (owned_by_player == tiles.length) {
        continue;
      }
      let first_other_tile = tiles.find(
        (_, j) => owners[j] != undefined && owners[j] != turn_order
      );
      if (first_other_tile === undefined) {
        continue;
      }
      good_trades.push({
        priority: owned_by_player == owners.length - 1 ? "finish" : "advance",
        player: turn_order,
        road: road,
        trade_target: first_other_tile!,
      });
    } /// Dreamer, Cult Leader, Librarian
    trades.push(good_trades);
  }
  return trades;
}

function trade(turn_order: number, players: Player[]): boolean {
  let trades = getGoodTrades(players);

  let trades_for_player = trades[turn_order];
  for (const trade of trades_for_player) {
    let owner = getOwner(players, trade.trade_target)!;
    for (const trade2 of trades[owner]) {
      if (
        trade2.priority == trade.priority &&
        getOwner(players, trade2.trade_target) == turn_order &&
        trade.road != trade2.road
      ) {
        players[trade.player].owned_properties.add(trade.trade_target);
        players[trade2.player].owned_properties.delete(trade.trade_target);

        players[trade2.player].owned_properties.add(trade2.trade_target);
        players[trade.player].owned_properties.delete(trade2.trade_target);

        addTransaction(
          formatTransactionLogEntry`${{
            type: "player",
            id: turn_order,
          }} traded ${{
            type: "tile",
            id: trade2.trade_target,
          }} for ${{
            type: "player",
            id: trade2.player,
          }}'s ${{
            type: "tile",
            id: trade.trade_target,
          }}`
        );
        updatePlayers(players);

        //throw new Error("Stop");
        return true;
      }
    }
  }
  return false;
}

export async function startGame() {
  const players = getDefaultPlayers();

  updatePlayers(players);
  let activePlayer = 0;
  for (;;) {
    await turn(players, activePlayer);
    activePlayer += 1;
    activePlayer %= 4;

    await sleep(1000);
  }
}
