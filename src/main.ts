import "./style.css";
import { setupBoard } from "./board";
import { startGame } from "./game";

const app = document.querySelector<HTMLDivElement>("#app");
setupBoard(app!);

startGame();
