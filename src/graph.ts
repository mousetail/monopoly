import { playerColors } from "./board";

// Configuration
const MARGIN = { top: 20, right: 30, bottom: 40, left: 50 };
const MAX_VAL = 4000;

let chartGroup;
let xAxisGroup: SVGGElement;
let yAxisGroup: SVGGElement;
let linePaths: SVGPathElement[] = []; // To store references for performance

/**
 * Creates the SVG structure and returns the container
 */
export function buildGraph(): HTMLDivElement {
  linePaths = [];
  const container = document.createElement("div");
  container.className = "graph-container";

  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");

  // Create a group for the chart to handle margins
  chartGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
  chartGroup.setAttribute(
    "transform",
    `translate(${MARGIN.left}, ${MARGIN.top})`
  );

  // Create axis groups
  xAxisGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
  yAxisGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");

  chartGroup.appendChild(xAxisGroup);
  chartGroup.appendChild(yAxisGroup);
  svg.appendChild(chartGroup);
  container.appendChild(svg);

  // Initialize paths for 4 players (Liquid and Net Worth)
  // 0-3: Liquid (Solid), 4-7: Net Worth (Dashed)
  for (let i = 0; i < 8; i++) {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", playerColors[i % 4]);
    path.setAttribute("stroke-width", "2");
    if (i >= 4) path.setAttribute("stroke-dasharray", "5,5"); // Dashed for net worth

    chartGroup.appendChild(path);
    linePaths.push(path);
  }

  return container;
}

export function updateGraph(
  container: HTMLDivElement,
  data: [number[][], number[][]]
) {
  const width = container.clientWidth!;
  const height = container.clientHeight!;

  const svg = container.firstChild as SVGSVGElement;

  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.style.width = `${width}px`;
  svg.style.height = `${height}px`;

  const [liquid, netWorth] = data;
  const numTurns = liquid.length;
  const chartWidth = width - MARGIN.left - MARGIN.right;
  const chartHeight = height - MARGIN.top - MARGIN.bottom;

  // Helper to map data to SVG coordinates
  const getX = (index: number) =>
    (index / Math.max(1, numTurns - 1)) * chartWidth;
  const getY = (val: number) => chartHeight - (val / MAX_VAL) * chartHeight;

  // Update Paths
  for (let p = 0; p < 4; p++) {
    let liquidPoints = "";
    let netWorthPoints = "";

    for (let t = 0; t < numTurns; t++) {
      const x = getX(t);
      const yLiq = getY(liquid[t][p]);
      const yNet = getY(netWorth[t][p]);

      liquidPoints += `${t === 0 ? "M" : "L"} ${x} ${yLiq} `;
      netWorthPoints += `${t === 0 ? "M" : "L"} ${x} ${yNet} `;
    }

    linePaths[p].setAttribute("d", liquidPoints);
    linePaths[p + 4].setAttribute("d", netWorthPoints);
  }

  updateAxes(numTurns, chartWidth, chartHeight);
}

/**
 * Renders axis ticks and labels
 */
function updateAxes(numTurns: number, w: number, h: number) {
  xAxisGroup.replaceChildren();
  yAxisGroup.replaceChildren();

  // Y Axis (Values 0 - 1500)
  const yTicks = 5;
  for (let i = 0; i <= yTicks; i++) {
    const val = (MAX_VAL / yTicks) * i;
    const y = h - (val / MAX_VAL) * h;

    createTick(yAxisGroup, -10, y, 0, y, val.toString(), "start", "middle");
  }

  // X Axis (Turns)
  const xTickInterval = Math.max(1, Math.ceil(numTurns / 5));
  for (let t = xTickInterval; t < numTurns; t += xTickInterval) {
    const x = (t / Math.max(1, numTurns - 1)) * w;
    createTick(xAxisGroup, x, h, x, h + 10, `Turn ${t + 1}`, "middle");
  }
}

function createTick(
  group: SVGGElement,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  label: string,
  anchor: "start" | "end" | "middle",
  dominant_baseline:
    | "auto"
    | "use-script"
    | "no-change"
    | "reset-size"
    | "ideographic"
    | "alphabetic"
    | "hanging"
    | "mathematical"
    | "central"
    | "middle"
    | "text-after-edge"
    | "text-before-edge"
    | "inherit" = "auto"
) {
  const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
  line.setAttribute("x1", `${x1}`);
  line.setAttribute("y1", `${y1}`);
  line.setAttribute("x2", `${x2}`);
  line.setAttribute("y2", `${y2}`);
  line.setAttribute("stroke", "#666");

  const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
  text.setAttribute("x", `${x2}`);
  text.setAttribute("y", `${y2 + (anchor === "middle" ? 10 : 0)}`);
  text.setAttribute("text-anchor", anchor);
  text.setAttribute("dominant-baseline", dominant_baseline);
  text.setAttribute("fill", "#999");
  text.style.fontSize = "10px";
  text.style.fontFamily = "sans-serif";
  text.textContent = label;

  group.appendChild(line);
  group.appendChild(text);
}
