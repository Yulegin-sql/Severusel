"use strict";

const missions = [
  { name: "Линия у маяка", size: 4, station: 8, seed: 361 },
  { name: "Перевал", size: 5, station: 12, seed: 179 },
  { name: "Дальний ретранслятор", size: 6, station: 29, seed: 948 }
];
const directions = ["север", "восток", "юг", "запад"];
const get = (id) => document.getElementById(id);
const board = get("board");
const reward = get("reward");
const wish = get("wish");
const unwrap = get("unwrap");
const wishes = [
  "Пусть этой зимой всё важное складывается с первого раза, а на любимые дела остаётся время.",
  "Пусть в новом году найдётся время на тот проект, который давно хочется начать.",
  "Пусть даже в самую сильную метель рядом будут люди, с которыми тепло.",
  "Желаем ясных мыслей, снежных выходных и побольше поводов гордиться собой.",
  "Пусть новый год принесёт хороший сигнал, крепкий чай и удачные релизы."
];
let mission = 0;
let masks = [];
let tiles = [];
let wires = [];
let turns = 0;
let complete = false;

function neighbor(index, direction, size) {
  const row = Math.floor(index / size);
  const column = index % size;
  const y = row + [-1, 0, 1, 0][direction];
  const x = column + [0, 1, 0, -1][direction];
  return x >= 0 && y >= 0 && x < size && y < size ? y * size + x : -1;
}

function rotate(mask) {
  return ((mask << 1) | (mask >> 3)) & 15;
}

function makeField({ size, station, seed }) {
  const random = (length) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor(seed / 4294967296 * length);
  };
  const field = Array(size * size).fill(0);
  const visited = new Set([station]);
  const frontier = [station];
  // Each new module joins the existing network through a single connection.
  while (frontier.length) {
    const pick = random(frontier.length);
    const from = frontier[pick];
    const options = directions.map((_, d) => [neighbor(from, d, size), d])
      .filter(([to]) => to >= 0 && !visited.has(to));
    if (!options.length) {
      frontier.splice(pick, 1);
      continue;
    }
    const [to, d] = options[random(options.length)];
    field[from] |= 1 << d;
    field[to] |= 1 << ((d + 2) % 4);
    visited.add(to);
    frontier.push(to);
  }
  return field.map((mask, index) => {
    const rotations = index === station ? 0 : random(4);
    for (let turn = 0; turn < rotations; turn++) mask = rotate(mask);
    return mask;
  });
}

function connected({ size, station }) {
  const powered = new Set([station]);
  const queue = [station];
  for (const from of queue) {
    for (let d = 0; d < 4; d++) {
      if (!(masks[from] & (1 << d))) continue;
      const to = neighbor(from, d, size);
      if (to < 0 || powered.has(to) || !(masks[to] & (1 << ((d + 2) % 4)))) continue;
      powered.add(to);
      queue.push(to);
    }
  }
  return powered;
}

function render() {
  const current = missions[mission];
  const powered = connected(current);
  const count = powered.size - 1;
  const total = masks.length - 1;
  complete = count === total;
  tiles.forEach((tile, index) => {
    const station = index === current.station;
    tile.classList.toggle("power", powered.has(index));
    const ports = directions.filter((_, direction) => {
      const open = Boolean(masks[index] & (1 << direction));
      wires[index][direction].hidden = !open;
      return open;
    });
    const row = Math.floor(index / current.size) + 1;
    const column = index % current.size + 1;
    tile.setAttribute("aria-label", [
      station ? "Станция" : "Модуль", "ряд " + row, "столбец " + column,
      ports.join(", "), powered.has(index) ? "есть сигнал" : "нет сигнала"
    ].join(". "));
  });
  get("signal").textContent = count;
  get("total").textContent = "из " + total + " узлов";
  get("progress").max = total;
  get("progress").value = count;
  get("moves").textContent = turns;
  const last = mission === missions.length - 1;
  const status = complete
    ? (last ? "Связь восстановлена. Полярная смена завершена!" : "Сектор на связи. Можно идти дальше.")
    : (count ? "Сигнал проходит. Проверь ответвления." : "Станция ждёт подключения.");
  if (get("status").textContent !== status) get("status").textContent = status;
  get("next").hidden = !complete;
  get("show-reward").hidden = !(complete && last);
  get("next").textContent = last ? "Начать новую смену" : "Следующий сектор";
}

function start(index) {
  mission = index;
  wish.hidden = true;
  wish.textContent = "";
  unwrap.hidden = false;
  const current = missions[mission];
  turns = 0;
  masks = makeField(current);
  wires = [];
  get("sector").textContent = current.name;
  get("mission").textContent = "СЕКТОР 0" + (mission + 1) + " / 0" + missions.length;
  board.style.setProperty("--size", current.size);
  tiles = masks.map((_, position) => {
    const tile = document.createElement("button");
    tile.type = "button";
    tile.className = "tile";
    if (position === current.station) tile.classList.add("station");
    wires[position] = directions.map((_, d) => {
      const port = document.createElement("span");
      port.className = "wire";
      port.style.setProperty("--rotation", d * 90 + "deg");
      return port;
    });
    const hub = document.createElement("span");
    hub.className = "hub";
    tile.append(...wires[position], hub);
    tile.addEventListener("click", () => {
      if (complete || position === current.station) return;
      masks[position] = rotate(masks[position]);
      turns++;
      render();
      if (complete && mission === missions.length - 1) reward.showModal();
    });
    return tile;
  });
  board.replaceChildren(...tiles);
  render();
}

get("reset").addEventListener("click", () => start(mission));
get("next").addEventListener("click", () => {
  start((mission + 1) % missions.length);
  tiles[0].focus();
});
get("show-reward").addEventListener("click", () => reward.showModal());
unwrap.addEventListener("click", () => {
  wish.textContent = wishes[Math.floor(Math.random() * wishes.length)];
  wish.hidden = false;
  get("reward").querySelector("form button").focus();
  unwrap.hidden = true;
});
start(0);
