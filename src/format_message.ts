import { colors, playerColors, roads } from "./board";

export type TransactionParticipant = {
  type: "player" | "tile" | "bank";
  id: number;
};

export function formatTransactionLogEntry(
  strings: TemplateStringsArray,
  ...values: (TransactionParticipant | string | number)[]
): HTMLDivElement {
  const transaction = document.createElement("div");
  transaction.classList.add("transaction");

  let index = 0;
  for (const string of strings) {
    transaction.appendChild(document.createTextNode(string));

    if (index < values.length) {
      let value = values[index];

      if (typeof value == "number") {
        transaction.append(document.createTextNode(`${value}`));
      } else if (typeof value == "string") {
        transaction.append(document.createTextNode(value));
      } else {
        transaction.appendChild(getLogo(value));
      }
    }
    index++;
  }
  return transaction;
}

function getLogo(participant: TransactionParticipant): HTMLDivElement {
  if (participant.type == "bank") {
    const div = document.createElement("div");
    div.style.width = "1.5rem";
    div.style.height = "1.5rem";
    div.style.backgroundColor = "black";
    return div;
  } else if (participant.type == "player") {
    const div = document.createElement("div");
    div.style.width = "2rem";
    div.style.height = "2rem";
    div.style.borderRadius = "1rem";
    div.style.backgroundColor = playerColors[participant.id];
    return div;
  } else if (participant.type == "tile") {
    const div = document.createElement("div");
    div.style.width = "2rem";
    div.style.height = "2rem";
    div.style.border = "1px solid black";
    div.style.padding = "0.25rem";
    div.style.backgroundColor = colors[roads.get(participant.id)!];
    div.textContent = `${participant.id}`;

    return div;
  } else {
    throw new Error("invalid participant");
  }
}
