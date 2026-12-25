import {
  addWire,
  emptyCircuit,
  makeComponent,
  type Circuit,
  type Component,
  type Kind,
  type Point,
} from "./model";
type Builder = {
  doc: Circuit;
  add: (
    kind: Kind,
    x: number,
    y: number,
    rotation?: number,
    value?: string,
  ) => Component;
  wire: (...points: [number, number][]) => void;
};
function builder(title: string): Builder {
  const b: Builder = {
    doc: { ...emptyCircuit(), title },
    add(kind, x, y, rotation = 0, value) {
      const c = makeComponent(b.doc, kind, { x, y });
      c.rotation = rotation;
      if (value !== undefined) c.value = value;
      b.doc.components.push(c);
      return c;
    },
    wire(...points) {
      b.doc = addWire(
        b.doc,
        points.map(([x, y]): Point => ({ x, y })),
      );
    },
  };
  return b;
}
export function rcExample(): Circuit {
  const b = builder("RC low-pass filter");
  b.add("vdc", 4, 10, 90, "5 V");
  b.add("resistor", 12, 5, 0, "1 kΩ");
  b.add("capacitor", 20, 10, 90, "100 nF");
  b.add("ground", 4, 17);
  b.wire([4, 7], [4, 5], [9, 5]);
  b.wire([15, 5], [20, 5], [20, 7]);
  b.wire([4, 13], [4, 15], [20, 15], [20, 13]);
  b.wire([4, 15], [4, 17]);
  b.wire([20, 5], [26, 5]);
  b.doc.annotations = [
    {
      id: "rc-out",
      position: { x: 26, y: 4 },
      text: "$V_{out}$",
      labelMode: "latex",
    },
  ];
  return b.doc;
}
export function diodeExample(): Circuit {
  const b = builder("LED current limiter");
  b.add("vdc", 4, 10, 90, "5 V");
  b.add("resistor", 12, 5, 0, "330 Ω");
  b.add("led", 20, 10, 90);
  b.add("ground", 4, 17);
  b.wire([4, 7], [4, 5], [9, 5]);
  b.wire([15, 5], [20, 5], [20, 7]);
  b.wire([20, 13], [20, 15], [4, 15], [4, 13]);
  b.wire([4, 15], [4, 17]);
  return b.doc;
}
export function transistorExample(): Circuit {
  const b = builder("Common-emitter amplifier");
  b.add("npn", 18, 13);
  b.add("resistor", 10, 13, 0, "10 kΩ");
  b.add("resistor", 20, 5, 90, "1 kΩ");
  b.add("ground", 20, 19);
  b.wire([13, 13], [15, 13]);
  b.wire([20, 8], [20, 10]);
  b.wire([20, 16], [20, 19]);
  const vcc = b.add("vcc", 20, 0, 0, "$V_{CC}$");
  vcc.labelMode = "latex";
  b.wire([20, 2], [20, 0]);
  b.wire([7, 13], [3, 13]);
  b.wire([20, 10], [27, 10]);
  b.doc.annotations = [
    {
      id: "bjt-in",
      position: { x: 1, y: 12 },
      text: "$v_{in}$",
      labelMode: "latex",
    },
    {
      id: "bjt-out",
      position: { x: 27, y: 9 },
      text: "$v_{out}$",
      labelMode: "latex",
    },
  ];
  return b.doc;
}
export function opampExample(): Circuit {
  const b = builder("Inverting amplifier");
  b.add("opamp", 19, 12);
  b.add("resistor", 8, 10, 0, "10 kΩ");
  b.add("resistor", 19, 4, 0, "100 kΩ");
  b.add("ground", 11, 18);
  b.wire([11, 10], [15, 10]);
  b.wire([15, 14], [11, 14], [11, 18]);
  b.wire([13, 10], [13, 4], [16, 4]);
  b.wire([22, 4], [27, 4], [27, 12], [23, 12]);
  b.wire([27, 12], [31, 12]);
  b.wire([5, 10], [2, 10]);
  b.wire([19, 9], [19, 7]);
  b.wire([19, 15], [19, 18]);
  b.doc.annotations = [
    {
      id: "oa-in",
      position: { x: 1, y: 9 },
      text: "$v_{in}$",
      labelMode: "latex",
    },
    {
      id: "oa-out",
      position: { x: 30, y: 11 },
      text: "$v_{out}$",
      labelMode: "latex",
    },
    {
      id: "oa-vp",
      position: { x: 20, y: 7 },
      text: "+15 V",
      labelMode: "text",
    },
    {
      id: "oa-vm",
      position: { x: 20, y: 18 },
      text: "−15 V",
      labelMode: "text",
    },
  ];
  return b.doc;
}
export function rectifierExample(): Circuit {
  const b = builder("Full-wave rectifier");
  b.add("vac", 4, 11, 90, "120 V").labelPosition = "left";
  b.add("transformer", 12, 11);
  // Two diode legs; each midpoint takes one end of the secondary.
  for (const x of [20, 44]) {
    b.add("diode", x, 4, 270);
    b.add("diode", x, 12, 270);
    b.wire([x, 7], [x, 9]);
  }
  b.add("capacitor", 26, 8, 90, "470 µF");
  b.add("resistor", 35, 8, 90, "1 kΩ");
  b.wire([4, 8], [9, 8]);
  b.wire([4, 14], [9, 14]);
  b.wire([15, 8], [20, 8]);
  b.wire([15, 14], [17, 14], [17, 18], [50, 18], [50, 8], [44, 8]);
  // Output rails: cathodes on top, anodes below, with the load between.
  b.wire([20, 1], [44, 1]);
  b.wire([20, 15], [44, 15]);
  for (const x of [26, 35]) {
    b.wire([x, 1], [x, 5]);
    b.wire([x, 11], [x, 15]);
  }
  return b.doc;
}
export const examples = [
  {
    name: "RC low-pass filter",
    description: "A first-order passive filter",
    build: rcExample,
  },
  {
    name: "LED current limiter",
    description: "A source, resistor, and LED",
    build: diodeExample,
  },
  {
    name: "Common-emitter amplifier",
    description: "A transistor with bias components",
    build: transistorExample,
  },
  {
    name: "Inverting amplifier",
    description: "An op-amp with negative feedback",
    build: opampExample,
  },
  {
    name: "Full-wave rectifier",
    description: "A transformer, diode bridge, and smoothing capacitor",
    build: rectifierExample,
  },
];
