(() => {
  'use strict';

  const door = (id, x, y, label, to, arrival) => ({ id, kind: 'door', x, y, label, to, arrival });
  const marker = (id, kind, x, y, label) => ({ id, kind, x, y, label });

  window.createVesperfallRooms = function (spawn) {
    function room(name, width, floor, ledges, cast, objects, heals = []) {
      return {
        name,
        width,
        platforms: [
          ...floor.map(([x, w, y = 245]) => ({ x, y, w, kind: 'ground' })),
          ...ledges.map(([x, w, y, optional = false]) => ({ x, y, w, kind: 'branch', optional })),
        ],
        enemies: cast.map((args) => spawn(...args)),
        objects,
        pickups: heals.map(([x, y]) => ({ kind: 'heal', x, y, taken: false })),
      };
    }
    return {
      ward: room(
        'Ashbell Ward',
        1480,
        [[0, 1480]],
        [
          [825, 145, 204],
          [914, 142, 163],
          [990, 144, 122],
          [1064, 125, 81],
        ],
        [],
        [
          marker('iona', 'npc', 700, 245, 'Iona'),
          marker('orris', 'tender', 470, 245, 'Orris'),
          door('kilnDoor', 55, 245, 'Kiln Walk', 'kiln', 'wardDoor'),
          door('foundryLift', 350, 245, 'Foundry Lift', 'foundry', 'foundryLift'),
          door('wiresDoor', 1110, 81, 'Bellwire Rise', 'wires', 'wardDoor'),
          door('loftHoist', 1270, 245, 'Choir Hoist', 'loft', 'loftHoist'),
          door('belfryDoor', 1425, 245, 'Still Belfry', 'belfry', 'wardDoor'),
        ],
      ),
      kiln: room(
        'Kiln Walk',
        2650,
        [
          [0, 420],
          [475, 340, 237],
          [869, 475, 241],
          [1403, 405],
          [1875, 330, 240],
          [2255, 395],
        ],
        [
          [284, 135, 204],
          [414, 110, 171],
          [1250, 121, 198],
          [1370, 147, 163],
          [1542, 115, 197],
        ],
        [
          ['lunger', 1930, 240, 1890, 2185],
          ['flier', 1450, 155, 1220, 1680],
          ['lunger', 1090, 241, 890, 1320],
          ['flier', 660, 178, 496, 803],
          ['lunger', 265, 245, 21, 402],
        ],
        [
          door('foundryDoor', 52, 245, 'Cinder Foundry', 'foundry', 'kilnDoor'),
          door('wardDoor', 2580, 245, 'Ashbell Ward', 'ward', 'kilnDoor'),
        ],
        [[900, 226]],
      ),
      foundry: room(
        'Cinder Foundry',
        2490,
        [
          [0, 435],
          [488, 505, 241],
          [1056, 395],
          [1511, 366, 236],
          [1944, 546],
        ],
        [
          [451, 89, 203],
          [866, 155, 200],
          [1010, 105, 160],
          [1140, 150, 196],
          [1840, 120, 196],
          [2010, 100, 166],
        ],
        [
          ['flier', 2090, 170, 1963, 2320],
          ['lunger', 1650, 236, 1531, 1855],
          ['flier', 1230, 170, 1085, 1415],
          ['lunger', 640, 241, 507, 962],
          ['lunger', 272, 245, 145, 411],
        ],
        [
          door('kilnDoor', 2415, 245, 'Kiln Walk', 'kiln', 'foundryDoor'),
          { ...marker('cinder', 'tone', 140, 245, 'Cinder Tone'), tone: 'cinder' },
          door('foundryLift', 48, 245, 'Foundry Lift', 'ward', 'foundryLift'),
        ],
      ),
      wires: room(
        'Bellwire Rise',
        1690,
        [
          [0, 535],
          [584, 1106],
        ],
        [
          [1060, 144, 201, true],
          [300, 180, 204],
          [426, 160, 163],
          [542, 220, 122],
          [715, 145, 81],
          [804, 199, 40],
          [948, 180, -1],
          [1072, 170, -42],
          [1195, 250, -83],
          [1400, 260, -124],
        ],
        [
          ['flier', 579, 62, 475, 740],
          ['flier', 1140, -85, 985, 1282],
          ['lunger', 1525, -124, 1412, 1645],
        ],
        [
          door('wardDoor', 63, 245, 'Ashbell Ward', 'ward', 'wiresDoor'),
          marker('inscription', 'lore', 950, 245, 'Keeper’s Inscription'),
          marker('lioTally', 'tally', 1130, 201, 'Lio’s Brass Tally'),
          door('loftDoor', 1600, -124, 'Choir Loft', 'loft', 'wiresDoor'),
        ],
      ),
      loft: room(
        'Choir Loft',
        2460,
        [
          [0, 380],
          [430, 435, 237],
          [922, 320],
          [1301, 350, 241],
          [1714, 746],
        ],
        [
          [690, 131, 192],
          [852, 116, 162],
          [978, 162, 198],
          [1410, 146, 201],
          [1740, 160, 204],
          [1850, 153, 163],
          [1967, 155, 122],
          [2085, 330, 81],
        ],
        [
          ['flier', 271, 173, 60, 353],
          ['lunger', 611, 237, 449, 849],
          ['flier', 1150, 164, 975, 1225],
          ['lunger', 1510, 241, 1322, 1632],
          ['flier', 2060, 67, 1917, 2207],
        ],
        [
          door('wiresDoor', 62, 245, 'Bellwire Rise', 'wires', 'loftDoor'),
          { ...marker('choir', 'tone', 2240, 81, 'Choir Tone'), tone: 'choir' },
          door('loftHoist', 2370, 81, 'Choir Hoist', 'ward', 'loftHoist'),
        ],
        [[1340, 226]],
      ),
      belfry: room(
        'Still Belfry',
        1810,
        [[0, 1810]],
        [],
        [['guardian', 1310, 245, 796, 1582]],
        [
          door('wardDoor', 58, 245, 'Ashbell Ward', 'ward', 'belfryDoor'),
          marker('rest', 'rest', 570, 245, 'Vigil Bench'),
          door('shelterDoor', 1720, 245, 'Lantern Refuge', 'shelter', 'belfryDoor'),
        ],
      ),
      shelter: room(
        'Lantern Refuge',
        730,
        [[0, 730]],
        [],
        [],
        [
          door('belfryDoor', 56, 245, 'Still Belfry', 'belfry', 'shelterDoor'),
          marker('finalBell', 'bell', 493, 245, 'The Unrung Bell'),
        ],
      ),
    };
  };
})();
