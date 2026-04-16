/**
 * Generates an SVG representation of a dice face for a given number (1-6).
 * @param value The dice value (1 to 6)
 * @returns SVGSVGElement
 */
export function createDiceFace(value: number): SVGSVGElement {
  const svgNS = "http://www.w3.org/2000/svg";
  const size = 100;
  const radius = 8; // Radius of the dots

  // Create SVG element
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("viewBox", `0 0 ${size} ${size}`);
  svg.setAttribute("width", size.toString());
  svg.setAttribute("height", size.toString());

  // Create Dice Background (rounded rectangle)
  const rect = document.createElementNS(svgNS, "rect");
  rect.setAttribute("x", "5");
  rect.setAttribute("y", "5");
  rect.setAttribute("width", "90");
  rect.setAttribute("height", "90");
  rect.setAttribute("rx", "15"); // Corner rounding
  rect.setAttribute("fill", "white");
  rect.setAttribute("stroke", "black");
  rect.setAttribute("stroke-width", "2");
  svg.appendChild(rect);

  // Define potential dot positions (x, y)
  const positions: Record<number, [number, number][]> = {
    1: [[50, 50]],
    2: [
      [25, 25],
      [75, 75],
    ],
    3: [
      [25, 25],
      [50, 50],
      [75, 75],
    ],
    4: [
      [25, 25],
      [75, 25],
      [25, 75],
      [75, 75],
    ],
    5: [
      [25, 25],
      [75, 25],
      [50, 50],
      [25, 75],
      [75, 75],
    ],
    6: [
      [25, 25],
      [75, 25],
      [25, 50],
      [75, 50],
      [25, 75],
      [75, 75],
    ],
  };

  // Get the dots for the requested value (fallback to 1 if out of range)
  const dots = positions[value] || positions[1];

  // Draw dots
  dots.forEach(([cx, cy]) => {
    const circle = document.createElementNS(svgNS, "circle");
    circle.setAttribute("cx", cx.toString());
    circle.setAttribute("cy", cy.toString());
    circle.setAttribute("r", radius.toString());
    circle.setAttribute("fill", "black");
    svg.appendChild(circle);
  });

  return svg;
}

// Example usage:
// const dice = createDiceFace(5);
// document.body.appendChild(dice);
