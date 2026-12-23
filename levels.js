// 10x7 Raster pro Raum
// # = Wand, . = Boden, S = Schalter, D = Tür/Portal (geschlossen), G = Ziel (Schokocreme), H = Herz
window.LEVELS = [
  {
    name: "Vorraum der Hütte",
    spawn: { col: 1, row: 3 },
    doorTarget: 1,
    grizzy: { col: 6, row: 2, dir: "down" },
    map: [
      "##########",
      "#...H....#",
      "#..##....#",
      "#..#.....D",
      "#..#..S..#",
      "#........#",
      "##########"
    ]
  },
  {
    name: "Vorratskammer",
    spawn: { col: 1, row: 3 },
    doorTarget: 2,
    grizzy: { col: 5, row: 5, dir: "right" },
    map: [
      "##########",
      "#..S..#..#",
      "#.##..#..#",
      "#..#..H..D",
      "#..#..##.#",
      "#........#",
      "##########"
    ]
  },
  {
    name: "Wohnzimmer – Schokocreme!",
    spawn: { col: 1, row: 3 },
    doorTarget: null,
    grizzy: { col: 7, row: 3, dir: "left" },
    map: [
      "##########",
      "#..H.....#",
      "#.##.###.#",
      "#..S..#G.#",
      "#.##..#..#",
      "#........#",
      "##########"
    ]
  }
];
