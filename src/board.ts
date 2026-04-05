import type { Player, Trade } from "./game";
import { buildGraph, updateGraph } from "./graph";

function getCoordinates(index: number): {
  x: number;
  y: number;
  direction: number;
} {
  if (index < 10) {
    return { x: 9 - index, y: 9, direction: 0 };
  } else if (index <= 18) {
    return { x: 0, y: 9 - (index - 9), direction: 1 };
  } else if (index <= 27) {
    return { x: index - 18, y: 0, direction: 2 };
  } else {
    return { x: 9, y: index - 27, direction: 3 };
  }
}

export const roads = new Map<number, number>([
  [1, 0],
  [3, 0],
  [5, 1],
  [7, 1],
  [8, 1],
  [10, 2],
  [11, 2],
  [13, 2],
  [15, 3],
  [17, 3],
  [19, 4],
  [20, 4],
  [24, 5],
  [26, 5],
  [28, 6],
  [29, 6],
  [31, 6],
  [33, 7],
  [35, 7],
  [4, 8],
  [14, 8],
  [23, 8],
  [32, 8],
]);

export const colors = [
  "#C5B4E3",
  "cyan",
  "pink",
  "orange",
  "#ff6666",
  "yellow",
  "lightgreen",
  "lightblue",
  "white",
];

export const playerColors = ["purple", "blue", "red", "brown"];

export function getPrice(road: number): number {
  if (road == 0) {
    return 50;
  } else if (road == 1) {
    return 100;
  } else if (road == 2) {
    return 140;
  } else if (road == 3) {
    return 180;
  } else if (road == 4) {
    return 220;
  } else if (road == 5) {
    return 290;
  } else if (road == 6) {
    return 300;
  } else if (road == 7) {
    return 350;
  } else if (road == 8) {
    return 200;
  }
  throw new Error("invalid road");
}

let transactionLog: HTMLDivElement;

let tilesMap: Map<number, HTMLDivElement> = new Map();

export function setupBoard(container: HTMLDivElement) {
  playerElems = [];

  const grid = document.createElement("div");
  grid.classList.add("grid");

  for (let tile_index = 0; tile_index < 9 * 4; tile_index++) {
    const coordinates = getCoordinates(tile_index);

    const tile = document.createElement("div");
    tile.style.gridColumn = `${coordinates.x + 1}`;
    tile.style.gridRow = `${coordinates.y + 1}`;
    tile.style.flexDirection =
      coordinates.direction == 0
        ? "column"
        : coordinates.direction == 1
        ? "row-reverse"
        : coordinates.direction == 2
        ? "column-reverse"
        : "row";
    tile.classList.add("tile");

    let road = roads.get(tile_index);
    if (typeof road == "number") {
      const roadIndicator = document.createElement("div");
      roadIndicator.classList.add("road-indicator");
      roadIndicator.style.backgroundColor = colors[road];
      tile.appendChild(roadIndicator);

      roadIndicator.style.writingMode = coordinates.direction % 2 ? "tb" : "lr";

      const text = document.createTextNode(`€${getPrice(road)}`);
      roadIndicator.appendChild(text);

      const houses = document.createElement("div");
      houses.classList.add("houses");

      tile.appendChild(houses);
    } else {
      const bigQuestionMark = document.createElement("div");
      tile.style.backgroundColor = "white";
      tile.appendChild(bigQuestionMark);

      bigQuestionMark.textContent =
        tile_index == 2 ? "Tax" : tile_index == 0 ? "Go" : "?";
      bigQuestionMark.classList.add("big-question-mark");
    }

    tilesMap.set(tile_index, tile);

    grid.appendChild(tile);
  }

  transactionLog = document.createElement("div");
  transactionLog.classList.add("transaction-log");
  grid.appendChild(transactionLog);

  container.appendChild(grid);

  const moneyIndicator = createMoneyIndicator();
  container.appendChild(moneyIndicator);
}

export function addHouse(tile: number, player: number) {
  const housesDiv = tilesMap.get(tile)!.getElementsByClassName("houses")[0];

  const house = document.createElement("div");
  house.classList.add("house");

  housesDiv.appendChild(house);
}

let graphElement: HTMLDivElement;

export function clearAllHouses(tile: number) {
  const housesDiv = tilesMap.get(tile)!.getElementsByClassName("houses")[0];
  housesDiv.replaceChildren();
}

let playerElems: HTMLDivElement[] = [];
function createMoneyIndicator(): HTMLDivElement {
  const root = document.createElement("div");
  root.classList.add("money-indicators");
  for (let i = 0; i < 4; i++) {
    const playerElem = document.createElement("div");
    playerElem.classList.add("player-elem");
    const titleCard = document.createElement("div");
    titleCard.classList.add("title-card");
    titleCard.style.backgroundColor = playerColors[i];

    playerElem.appendChild(titleCard);

    const properties = document.createElement("div");
    playerElem.appendChild(properties);
    properties.classList.add("properties");

    root.appendChild(playerElem);
    playerElems.push(playerElem);
  }

  graphElement = buildGraph();
  root.appendChild(graphElement);
  return root;
}

export function updateGraphData(data: [number[][], number[][]]) {
  updateGraph(graphElement, data);
}

let playerTokens: HTMLDivElement[] = [];
export function updatePlayers(players: Player[]) {
  while (playerTokens.length < players.length) {
    const token = document.createElement("div");
    token.style.backgroundColor = playerColors[playerTokens.length];
    token.classList.add("token");
    playerTokens.push(token);
    document.body.appendChild(token);
  }

  let playersPerTile = new Map<number, number>();

  for (let i = 0; i < players.length; i++) {
    let coordinates = getCoordinates(players[i].tile);

    let p = playersPerTile.get(players[i].tile) ?? 0;
    playersPerTile.set(players[i].tile, p + 1);

    playerTokens[i].style.left = `${coordinates.x * 5 + 2 + p}rem`;
    playerTokens[i].style.top = `${coordinates.y * 5 + 2}rem`;

    playerElems[i].childNodes[0].textContent = `€${players[i].money}`;

    let properties = playerElems[i].childNodes[1] as HTMLDivElement;

    properties.replaceChildren(
      ...Array.from(players[i].owned_properties)
        .sort((i, j) => roads.get(i)! - roads.get(j)!)
        .map((property: number): HTMLDivElement => {
          const div = document.createElement("div");
          div.classList.add("property");
          div.textContent = `${property}`;
          div.style.backgroundColor = colors[roads.get(property)!];

          if (players[i].mortgaged_properties.has(property)) {
            div.style.transform = "rotate(135deg)";
          }

          return div;
        })
    );
  }
}

export function addTransaction(transaction: HTMLDivElement) {
  transactionLog.appendChild(transaction);
  transactionLog.scrollTop = transactionLog.scrollHeight;
}
