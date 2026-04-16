import {
  BOARD_SIZE,
  addHouse,
  addTransaction,
  clearAllHouses,
  getPrice,
  roads,
  updateDice,
  updateGraphData,
  updatePlayers,
} from "./board";
import { formatTransactionLogEntry } from "./format_message";
import { deserialize, serialize } from "./serialize";

export type Player = {
  money: number;
  tile: number;
  owned_properties: Set<number>;
  bankrupt: boolean;
  mortgaged_properties: Set<number>;
  houses: Map<number, number>;
};

const startingMoney = 1600;

function getDefaultPlayers(): Player[] {
  return [0, 1, 2, 3].map((_) => ({
    money: startingMoney,
    tile: 0,
    owned_properties: new Set(),
    bankrupt: false,
    mortgaged_properties: new Set(),
    houses: new Map(),
  }));
}

function sleep(duration_millis: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, duration_millis);
  });
}

function getTilesForRoad(road: number): number[] {
  return new Array(BOARD_SIZE * 4)
    .fill(0)
    .map((_, tile) => tile)
    .filter((tile) => roads.get(tile) == road);
}

async function onLandOnSpace(players: Player[], turn_order: number) {
  const player = players[turn_order];

  let road: number | undefined = roads.get(players[turn_order].tile);
  let owner = players.findIndex((i) =>
    i.owned_properties.has(players[turn_order].tile)
  );
  if (road === undefined) {
    if (player.tile == 0) {
      return;
    }
    if (Math.random() < 0.45 || player.tile == 2) {
      const price = Math.min(
        player.money,
        Math.random() < 0.25 || player.tile == 2 ? 100 : 50
      );
      player.money -= price;
      addTransaction(
        formatTransactionLogEntry`${{
          type: "player",
          id: turn_order,
        }} lost €${price} from a ${player.tile == 2 ? "tax" : "chance"} space`
      );
    } else if (Math.random() < 0.45) {
      const targetTile = Math.floor(Math.random() ** 4 * 4) * (BOARD_SIZE - 1);

      if (targetTile == player.tile) {
        return;
      }

      addTransaction(
        formatTransactionLogEntry`${{
          type: "player",
          id: turn_order,
        }} landed on a chance spot and was teleported to ${
          targetTile == 0 ? "the start" : targetTile
        }`
      );
      player.tile = targetTile;
    }
  }
  if (owner == turn_order && road != undefined) {
    console.log("Landed on own tile");
    const owns_all = getTilesForRoad(road).every(
      (i) =>
        players[owner].owned_properties.has(i) &&
        !players[owner].mortgaged_properties.has(i)
    );
    console.log("owns_all", owns_all);
    if (owns_all && player.mortgaged_properties.size == 0) {
      const price = getPrice(road!);

      if (price <= player.money) {
        player.houses.set(
          player.tile,
          (player.houses.get(player.tile) ?? 0) + 1
        );
        player.money -= price;

        addTransaction(
          formatTransactionLogEntry`${{
            type: "player",
            id: turn_order,
          }} paid €${price} to build a house on ${{
            type: "tile",
            id: player.tile,
          }}`
        );

        addHouse(player.tile, turn_order);
        await sleep(500);
      }
    }
  } else if (owner >= 0 && road !== undefined) {
    if (players[owner].mortgaged_properties.has(player.tile)) {
      return;
    }
    let price = getPrice(road) * 0.2;

    const owns_all = getTilesForRoad(road).every(
      (i) =>
        players[owner].owned_properties.has(i) &&
        !players[owner].mortgaged_properties.has(i)
    );
    if (owns_all) {
      price *= 2 + (players[owner].houses.get(player.tile) ?? 0);
    }

    while (player.money < price) {
      const property_to_mortgage = getBestPropertyToMortgage(player);
      if (property_to_mortgage !== undefined) {
        const mortgage_price = mortgageValue(player, property_to_mortgage);

        addTransaction(
          formatTransactionLogEntry`${{
            type: "player",
            id: turn_order,
          }} can not afford to pay ${{
            type: "player",
            id: owner,
          }} ${price}
          and takes a mortgage on ${{
            type: "tile",
            id: property_to_mortgage,
          }} and earns €${mortgage_price}`
        );

        player.mortgaged_properties.add(property_to_mortgage);
        player.money += mortgage_price;
      } else {
        player.bankrupt = true;
        players[owner].money += player.money;
        player.money = 0;

        player.owned_properties.forEach(clearAllHouses);
        player.mortgaged_properties.clear();
        player.owned_properties.clear();

        addTransaction(
          formatTransactionLogEntry`${{
            type: "player",
            id: turn_order,
          }} can not afford to pay €${price} ${{
            type: "player",
            id: owner,
          }} for landing on ${{
            type: "tile",
            id: player.tile,
          }} and goes bankrupt`
        );

        return;
      }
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
        }} for landing on ${{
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
}

function mortgageValue(player: Player, tile: number): number {
  const basePrice = getPrice(roads.get(tile)!);
  const multiplier = 1 + (player.houses.get(tile) ?? 0);
  return basePrice * multiplier;
}

async function payOffMortgages(players: Player[], turn_order: number) {
  const player = players[turn_order];

  for (const property of player.mortgaged_properties) {
    const price = mortgageValue(player, property);
    if (player.money >= price) {
      player.mortgaged_properties.delete(property);
      player.money -= price;

      addTransaction(
        formatTransactionLogEntry`${{
          type: "player",
          id: turn_order,
        }} paid ${price} to pay off their mortgage on ${{
          type: "tile",
          id: property,
        }}`
      );

      return;
    }
  }
}

async function turn(players: Player[], turn_order: number) {
  const player = players[turn_order];
  if (player.bankrupt) {
    return;
  }
  let dice1 = Math.floor(Math.random() * 6 + 1);
  let dice2 = Math.floor(Math.random() * 6 + 1);
  let roll = dice1 + dice2;
  updateDice(dice1, dice2);

  for (let i = 0; i < roll; i++) {
    player.tile += 1;
    if (player.tile >= (BOARD_SIZE - 1) * 4) {
      player.tile -= (BOARD_SIZE - 1) * 4;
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

  await onLandOnSpace(players, turn_order);
  await payOffMortgages(players, turn_order);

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

function getBestPropertyToMortgage(player: Player): number | undefined {
  const propertiesByRoad = [...player.owned_properties]
    .filter((i) => !player.mortgaged_properties.has(i))
    .map((i) => ({ tile: i, road: roads.get(i)! }))
    .sort((a, b) => a.road - b.road);

  let grouped = propertiesByRoad.reduce(
    (a: { tile: number; road: number }[][], b) => {
      if (a.length == 0 || a[0][0].road != b.road) {
        a.push([]);
      }
      a[a.length - 1].push(b);
      return a;
    },
    []
  );
  grouped.sort((a, b) => a.length - b.length);
  return grouped[0]?.[0]?.tile;
}

function getGoodTrades(players: Player[]): Trade[][] {
  let trades = [];
  for (let turn_order = 0; turn_order < players.length; turn_order++) {
    let good_trades: Trade[] = [];
    for (const tile of players[turn_order].owned_properties) {
      if (players[turn_order].mortgaged_properties.has(tile)) {
        continue;
      }
      let road = roads.get(tile)!;
      let tiles = getTilesForRoad(road);
      let owners = tiles.map((i) => getOwner(players, i));
      let owned_by_player = owners.filter((i) => i == turn_order).length;
      if (owned_by_player == tiles.length) {
        continue;
      }
      let first_other_tile = tiles.find(
        (_, j) =>
          owners[j] != undefined &&
          owners[j] != turn_order &&
          !players[owners[j]!].mortgaged_properties.has(j)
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

  let potentialTrades: [Trade, Trade][] = [];
  for (const trade of trades_for_player) {
    let owner = getOwner(players, trade.trade_target)!;
    for (const trade2 of trades[owner]) {
      if (
        trade2.priority == trade.priority &&
        getOwner(players, trade2.trade_target) == turn_order &&
        trade.road != trade2.road
      ) {
        potentialTrades.push([trade, trade2]);
      }
    }
  }

  function getValue(trade_pair: [Trade, Trade]): number {
    const priority_bonus = trade_pair[0].priority == "finish" ? -100 : 0;
    const value = trade_pair[0].road - trade_pair[1].road;
    return priority_bonus + value;
  }

  potentialTrades.sort((a, b) => getValue(a) - getValue(b));

  if (potentialTrades.length >= 1) {
    const [trade, trade2] = potentialTrades[0];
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
    return true;
  }
  return false;
}

export function startGame(): () => Promise<void> {
  let running = true;

  const players: Player[] = localStorage.getItem("players")
    ? (deserialize(localStorage.getItem("players")!) as Player[])
    : getDefaultPlayers();
  let wealth_history: [number[][], number[][]] = localStorage.getItem(
    "wealth_history"
  )
    ? (deserialize(localStorage.getItem("wealth_history")!) as [
        number[][],
        number[][]
      ])
    : [
        [[startingMoney, startingMoney, startingMoney, startingMoney]],
        [[startingMoney, startingMoney, startingMoney, startingMoney]],
      ];

  players.forEach((player, i) => {
    for (let [tile, count] of player.houses?.entries() ?? []) {
      for (let i = 0; i < count; i++) {
        addHouse(tile, i);
      }
    }
  });

  let promise = (async function () {
    await sleep(5);
    updateGraphData(wealth_history);

    updatePlayers(players);
    let activePlayer = 0;
    for (; running; ) {
      await turn(players, activePlayer);
      activePlayer += 1;
      activePlayer %= 4;

      await sleep(1000);

      if (activePlayer == 0) {
        wealth_history[0].push(players.map((i) => i.money));
        wealth_history[1].push(
          players.map(
            (i) =>
              i.money +
              [...i.owned_properties]
                .map((property) =>
                  i.mortgaged_properties.has(property)
                    ? 0
                    : getPrice(roads.get(property)!) *
                      (1 + (i.houses.get(property) ?? 0))
                )
                .reduce((a, b) => a + b, 0)
          )
        );

        updateGraphData(wealth_history);
        localStorage.setItem("wealth_history", serialize(wealth_history));
        localStorage.setItem("players", serialize(players));
      }
    }
  })();

  return async () => {
    console.log("Stopped");
    running = false;
    await promise;
  };
}
