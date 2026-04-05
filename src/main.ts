import "./style.css";
import { setupBoard } from "./board";
import { startGame } from "./game";

const app = document.querySelector<HTMLDivElement>("#app")!;
setupBoard(app);

let stop = startGame();

async function restart() {
  await stop();
  app?.replaceChildren();

  localStorage.clear();

  setupBoard(app);
  stop = startGame();
}

const restartButton = document.getElementById("restart-button");
restartButton?.addEventListener("click", restart);
