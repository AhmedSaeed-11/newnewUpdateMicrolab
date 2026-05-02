// React hooks power the AR component lifecycle and user controls.
import React, { useEffect, useMemo, useRef, useState } from "react";
// Three.js renders the 3D scene, geometry, materials, and animation.
import * as THREE from "three";
// MindARThree connects image tracking with a Three.js scene.
import { MindARThree } from "mind-ar/dist/mindar-image-three.prod.js";
import { buildAppLauncherUrl, defaultArduinoApkPath, defaultArduinoDeepLink, resolveAbsoluteUrl } from "../../lib/arApp";
// GLTFLoader loads the ESP32 .glb model from the public folder.
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader";

const LEVELS = [
  {
    id: 1,
    title: "Level 1 · External ESP32 Model",
    description: "Shows only the full ESP32 board so the learner can identify the physical shape clearly.",
  },
  {
    id: 2,
    title: "Level 2 · Internal Blocks",
    description: "Shows only the internal educational blocks, without the outer board covering them.",
  },
  {
    id: 3,
    title: "Level 3 · Data Flow",
    description: "Shows one clear data path at a time, with a moving pulse from the source block to the destination block.",
  },
  {
    id: 4,
    title: "Level 4 · Registers & Bits",
    description: "Shows the register rows and bit values separately, starting from 0 until you apply an example action.",
  },
];

const INTERNAL_BLOCKS = [
  {
    id: "cpu",
    label: "CPU Core",
    position: [0, 0.12, 0.11],
    size: [0.26, 0.12, 0.08],
    color: 0xf6c945,
  },
  {
    id: "flash",
    label: "Flash",
    position: [0.34, 0.2, 0.08],
    size: [0.2, 0.1, 0.06],
    color: 0x4da3ff,
  },
  {
    id: "ram",
    label: "RAM",
    position: [0.32, 0.02, 0.08],
    size: [0.18, 0.1, 0.06],
    color: 0x5ecf8d,
  },
  {
    id: "gpio_in",
    label: "GPIO Input",
    position: [-0.36, 0.18, 0.08],
    size: [0.22, 0.09, 0.06],
    color: 0xff7b7b,
  },
  {
    id: "gpio_out",
    label: "GPIO Output",
    position: [-0.34, -0.04, 0.08],
    size: [0.22, 0.09, 0.06],
    color: 0xff9f43,
  },
  {
    id: "radio",
    label: "Wi-Fi / BLE",
    position: [0.02, -0.14, 0.08],
    size: [0.26, 0.1, 0.06],
    color: 0xbf8cff,
  },
];

const FLOW_STORIES = [
  {
    id: "boot",
    title: "Boot & Fetch",
    description: "Program instructions move from Flash into the CPU for fetch and execute.",
    from: "flash",
    to: "cpu",
    color: 0x4da3ff,
    row: 7,
    register: "STATUS",
    bits: [0, 0, 0, 0, 0, 0, 0, 1],
    code: "bootReady = 1; // STATUS bit0 becomes 1 after reset completes",
    explanation: "The STATUS register sets bit0 to 1 to indicate the boot sequence finished and the CPU can start executing code.",
  },
  {
    id: "input",
    title: "Input Path",
    description: "A sensor or external signal enters through GPIO Input, then reaches the CPU.",
    from: "gpio_in",
    to: "cpu",
    color: 0xff7b7b,
    row: 1,
    register: "GPIO_IN",
    bits: [0, 0, 0, 1, 0, 0, 0, 0],
    code: "gpioRead = (GPIO_IN >> 4) & 0x01; // read GPIO4 sensor state",
    explanation: "Here GPIO4 is HIGH, so the GPIO_IN register shows a 1 on the bit that represents that pin while the other bits stay 0.",
  },
  {
    id: "store",
    title: "Store to RAM",
    description: "The CPU writes temporary values into RAM for fast processing.",
    from: "cpu",
    to: "ram",
    color: 0x5ecf8d,
    row: 6,
    register: "TIMER0",
    bits: [0, 0, 1, 1, 0, 1, 0, 1],
    code: "timer0Value = 0b00110101; // CPU stores a working value used in the next step",
    explanation: "The CPU prepared a temporary 8-bit value and stored it for later use. The register row is filled with the exact bits of that value.",
  },
  {
    id: "output",
    title: "Output Path",
    description: "The CPU writes to the GPIO output registers, then the output pin changes state.",
    from: "cpu",
    to: "gpio_out",
    color: 0xff9f43,
    row: 0,
    register: "GPIO_OUT",
    bits: [0, 0, 0, 0, 0, 0, 1, 0],
    code: "GPIO_OUT = (1 << 1); // set GPIO1 HIGH so the connected LED turns on",
    explanation: "The CPU writes to the GPIO_OUT register. Bit1 becomes 1, so the output pin goes HIGH and the LED turns on.",
  },
];

const REGISTER_NAMES = [
  "GPIO_OUT",
  "GPIO_IN",
  "GPIO_EN",
  "UART_CFG",
  "SPI_CTRL",
  "I2C_CMD",
  "TIMER0",
  "STATUS",
];

function normalizeCourseKey(courseIdOrTitle = "") {
  return String(courseIdOrTitle || "").trim();
}

function buildArPaths(courseKey) {
  return {
    targets: `/ar/courses/${courseKey}/targets.mind`,
    model: `/ar/courses/${courseKey}/model.glb`,
  };
}

function buildApkPath(courseKey) {
  return `/ar/courses/${courseKey}/app.apk`;
}

function isArduinoCourse(courseKey = '', courseTitle = '') {
  const combined = `${courseKey} ${courseTitle}`.toLowerCase();
  return combined.includes('arduino');
}

async function assetExists(url) {
  if (!url) return false;
  try {
    const response = await fetch(url, { method: 'HEAD', cache: 'no-store' });
    if (response.ok) return true;
  } catch {
    // Some dev servers do not answer HEAD correctly; fall back to GET.
  }

  try {
    const response = await fetch(url, { method: 'GET', cache: 'no-store' });
    if (!response.ok) return false;
    const buffer = await response.arrayBuffer();
    return buffer.byteLength > 0;
  } catch {
    return false;
  }
}

async function fileExists(url, minBytes = 1000) {
  try {
    const response = await fetch(url, { method: "GET" });
    if (!response.ok) return false;
    const buffer = await response.arrayBuffer();
    return buffer.byteLength >= minBytes;
  } catch {
    return false;
  }
}

function createTextSprite(text, options = {}) {
  const {
    fontSize = 44,
    padding = 20,
    textColor = "#ffffff",
    background = "rgba(16, 20, 24, 0.85)",
    borderColor = "rgba(255,255,255,0.16)",
    width = 420,
    height = 120,
    scale = [0.34, 0.1, 1],
  } = options;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.Sprite();

  const radius = 18;
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = background;
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 4;

  ctx.beginPath();
  ctx.moveTo(radius, 0);
  ctx.lineTo(width - radius, 0);
  ctx.quadraticCurveTo(width, 0, width, radius);
  ctx.lineTo(width, height - radius);
  ctx.quadraticCurveTo(width, height, width - radius, height);
  ctx.lineTo(radius, height);
  ctx.quadraticCurveTo(0, height, 0, height - radius);
  ctx.lineTo(0, radius);
  ctx.quadraticCurveTo(0, 0, radius, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.font = `700 ${fontSize}px Arial`;
  ctx.fillStyle = textColor;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, width / 2, height / 2 + padding * 0.05);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(...scale);
  return sprite;
}


function createInfoCanvas(title, body, accent = "#56ccf2", options = {}) {
  const width = options.width || 760;
  const height = options.height || 300;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "rgba(8, 12, 18, 0.90)";
  ctx.strokeStyle = "rgba(255,255,255,0.18)";
  ctx.lineWidth = 6;

  const radius = 26;
  ctx.beginPath();
  ctx.moveTo(radius, 0);
  ctx.lineTo(width - radius, 0);
  ctx.quadraticCurveTo(width, 0, width, radius);
  ctx.lineTo(width, height - radius);
  ctx.quadraticCurveTo(width, height, width - radius, height);
  ctx.lineTo(radius, height);
  ctx.quadraticCurveTo(0, height, 0, height - radius);
  ctx.lineTo(0, radius);
  ctx.quadraticCurveTo(0, 0, radius, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.fillRect(22, 22, width - 44, 18);

  ctx.fillStyle = "#ffffff";
  ctx.font = "700 36px Arial";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(title, 28, 56);

  ctx.font = "500 28px Arial";
  const maxWidth = width - 56;
  const words = String(body || "").split(/\s+/);
  let line = "";
  let y = 120;
  const lineHeight = 36;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, 28, y);
      line = word;
      y += lineHeight;
      if (y > height - 40) break;
    } else {
      line = test;
    }
  }
  if (line && y <= height - 40) {
    ctx.fillText(line, 28, y);
  }

  return canvas;
}

function createBillboardCard(title, body, accent, scale = [0.46, 0.18, 1]) {
  const canvas = createInfoCanvas(title, body, accent);
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(...scale);
  sprite.userData.cardTitle = title;
  return sprite;
}

function updateBillboardCard(sprite, title, body, accent) {
  if (!sprite?.material?.map?.image) return;
  const canvas = sprite.material.map.image;
  const nextCanvas = createInfoCanvas(title, body, accent, { width: canvas.width, height: canvas.height });
  const ctx = canvas.getContext?.("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(nextCanvas, 0, 0);
  sprite.material.map.needsUpdate = true;
}

function createArHudGroup() {
  const group = new THREE.Group();
  const title = createBillboardCard("ESP32 AR Lesson", "Scan the target and tap the board to begin.", "#56ccf2", [0.56, 0.18, 1]);
  title.position.set(0, 0.58, 0);
  group.add(title);

  const summary = createBillboardCard("Short Text", "Scene summary appears here.", "#4da3ff", [0.5, 0.2, 1]);
  summary.position.set(-0.8, 0.32, 0.1);
  group.add(summary);

  const visual = createBillboardCard("Visual Form", "Visual explanation appears here.", "#56ccf2", [0.5, 0.2, 1]);
  visual.position.set(0.8, 0.32, 0.1);
  group.add(visual);

  const animation = createBillboardCard("Animation", "Animation guidance appears here.", "#5ecf8d", [0.5, 0.2, 1]);
  animation.position.set(-0.8, -0.18, 0.1);
  group.add(animation);

  const practical = createBillboardCard("Practical Example", "Practical example appears here.", "#f6c945", [0.5, 0.2, 1]);
  practical.position.set(0.8, -0.18, 0.1);
  group.add(practical);

  const sceneBadge = createTextSprite("Scene 1", { fontSize: 30, width: 300, height: 84, scale: [0.24, 0.07, 1] });
  sceneBadge.position.set(0, 0.42, 0.18);
  group.add(sceneBadge);

  const boardLabels = new Map();
  const labelDefs = [
    ["usb", "USB Port", [-0.52, 0.18, 0.36]],
    ["chip", "ESP32 Chip", [-0.06, 0.26, 0.22]],
    ["antenna", "Antenna", [0.28, 0.26, -0.18]],
    ["gpio", "GPIO Pins", [-0.52, 0.02, -0.34]],
    ["power33", "3.3V", [0.42, 0.18, 0.34]],
    ["gnd", "GND", [0.46, 0.04, 0.34]],
    ["reset", "EN / Reset", [0.14, 0.22, 0.34]],
    ["boot", "Boot", [-0.16, 0.22, 0.34]],
  ];
  labelDefs.forEach(([key, label, pos]) => {
    const sprite = createTextSprite(label, { fontSize: 22, width: 220, height: 68, scale: [0.18, 0.055, 1], background: "rgba(10,16,24,0.86)", borderColor: "rgba(86,204,242,0.4)" });
    sprite.position.set(...pos);
    sprite.visible = false;
    group.add(sprite);
    boardLabels.set(key, sprite);
  });

  return { group, title, summary, visual, animation, practical, sceneBadge, boardLabels };
}

function setGroupVisibility(group, visible) {
  if (!group) return;
  group.visible = visible;
}

function setMaterialOpacity(object3d, opacity) {
  if (!object3d) return;
  object3d.traverse((child) => {
    if (!child.isMesh) return;
    const materials = Array.isArray(child.material) ? child.material : [child.material];
    materials.forEach((material) => {
      if (!material) return;
      material.transparent = opacity < 1;
      material.opacity = opacity;
      material.needsUpdate = true;
    });
  });
}

function disposeObject3D(object3d) {
  if (!object3d) return;
  object3d.traverse((child) => {
    if (child.geometry) child.geometry.dispose?.();
    if (child.material) {
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      materials.forEach((material) => {
        material.map?.dispose?.();
        material.dispose?.();
      });
    }
  });
}

function createFallbackBoard() {
  const boardGroup = new THREE.Group();

  const pcb = new THREE.Mesh(
    new THREE.BoxGeometry(1.02, 0.12, 0.56),
    new THREE.MeshStandardMaterial({
      color: 0x2b3138,
      metalness: 0.18,
      roughness: 0.72,
    })
  );
  boardGroup.add(pcb);

  const moduleShield = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.08, 0.34),
    new THREE.MeshStandardMaterial({ color: 0xc5ccd6, metalness: 0.75, roughness: 0.28 })
  );
  moduleShield.position.set(0.12, 0.08, 0.02);
  boardGroup.add(moduleShield);

  const chip = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.07, 0.24),
    new THREE.MeshStandardMaterial({ color: 0x111317, metalness: 0.35, roughness: 0.6 })
  );
  chip.position.set(-0.08, 0.09, 0.03);
  boardGroup.add(chip);

  const pinGeometry = new THREE.BoxGeometry(0.03, 0.03, 0.16);
  const pinMaterial = new THREE.MeshStandardMaterial({ color: 0xd8d8d8, metalness: 0.92, roughness: 0.16 });
  for (let index = 0; index < 14; index += 1) {
    const topPin = new THREE.Mesh(pinGeometry, pinMaterial);
    const bottomPin = new THREE.Mesh(pinGeometry, pinMaterial);
    const x = -0.42 + index * 0.065;
    topPin.position.set(x, 0.02, 0.33);
    bottomPin.position.set(x, 0.02, -0.33);
    boardGroup.add(topPin);
    boardGroup.add(bottomPin);
  }

  return boardGroup;
}

function createInternalBlocksGroup() {
  const group = new THREE.Group();
  const blockRefs = new Map();

  const shell = new THREE.Mesh(
    new THREE.BoxGeometry(1.08, 0.2, 0.62),
    new THREE.MeshPhysicalMaterial({
      color: 0x56ccf2,
      transparent: true,
      opacity: 0.14,
      roughness: 0.18,
      metalness: 0.05,
      transmission: 0.45,
      thickness: 0.2,
      clearcoat: 0.65,
    })
  );
  shell.position.set(0, 0.06, 0);
  group.add(shell);

  INTERNAL_BLOCKS.forEach((block) => {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(...block.size),
      new THREE.MeshStandardMaterial({
        color: block.color,
        emissive: block.color,
        emissiveIntensity: 0.18,
        metalness: 0.22,
        roughness: 0.48,
        transparent: true,
        opacity: 0.96,
      })
    );
    mesh.position.set(...block.position);
    mesh.userData.baseColor = block.color;
    mesh.userData.baseEmissive = 0.18;
    group.add(mesh);
    blockRefs.set(block.id, mesh);

    const label = createTextSprite(block.label, {
      fontSize: 34,
      width: 360,
      height: 90,
      scale: [0.28, 0.08, 1],
    });
    label.position.set(block.position[0], block.position[1] + 0.12, block.position[2]);
    group.add(label);
  });

  return { group, blockRefs };
}

function createCurvePath(start, end, color) {
  const curve = new THREE.CatmullRomCurve3([
    start.clone(),
    new THREE.Vector3((start.x + end.x) / 2, Math.max(start.y, end.y) + 0.12, (start.z + end.z) / 2),
    end.clone(),
  ]);

  const points = curve.getPoints(48);
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  const material = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.8 });
  const line = new THREE.Line(geometry, material);

  const pulse = new THREE.Mesh(
    new THREE.SphereGeometry(0.026, 18, 18),
    new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9 })
  );
  pulse.position.copy(start);

  return { curve, line, pulse };
}

function createFlowGroup(blockRefs) {
  const group = new THREE.Group();
  const flowRefs = FLOW_STORIES.map((story) => {
    const fromBlock = blockRefs.get(story.from);
    const toBlock = blockRefs.get(story.to);
    if (!fromBlock || !toBlock) return null;

    const path = createCurvePath(fromBlock.position, toBlock.position, story.color);
    path.line.visible = false;
    path.pulse.visible = false;
    group.add(path.line);
    group.add(path.pulse);

    return {
      ...story,
      ...path,
      progress: 0,
    };
  }).filter(Boolean);

  return { group, flowRefs };
}

function createRegisterGroup() {
  const group = new THREE.Group();
  const cells = [];

  for (let row = 0; row < 8; row += 1) {
    const rowLabel = createTextSprite(REGISTER_NAMES[row], {
      fontSize: 24,
      width: 260,
      height: 72,
      scale: [0.22, 0.06, 1],
    });
    rowLabel.position.set(-0.63, 0.29 - row * 0.085, 0.1);
    group.add(rowLabel);

    for (let col = 0; col < 8; col += 1) {
      const bitGroup = new THREE.Group();
      const cube = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.06, 0.06),
        new THREE.MeshStandardMaterial({
          color: 0x243447,
          emissive: 0x111111,
          metalness: 0.22,
          roughness: 0.52,
        })
      );
      bitGroup.add(cube);

      const bitLabel = createTextSprite("0", {
        fontSize: 36,
        width: 128,
        height: 128,
        background: "rgba(0,0,0,0.0)",
        borderColor: "rgba(0,0,0,0.0)",
        scale: [0.06, 0.06, 1],
      });
      bitLabel.position.set(0, 0, 0.045);
      bitGroup.add(bitLabel);

      bitGroup.position.set(-0.16 + col * 0.08, 0.29 - row * 0.085, 0.08);
      group.add(bitGroup);
      cells.push({ cube, bitLabel, row, col, value: 0 });
    }
  }

  return { group, cells };
}

function resetBlockHighlights(blockRefs) {
  blockRefs.forEach((mesh) => {
    mesh.material.color.setHex(mesh.userData.baseColor);
    mesh.material.emissive.setHex(mesh.userData.baseColor);
    mesh.material.emissiveIntensity = mesh.userData.baseEmissive;
  });
}

function highlightBlocks(blockRefs, ids, boost = 0.85) {
  ids.forEach((id) => {
    const mesh = blockRefs.get(id);
    if (!mesh) return;
    mesh.material.emissive.setHex(0xffffff);
    mesh.material.emissiveIntensity = boost;
  });
}

function updateRegisterVisual(cell, value) {
  const onColor = 0x5ecf8d;
  const offColor = 0x243447;
  cell.value = value;
  cell.cube.material.color.setHex(value ? onColor : offColor);
  cell.cube.material.emissive.setHex(value ? onColor : 0x111111);
  cell.cube.material.emissiveIntensity = value ? 0.7 : 0.15;

  const canvas = cell.bitLabel.material.map?.image;
  const ctx = canvas?.getContext?.("2d");
  if (ctx && canvas) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font = "700 36px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = value ? "#c9ffd7" : "#d7e0ea";
    ctx.fillText(String(value), canvas.width / 2, canvas.height / 2);
    cell.bitLabel.material.map.needsUpdate = true;
  }
}

function resetRegisterGrid(cells) {
  cells.forEach((cell) => {
    updateRegisterVisual(cell, 0);
  });
}

function applyRegisterScenario(cells, story) {
  if (!Array.isArray(cells) || !story) return;
  resetRegisterGrid(cells);
  cells.forEach((cell) => {
    if (cell.row !== story.row) return;
    const nextValue = Array.isArray(story.bits) ? story.bits[cell.col] ?? 0 : 0;
    updateRegisterVisual(cell, nextValue);
  });
}

function buildSceneBundle() {
  const root = new THREE.Group();

  const baseBoard = createFallbackBoard();
  baseBoard.position.set(0, 0.05, 0);
  root.add(baseBoard);

  const { group: internalBlocks, blockRefs } = createInternalBlocksGroup();
  root.add(internalBlocks);

  const { group: flowGroup, flowRefs } = createFlowGroup(blockRefs);
  root.add(flowGroup);

  const { group: registerGroup, cells } = createRegisterGroup();
  registerGroup.position.set(0.1, 0.02, 0.02);
  root.add(registerGroup);

  return {
    root,
    baseBoard,
    internalBlocks,
    blockRefs,
    flowGroup,
    flowRefs,
    registerGroup,
    registerCells: cells,
  };
}

const BOARD_PARTS = {
  usb: {
    name: 'USB Port',
    function: 'Provides power and transfers the compiled program from the computer to the ESP32 board.',
    example: 'Used when you upload the Blink sketch from the Arduino IDE.',
  },
  chip: {
    name: 'ESP32 Chip',
    function: 'The main microcontroller that reads instructions, processes data, and controls outputs.',
    example: 'Reads a sensor value and decides whether to turn an LED on or off.',
  },
  antenna: {
    name: 'Antenna Area',
    function: 'Handles wireless communication for Wi-Fi and Bluetooth.',
    example: 'Sends temperature readings to a mobile app or cloud dashboard.',
  },
  gpio: {
    name: 'GPIO Pins',
    function: 'General-purpose pins that can work as inputs or outputs.',
    example: 'Connect a button as input or an LED as output.',
  },
  power33: {
    name: '3.3V Pin',
    function: 'Supplies regulated 3.3V power for compatible sensors and modules.',
    example: 'Powers a temperature sensor that requires 3.3V.',
  },
  gnd: {
    name: 'GND',
    function: 'Ground reference used to complete the electrical circuit.',
    example: 'The LED and sensor modules must share GND with the ESP32.',
  },
  reset: {
    name: 'EN / Reset',
    function: 'Restarts the ESP32 so the boot process begins again.',
    example: 'Press it when the board stops responding or after a failed upload.',
  },
  boot: {
    name: 'Boot Button',
    function: 'Helps the board enter programming mode when required by the upload process.',
    example: 'Sometimes pressed while uploading on certain ESP32 boards.',
  },
};

const PIN_CATEGORIES = {
  gpio: {
    name: 'GPIO',
    meaning: 'General Purpose Input/Output pins used for many digital tasks.',
    notes: 'A GPIO pin can read a button, send a HIGH/LOW signal, or interact with simple modules.',
    highlight: ['GPIO 2', 'GPIO 4', 'GPIO 5', 'GPIO 18', 'GPIO 19'],
  },
  adc: {
    name: 'ADC',
    meaning: 'Analog-to-Digital Converter pins that read changing voltages.',
    notes: 'Useful for sensors such as potentiometers, light sensors, and some analog temperature modules.',
    highlight: ['GPIO 32', 'GPIO 33', 'GPIO 34', 'GPIO 35'],
  },
  pwm: {
    name: 'PWM',
    meaning: 'Pulse Width Modulation lets the ESP32 simulate analog output using fast digital pulses.',
    notes: 'Commonly used to dim LEDs, control motor speed, or drive buzzers.',
    highlight: ['GPIO 2', 'GPIO 4', 'GPIO 16', 'GPIO 17'],
  },
  power: {
    name: 'Power Pins',
    meaning: 'Pins that provide voltage or ground reference.',
    notes: 'Includes 3.3V, 5V/VIN on some boards, and GND.',
    highlight: ['3.3V', 'VIN', 'GND'],
  },
  communication: {
    name: 'Communication Pins',
    meaning: 'Pins used for UART, I2C, and SPI communication protocols.',
    notes: 'UART is for serial communication, I2C is for talking to multiple devices on two wires, and SPI is for faster peripheral communication.',
    highlight: ['TX/RX', 'SDA/SCL', 'MOSI/MISO/SCK'],
  },
};

const PROJECT_CARDS = [
  {
    name: 'Blink LED',
    idea: 'The ESP32 turns an LED on and off repeatedly.',
    components: 'ESP32, LED, resistor, jumper wires.',
    connection: 'LED anode -> GPIO 2 through resistor, LED cathode -> GND.',
    code: 'digitalWrite(2, HIGH); delay(1000); digitalWrite(2, LOW); delay(1000);',
    result: 'The LED blinks once every second.',
  },
  {
    name: 'Button + LED',
    idea: 'A button controls an LED in real time.',
    components: 'ESP32, push button, LED, resistor, jumper wires.',
    connection: 'Button to a GPIO input, LED to GPIO 2, common GND.',
    code: 'if (digitalRead(buttonPin) == HIGH) digitalWrite(2, HIGH);',
    result: 'The LED turns on only when the button is pressed.',
  },
  {
    name: 'Temperature Sensor',
    idea: 'Read temperature data and send it to the serial monitor or cloud.',
    components: 'ESP32, temperature sensor, jumper wires.',
    connection: 'Sensor output -> ADC or digital pin, power -> 3.3V, GND -> GND.',
    code: 'int value = analogRead(sensorPin);',
    result: 'The board measures the environment and reports the readings.',
  },
  {
    name: 'Smart Home Demo',
    idea: 'Control a light or appliance through wireless communication.',
    components: 'ESP32, relay or LED, phone app or web dashboard.',
    connection: 'Output pin -> relay/LED, Wi-Fi links the board to the control app.',
    code: 'if (command == "ON") digitalWrite(2, HIGH);',
    result: 'A user can control a device remotely.',
  },
];

function getFlowIndexById(flowId) {
  const index = FLOW_STORIES.findIndex((story) => story.id === flowId);
  return index >= 0 ? index : 0;
}

function getStoryForScene(sceneId, options = {}) {
  const { selectedPart = 'usb', selectedPinType = 'gpio', displayMode = 'code', runDone = false, uploadDone = false, compileDone = false } = options;

  switch (sceneId) {
    case 3:
      return 'input';
    case 4:
      if (selectedPinType === 'adc') return 'input';
      if (selectedPinType === 'pwm') return 'output';
      if (selectedPinType === 'communication') return 'boot';
      if (selectedPinType === 'power') return 'store';
      return 'output';
    case 5:
      return 'output';
    case 6:
      return compileDone ? 'store' : 'boot';
    case 7:
      return uploadDone ? 'boot' : 'store';
    case 8:
      return 'boot';
    case 9:
      return 'store';
    case 10:
      return 'boot';
    case 11:
      return runDone ? 'output' : 'boot';
    case 12:
      return displayMode === 'signal' || displayMode === 'code' ? 'output' : 'boot';
    case 13:
      return selectedPart === 'antenna' ? 'boot' : 'input';
    case 14:
      return 'output';
    default:
      return 'boot';
  }
}

const QUIZ_ITEMS = [
  {
    q: 'Where is the uploaded program stored after flashing?',
    a: 'In Flash memory.',
  },
  {
    q: 'What is the main difference between Flash and RAM?',
    a: 'Flash keeps data without power, while RAM is temporary and clears when power is removed.',
  },
  {
    q: 'What does the bootloader do?',
    a: 'It receives the uploaded program and writes it into memory.',
  },
  {
    q: 'What does the CPU understand directly?',
    a: 'Machine code / binary instructions.',
  },
  {
    q: 'What do HIGH and LOW mean?',
    a: 'HIGH means a high electrical level and LOW means a low electrical level.',
  },
  {
    q: 'What is the role of GPIO?',
    a: 'GPIO pins are used as configurable input or output connections.',
  },
];

const SCENE_DETAILS = [
  {
    id: 1,
    title: 'Scene 1 · What is ESP32?',
    objective: 'Introduce the learner to the ESP32 and why it is widely used.',
    summary: 'ESP32 is a microcontroller with built-in Wi-Fi and Bluetooth. It is used in IoT, automation, robotics, and smart systems.',
    visual: '3D board model with a clean hero label and key identity points.',
    animation: 'Tap the board to begin the AR learning journey.',
    practical: 'Example: a smart lamp controlled by phone using ESP32 wireless features.',
  },
  {
    id: 2,
    title: 'Scene 2 · External Board Components',
    objective: 'Identify the visible parts of the ESP32 board.',
    summary: 'The learner explores USB Port, ESP32 Chip, Antenna Area, GPIO Pins, 3.3V, GND, EN/Reset, and Boot Button.',
    visual: 'Interactive labels appear around the board.',
    animation: 'Tap a board part to reveal its name, function, and example usage.',
    practical: 'Example: use the USB Port to power the board and upload code.',
  },
  {
    id: 3,
    title: 'Scene 3 · Input → Process → Output',
    objective: 'Understand the core working model of the ESP32.',
    summary: 'Inputs such as buttons and sensors are read by the processor, which then sends signals to outputs such as LEDs or motors.',
    visual: 'Input device on one side, processor in the middle, output device on the other side.',
    animation: 'Start the flow to watch data move from sensor to ESP32 to output.',
    practical: 'Example: press a button and an LED turns on.',
  },
  {
    id: 4,
    title: 'Scene 4 · Pin Types',
    objective: 'Learn the main pin categories and what they do.',
    summary: 'The learner can switch between GPIO, ADC, PWM, Power Pins, and Communication Pins.',
    visual: 'The relevant pins glow when a category is selected.',
    animation: 'Tap a pin category to light matching pins.',
    practical: 'Example: use ADC pins for sensors and PWM pins for LED dimming.',
  },
  {
    id: 5,
    title: 'Scene 5 · Basic Programming',
    objective: 'Show that ESP32 is programmed using code.',
    summary: 'The Blink program introduces setup(), loop(), pinMode(), digitalWrite(), and delay().',
    visual: 'Code panel with a clear Blink example.',
    animation: 'Upload and Run buttons step through the workflow.',
    practical: 'Example: LED on GPIO 2 blinks every second.',
  },
  {
    id: 6,
    title: 'Scene 6 · From Source Code to Binary',
    objective: 'Explain why the CPU cannot read text code directly.',
    summary: 'Source code goes into a compiler and turns into machine code represented in binary.',
    visual: 'Code enters a Compiler box and leaves as binary blocks.',
    animation: 'Press Compile to transform text instructions into 0 and 1.',
    practical: 'Example: 1 is shown as a lit square and 0 as an unlit square.',
  },
  {
    id: 7,
    title: 'Scene 7 · Uploading to ESP32',
    objective: 'Show how the program reaches the board.',
    summary: 'The compiled binary moves from the laptop through the USB cable to the ESP32 using serial communication.',
    visual: 'Laptop, transparent USB cable, binary packets, and arrow toward the board.',
    animation: 'Press Upload to send the binary through the cable.',
    practical: 'Example: the Arduino IDE transfers the sketch over USB/UART.',
  },
  {
    id: 8,
    title: 'Scene 8 · Bootloader Role',
    objective: 'Explain the small internal program that handles uploads.',
    summary: 'The bootloader receives the program, organizes it, and writes it to memory.',
    visual: 'Zoom inside the chip to a gate labeled Bootloader.',
    animation: 'Tap Bootloader to show what it does during upload.',
    practical: 'Example: the bootloader prepares the new firmware before execution.',
  },
  {
    id: 9,
    title: 'Scene 9 · Flash vs RAM',
    objective: 'Differentiate between permanent and temporary memory.',
    summary: 'Flash stores the program even after power is removed. RAM stores temporary working data only while the board is on.',
    visual: 'Two memory areas: stable Flash cells and temporary RAM cells.',
    animation: 'Power OFF clears RAM but Flash remains.',
    practical: 'Example: your program stays saved, but temporary variable values disappear.',
  },
  {
    id: 10,
    title: 'Scene 10 · CPU Execution',
    objective: 'Show how the CPU fetches and executes instructions.',
    summary: 'The CPU reads instructions from memory, executes them, and sends signals to outputs such as GPIO pins.',
    visual: 'Flash → CPU → GPIO 2 → LED ON flow.',
    animation: 'Instruction arrows move from memory to CPU to output.',
    practical: 'Example: the CPU reads the instruction to set GPIO 2 HIGH.',
  },
  {
    id: 11,
    title: 'Scene 11 · Full Practical Example',
    objective: 'Connect a line of code with the physical result.',
    summary: 'The line digitalWrite(2, HIGH); is tracked from code to binary to upload to execution to LED output.',
    visual: 'A six-step pipeline that ends with LED ON.',
    animation: 'Run the sequence and watch the full chain.',
    practical: 'Example: code → execution → result becomes visible immediately.',
  },
  {
    id: 12,
    title: 'Scene 12 · Electricity and Digital Logic',
    objective: 'Connect binary values to real electrical meaning.',
    summary: '1 means HIGH and 0 means LOW. The learner can switch between binary view, voltage view, and ON/OFF view.',
    visual: 'Simple waveforms and labeled HIGH/LOW states.',
    animation: 'Switch the display layer to compare binary, voltage, and LED behavior.',
    practical: 'Example: HIGH can light an LED while LOW turns it off.',
  },
  {
    id: 13,
    title: 'Scene 13 · Wi-Fi and Bluetooth',
    objective: 'Explain the ESP32 wireless advantage.',
    summary: 'ESP32 can send sensor data over Wi-Fi, connect to cloud platforms, or be controlled from a phone through Bluetooth.',
    visual: 'ESP32, router, phone, and cloud connected in one scene.',
    animation: 'Switch between Wi-Fi mode and Bluetooth mode.',
    practical: 'Example: a phone toggles an LED remotely.',
  },
  {
    id: 14,
    title: 'Scene 14 · Mini Projects',
    objective: 'Apply the concepts through real projects.',
    summary: 'The experience includes Blink LED, Button + LED, Temperature Sensor, and Smart Home Demo.',
    visual: 'Project cards with components, wiring, code, and results.',
    animation: 'Choose a project card to inspect its details.',
    practical: 'Example: build a temperature monitoring node using ESP32.',
  },
  {
    id: 15,
    title: 'Scene 15 · Final Quiz',
    objective: 'Check learner understanding with key questions.',
    summary: 'Questions review memory, bootloader, binary, signals, and GPIO usage.',
    visual: 'Quiz panel with questions and model answers.',
    animation: 'Tap a question to reveal the answer.',
    practical: 'Example: explain why Flash keeps the program after power loss.',
  },
];

export default function MindARCourse({ courseId, courseTitle, apkUrl = "", apkLabel = "", appDeepLink = "", onArCompleted }) {
  const courseKey = useMemo(() => normalizeCourseKey(courseId || ''), [courseId]);
  const paths = useMemo(() => buildArPaths(courseKey), [courseKey]);
  const pageTitle = courseTitle?.trim() || 'Course AR Interactive Learning Experience';
  const isArduinoApkCourse = useMemo(() => isArduinoCourse(courseKey, courseTitle), [courseKey, courseTitle]);
  const resolvedApkUrl = useMemo(() => resolveAbsoluteUrl(String(apkUrl || '').trim() || defaultArduinoApkPath({ id: courseKey }) || buildApkPath(courseKey)), [apkUrl, courseKey]);
  const resolvedAppDeepLink = useMemo(() => resolveAbsoluteUrl(defaultArduinoDeepLink({ arDeepLink: appDeepLink })), [appDeepLink]);
  const launchPageUrl = useMemo(() => buildAppLauncherUrl({ appUrl: resolvedAppDeepLink, apkUrl: resolvedApkUrl, label: apkLabel || 'Arduino AR APK' }), [resolvedAppDeepLink, resolvedApkUrl, apkLabel]);
  const apkQrUrl = useMemo(() => {
    if (!launchPageUrl) return '';
    return `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(launchPageUrl)}`;
  }, [launchPageUrl]);

  const containerRef = useRef(null);
  const mindarRef = useRef(null);
  const cleanupRef = useRef(() => {});
  const targetFoundRef = useRef(false);
  const frozenRef = useRef(false);

  const [started, setStarted] = useState(false);
  const [status, setStatus] = useState('Ready');
  const [fatalError, setFatalError] = useState('');
  const [targetFound, setTargetFound] = useState(false);
  const [currentLevel, setCurrentLevel] = useState(1);
  const [activeStoryIndex, setActiveStoryIndex] = useState(0);
  const [isStoryPlaying, setIsStoryPlaying] = useState(false);
  const [activeRegisterStoryId, setActiveRegisterStoryId] = useState(FLOW_STORIES[0].id);

  const [sceneId, setSceneId] = useState(1);
  const [selectedPart, setSelectedPart] = useState('usb');
  const [selectedPinType, setSelectedPinType] = useState('gpio');
  const [displayMode, setDisplayMode] = useState('code');
  const [powerOn, setPowerOn] = useState(true);
  const [wirelessMode, setWirelessMode] = useState('wifi');
  const [selectedProject, setSelectedProject] = useState(0);
  const [revealedQuiz, setRevealedQuiz] = useState(null);
  const [compileDone, setCompileDone] = useState(false);
  const [uploadDone, setUploadDone] = useState(false);
  const [runDone, setRunDone] = useState(false);
  const [apkAvailable, setApkAvailable] = useState(false);
  const [apkChecked, setApkChecked] = useState(false);
  const [apkCopyState, setApkCopyState] = useState('idle');
  const [compileStep, setCompileStep] = useState(0);
  const [uploadStep, setUploadStep] = useState(0);
  const [runStep, setRunStep] = useState(0);

  const currentLevelRef = useRef(1);
  const activeStoryIndexRef = useRef(0);
  const isStoryPlayingRef = useRef(false);

  const sceneRef = useRef({
    renderer: null,
    scene: null,
    camera: null,
    anchor: null,
    contentGroup: null,
    importedModel: null,
    baseBoard: null,
    internalBlocks: null,
    blockRefs: new Map(),
    flowGroup: null,
    flowRefs: [],
    registerGroup: null,
    registerCells: [],
    arHud: null,
  });

  const activeScene = SCENE_DETAILS.find((item) => item.id === sceneId) || SCENE_DETAILS[0];
  const activeLevel = LEVELS.find((item) => item.id === currentLevel) || LEVELS[0];
  const activeStory = FLOW_STORIES[activeStoryIndex] || FLOW_STORIES[0];
  const selectedPartInfo = BOARD_PARTS[selectedPart];
  const selectedPinInfo = PIN_CATEGORIES[selectedPinType];
  const project = PROJECT_CARDS[selectedProject];
  const currentViewLabel = displayMode === 'code' ? 'Code View' : displayMode === 'binary' ? 'Binary View' : displayMode === 'memory' ? 'Memory View' : 'Signal View';

  useEffect(() => {
    let cancelled = false;

    if (!isArduinoApkCourse) {
      setApkAvailable(false);
      setApkChecked(true);
      return () => {
        cancelled = true;
      };
    }

    setApkChecked(false);
    assetExists(resolvedApkUrl).then((exists) => {
      if (cancelled) return;
      setApkAvailable(exists);
      setApkChecked(true);
    });

    return () => {
      cancelled = true;
    };
  }, [isArduinoApkCourse, resolvedApkUrl]);

  const handleDownloadApk = () => {
    if (!apkAvailable || !resolvedApkUrl || typeof window === 'undefined') return;
    window.open(resolvedApkUrl, '_blank', 'noopener,noreferrer');
  };

  const handleCopyApkLink = async () => {
    if (!apkAvailable || !resolvedApkUrl) return;

    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(resolvedApkUrl);
      } else {
        const tempInput = document.createElement('input');
        tempInput.value = resolvedApkUrl;
        document.body.appendChild(tempInput);
        tempInput.select();
        document.execCommand('copy');
        document.body.removeChild(tempInput);
      }
      setApkCopyState('copied');
      window.setTimeout(() => setApkCopyState('idle'), 2000);
    } catch {
      setApkCopyState('failed');
      window.setTimeout(() => setApkCopyState('idle'), 2500);
    }
  };

  const getViewContent = () => {
    switch (displayMode) {
      case 'binary':
        return { label: 'Binary View', title: 'Binary / Data', body: sceneId === 6 ? 'The compiler converts source code into machine-readable 0 and 1 blocks.' : sceneId === 11 ? 'This step follows the code as binary before execution.' : activeScene.summary };
      case 'memory':
        return { label: 'Memory View', title: 'Memory / Storage', body: sceneId === 9 ? (powerOn ? 'Flash keeps the program. RAM is active and temporary while power is ON.' : 'Power is OFF: Flash still keeps the program while RAM is cleared.') : sceneId === 8 ? 'The bootloader writes the uploaded program into Flash memory.' : 'This view focuses on memory behavior, storage, and temporary data.' };
      case 'signal':
        return { label: 'Signal View', title: 'Signal / Voltage', body: sceneId === 12 ? 'HIGH is a high electrical level and LOW is a low electrical level.' : sceneId === 11 && runDone ? 'GPIO 2 is driven HIGH, so the LED turns ON.' : 'This view focuses on electrical state, HIGH / LOW, and output response.' };
      default:
        return { label: 'Code View', title: 'Code / Logic', body: sceneId === 5 ? 'The Blink sketch configures GPIO 2 as output, then alternates HIGH and LOW every second.' : sceneId === 11 ? 'A single instruction such as digitalWrite(2, HIGH); leads to a visible hardware result.' : activeScene.summary };
    }
  };

  useEffect(() => {
    currentLevelRef.current = currentLevel;
  }, [currentLevel]);

  useEffect(() => {
    activeStoryIndexRef.current = activeStoryIndex;
  }, [activeStoryIndex]);

  useEffect(() => {
    isStoryPlayingRef.current = isStoryPlaying;
  }, [isStoryPlaying]);

  useEffect(() => {
    if (!compileDone || sceneId !== 6) return undefined;
    setCompileStep(0);
    const timer = window.setInterval(() => {
      setCompileStep((value) => (value < 3 ? value + 1 : 3));
    }, 900);
    return () => window.clearInterval(timer);
  }, [compileDone, sceneId]);

  useEffect(() => {
    if (!uploadDone || sceneId !== 7) return undefined;
    setUploadStep(0);
    const timer = window.setInterval(() => {
      setUploadStep((value) => (value < 3 ? value + 1 : 3));
    }, 850);
    return () => window.clearInterval(timer);
  }, [uploadDone, sceneId]);

  useEffect(() => {
    if (!runDone || sceneId !== 11) return undefined;
    setRunStep(0);
    const timer = window.setInterval(() => {
      setRunStep((value) => (value < 5 ? value + 1 : 5));
    }, 900);
    return () => window.clearInterval(timer);
  }, [runDone, sceneId]);

  useEffect(() => {
    return () => {
      cleanupRef.current?.();
      if (mindarRef.current) {
        try {
          mindarRef.current.renderer?.setAnimationLoop(null);
          mindarRef.current.stop();
          mindarRef.current.renderer?.dispose?.();
        } catch {}
      }
      disposeObject3D(sceneRef.current.contentGroup);
    };
  }, []);

  const applyLevelVisibility = (level) => {
    const sceneState = sceneRef.current;
    if (!sceneState.contentGroup) return;

    const showBoard = level === 1;
    const showInternals = level === 2 || level === 3;
    const showFlow = level === 3;
    const showRegisters = level === 4;
    const activeStoryData = FLOW_STORIES.find((story) => story.id === activeRegisterStoryId) || FLOW_STORIES[0];

    if (sceneState.importedModel) {
      sceneState.importedModel.visible = showBoard;
      setMaterialOpacity(sceneState.importedModel, showBoard ? 1 : 0.05);
    }

    if (sceneState.baseBoard) {
      const shouldShowFallback = !sceneState.importedModel && showBoard;
      setGroupVisibility(sceneState.baseBoard, shouldShowFallback);
      setMaterialOpacity(sceneState.baseBoard, showBoard ? 1 : 0.2);
    }

    setGroupVisibility(sceneState.internalBlocks, showInternals);
    setGroupVisibility(sceneState.flowGroup, showFlow);
    setGroupVisibility(sceneState.registerGroup, showRegisters);

    sceneState.flowRefs.forEach((flow) => {
      const isActive = flow.id === activeStoryData.id;
      flow.line.visible = showFlow && isActive;
      flow.pulse.visible = showFlow && isActive;
      if (!showFlow) {
        flow.progress = 0;
        flow.pulse.position.copy(flow.curve.getPoint(0));
      }
    });

    if (showRegisters) {
      applyRegisterScenario(sceneState.registerCells, activeStoryData);
    } else {
      resetRegisterGrid(sceneState.registerCells);
    }
  };

  useEffect(() => {
    applyLevelVisibility(currentLevel);
    updateArHud();
  }, [currentLevel, activeStoryIndex, isStoryPlaying, activeRegisterStoryId, sceneId, selectedPart, displayMode, started, targetFound]);

  useEffect(() => {
    if (sceneId === 1 || sceneId === 2) setCurrentLevel(1);
    if (sceneId === 3 || sceneId === 8 || sceneId === 10 || sceneId === 11 || sceneId === 13) setCurrentLevel(3);
    if (sceneId === 4 || sceneId === 6 || sceneId === 7 || sceneId === 9 || sceneId === 12) setCurrentLevel(4);
    if (sceneId === 5 || sceneId === 14 || sceneId === 15) setCurrentLevel(2);
  }, [sceneId]);

  useEffect(() => {
    const nextStoryId = getStoryForScene(sceneId, {
      selectedPart,
      selectedPinType,
      displayMode,
      runDone,
      uploadDone,
      compileDone,
    });
    setActiveRegisterStoryId(nextStoryId);
    setActiveStoryIndex(getFlowIndexById(nextStoryId));
  }, [sceneId, selectedPart, selectedPinType, displayMode, runDone, uploadDone, compileDone]);

  const updateArHud = () => {
    const hud = sceneRef.current.arHud;
    if (!hud) return;
    hud.group.visible = false;
    hud.boardLabels?.forEach?.((sprite) => {
      sprite.visible = false;
    });
  };

  const createEducationalOverlay = () => {
    const sceneBundle = buildSceneBundle();
    const arHud = createArHudGroup();
    sceneRef.current.baseBoard = sceneBundle.baseBoard;
    sceneRef.current.internalBlocks = sceneBundle.internalBlocks;
    sceneRef.current.blockRefs = sceneBundle.blockRefs;
    sceneRef.current.flowGroup = sceneBundle.flowGroup;
    sceneRef.current.flowRefs = sceneBundle.flowRefs;
    sceneRef.current.registerGroup = sceneBundle.registerGroup;
    sceneRef.current.registerCells = sceneBundle.registerCells;
    sceneRef.current.arHud = arHud;
    sceneBundle.root.add(arHud.group);
    resetRegisterGrid(sceneBundle.registerCells);
    return sceneBundle.root;
  };

  const attachInteractiveControls = (modelRoot) => {
    const renderer = sceneRef.current.renderer;
    if (!renderer) return () => {};
    const canvas = renderer.domElement;
    canvas.style.touchAction = 'none';

    let isDragging = false;
    let isPinching = false;
    let lastX = 0;
    let lastY = 0;
    let lastDistance = 0;
    const baseScale = modelRoot.scale.clone();
    const baseRotation = modelRoot.rotation.clone();
    let lastTapTime = 0;

    const getDistance = (touches) => {
      const dx = touches[0].clientX - touches[1].clientX;
      const dy = touches[0].clientY - touches[1].clientY;
      return Math.sqrt(dx * dx + dy * dy);
    };

    const onPointerStart = (event) => {
      if (event.cancelable) event.preventDefault();
      const now = Date.now();
      if (now - lastTapTime < 320) {
        modelRoot.scale.copy(baseScale);
        modelRoot.rotation.copy(baseRotation);
      }
      lastTapTime = now;
      if (event.touches?.length === 2) {
        isPinching = true;
        lastDistance = getDistance(event.touches);
        return;
      }
      isDragging = true;
      const point = event.touches ? event.touches[0] : event;
      lastX = point.clientX;
      lastY = point.clientY;
    };

    const onPointerMove = (event) => {
      if (event.cancelable) event.preventDefault();
      if (isPinching && event.touches?.length === 2) {
        const nextDistance = getDistance(event.touches);
        const delta = nextDistance - lastDistance;
        lastDistance = nextDistance;
        const nextScale = Math.max(0.22, Math.min(2.2, modelRoot.scale.x + delta * 0.0025));
        modelRoot.scale.setScalar(nextScale);
        return;
      }
      if (!isDragging) return;
      const point = event.touches ? event.touches[0] : event;
      const deltaX = point.clientX - lastX;
      const deltaY = point.clientY - lastY;
      lastX = point.clientX;
      lastY = point.clientY;
      modelRoot.rotation.y += deltaX * 0.01;
      modelRoot.rotation.x += deltaY * 0.008;
      modelRoot.rotation.x = Math.max(-0.9, Math.min(0.9, modelRoot.rotation.x));
    };

    const onPointerEnd = (event) => {
      if (event?.cancelable) event.preventDefault();
      isDragging = false;
      isPinching = false;
    };

    canvas.addEventListener('touchstart', onPointerStart, { passive: false });
    canvas.addEventListener('touchmove', onPointerMove, { passive: false });
    canvas.addEventListener('touchend', onPointerEnd, { passive: false });
    canvas.addEventListener('touchcancel', onPointerEnd, { passive: false });
    canvas.addEventListener('mousedown', onPointerStart);
    window.addEventListener('mousemove', onPointerMove);
    window.addEventListener('mouseup', onPointerEnd);

    return () => {
      canvas.removeEventListener('touchstart', onPointerStart);
      canvas.removeEventListener('touchmove', onPointerMove);
      canvas.removeEventListener('touchend', onPointerEnd);
      canvas.removeEventListener('touchcancel', onPointerEnd);
      canvas.removeEventListener('mousedown', onPointerStart);
      window.removeEventListener('mousemove', onPointerMove);
      window.removeEventListener('mouseup', onPointerEnd);
    };
  };

  const loadBoardModel = async (parentGroup) => {
    const hasModel = await fileExists(paths.model, 2000);
    if (!hasModel) return null;
    return new Promise((resolve) => {
      const loader = new GLTFLoader();
      loader.load(
        paths.model,
        (gltf) => {
          const model = gltf.scene;
          const bounds = new THREE.Box3().setFromObject(model);
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          bounds.getSize(size);
          bounds.getCenter(center);
          model.position.sub(center);
          const maxDimension = Math.max(size.x, size.y, size.z) || 1;
          const targetSize = 1.18 / maxDimension;
          model.scale.setScalar(targetSize);
          model.position.y += 0.1;
          model.position.z += 0.02;
          model.traverse((child) => {
            if (child.isMesh) child.frustumCulled = false;
          });
          parentGroup.add(model);
          resolve(model);
        },
        undefined,
        () => resolve(null)
      );
    });
  };

  const startAR = async () => {
    if (started) return;
    setFatalError('');
    setStatus('Preparing camera...');

    const hasTargets = await fileExists(paths.targets, 1000);
    if (!hasTargets) {
      setFatalError(`The target file was not found for this course. Expected path:\npublic/ar/courses/${courseKey}/targets.mind`);
      setStatus('Failed');
      return;
    }

    setStarted(true);
    try {
      const mindarThree = new MindARThree({
        container: containerRef.current,
        imageTargetSrc: paths.targets,
        maxTrack: 1,
        uiScanning: true,
        uiLoading: true,
      });
      mindarRef.current = mindarThree;
      const { renderer, scene, camera } = mindarThree;
      sceneRef.current.renderer = renderer;
      sceneRef.current.scene = scene;
      sceneRef.current.camera = camera;

      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.outputEncoding = THREE.sRGBEncoding;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.15;

      const ambientLight = new THREE.AmbientLight(0xffffff, 0.95);
      const keyLight = new THREE.DirectionalLight(0xffffff, 1.1);
      const fillLight = new THREE.DirectionalLight(0xffffff, 0.6);
      keyLight.position.set(2, 3, 2);
      fillLight.position.set(-2, 2, -2);
      scene.add(ambientLight, keyLight, fillLight);

      const anchor = mindarThree.addAnchor(0);
      sceneRef.current.anchor = anchor;
      const contentGroup = new THREE.Group();
      anchor.group.add(contentGroup);
      sceneRef.current.contentGroup = contentGroup;
      updateArHud();
      const educationalOverlay = createEducationalOverlay();
      contentGroup.add(educationalOverlay);

      const importedModel = await loadBoardModel(contentGroup);
      sceneRef.current.importedModel = importedModel;
      cleanupRef.current = attachInteractiveControls(contentGroup);

      anchor.onTargetFound = () => {
        if (!targetFoundRef.current) {
          targetFoundRef.current = true;
          setTargetFound(true);
          setStatus('Target detected. Move the phone gently and explore the 3D lesson.');
          updateArHud();
          try { onArCompleted?.(); } catch {}
        }
        if (!frozenRef.current) {
          frozenRef.current = true;
          anchor.group.updateMatrixWorld(true);
          try {
            scene.attach(contentGroup);
            anchor.group.visible = false;
          } catch {}
        }
      };

      anchor.onTargetLost = () => {
        if (frozenRef.current) return;
        targetFoundRef.current = false;
        setTargetFound(false);
        setStatus('Target lost. Point the camera back to the marker.');
      };

      await mindarThree.start();

      const video = mindarThree.video;
      if (video) {
        video.setAttribute('playsinline', 'true');
        video.style.position = 'absolute';
        video.style.top = '0';
        video.style.left = '0';
        video.style.width = '100%';
        video.style.height = '100%';
        video.style.objectFit = 'cover';
        video.style.zIndex = '0';
      }

      renderer.domElement.style.position = 'absolute';
      renderer.domElement.style.top = '0';
      renderer.domElement.style.left = '0';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.zIndex = '1';

      applyLevelVisibility(currentLevelRef.current);
      setStatus(`Scan the marker to place the ${courseTitle?.trim() || 'course'} AR experience.`);

      renderer.setAnimationLoop(() => {
        const activeFlowData = sceneRef.current.flowRefs[activeStoryIndexRef.current];
        resetBlockHighlights(sceneRef.current.blockRefs);
        if (currentLevelRef.current === 3 && activeFlowData) {
          sceneRef.current.flowRefs.forEach((flow) => {
            const isActive = flow.id === activeFlowData.id;
            flow.line.visible = isActive;
            flow.pulse.visible = isActive;
          });
          highlightBlocks(sceneRef.current.blockRefs, [activeFlowData.from, activeFlowData.to]);
          if (isStoryPlayingRef.current) {
            activeFlowData.progress += 0.018;
            if (activeFlowData.progress > 1) activeFlowData.progress = 0;
          }
          activeFlowData.pulse.position.copy(activeFlowData.curve.getPoint(activeFlowData.progress));
        }
        const hud = sceneRef.current.arHud;
        if (hud) {
          [hud.title, hud.summary, hud.visual, hud.animation, hud.practical, hud.sceneBadge, ...hud.boardLabels.values()].forEach((sprite) => {
            sprite?.quaternion?.copy?.(camera.quaternion);
          });
        }
        renderer.render(scene, camera);
      });
    } catch (error) {
      console.error(error);
      setFatalError('AR failed to start. Open the website on HTTPS (or localhost) and allow camera access.');
      setStatus('Failed');
      setStarted(false);
    }
  };

  const handlePlayStory = () => {
    if (!started) {
      setFatalError('Start AR first, then scan the course target.');
      return;
    }
    if (!targetFound && !frozenRef.current) {
      setFatalError('Scan the marker first so the ESP32 scene can be placed.');
      return;
    }
    setCurrentLevel(3);
    setIsStoryPlaying((value) => !value);
    setStatus(isStoryPlaying ? 'Animation paused.' : 'Animation started.');
  };


  const handleCompile = () => {
    setSceneId(6);
    setDisplayMode('binary');
    setCompileDone(true);
    setUploadDone(false);
    setRunDone(false);
    setCompileStep(0);
    setUploadStep(0);
    setRunStep(0);
    setActiveRegisterStoryId('store');
    setActiveStoryIndex(getFlowIndexById('store'));
    setCurrentLevel(4);
    setStatus('Compilation started: source code is being converted into machine-readable binary.');
  };

  const handleUpload = () => {
    setSceneId(7);
    setDisplayMode('binary');
    setUploadDone(true);
    setRunDone(false);
    setUploadStep(0);
    setRunStep(0);
    setActiveRegisterStoryId('boot');
    setActiveStoryIndex(getFlowIndexById('boot'));
    setCurrentLevel(4);
    setStatus('Upload started: binary packets are moving from the computer to the ESP32 through USB / UART.');
  };

  const handleRun = () => {
    setSceneId(11);
    setDisplayMode('signal');
    setRunDone(true);
    setRunStep(0);
    setIsStoryPlaying(true);
    setActiveRegisterStoryId('output');
    setActiveStoryIndex(getFlowIndexById('output'));
    setCurrentLevel(3);
    setStatus('Execution started: the CPU is fetching the instruction and driving GPIO output.');
  };

  const scenePalette = {
    binary: '#2583ff',
    signal: '#ffd54a',
    execution: '#34c759',
    error: '#ff4d4f',
    memory: '#9b6bff',
    interactive: '#2dd4df',
  };

  const renderSceneSpecificPanel = () => {
    switch (sceneId) {
      case 2:
        return (
          <div className="esp32-panel-grid">
            <div className="esp32-chip-row">
              {Object.entries(BOARD_PARTS).map(([key, value]) => (
                <button
                  key={key}
                  type="button"
                  className={`esp32-chip ${selectedPart === key ? 'active' : ''}`}
                  onClick={() => {
                    setSelectedPart(key);
                    setStatus(`${value.name} selected.`);
                  }}
                >
                  {value.name}
                </button>
              ))}
            </div>
            <div className="esp32-detail-card">
              <h6>{selectedPartInfo.name}</h6>
              <p><strong>Function:</strong> {selectedPartInfo.function}</p>
              <p className="mb-0"><strong>Example:</strong> {selectedPartInfo.example}</p>
            </div>
          </div>
        );
      case 4:
        return (
          <div className="esp32-panel-grid">
            <div className="esp32-chip-row">
              {Object.entries(PIN_CATEGORIES).map(([key, value]) => (
                <button
                  key={key}
                  type="button"
                  className={`esp32-chip ${selectedPinType === key ? 'active' : ''}`}
                  onClick={() => {
                    setSelectedPinType(key);
                    setStatus(`${value.name} pins highlighted for explanation.`);
                  }}
                >
                  {value.name}
                </button>
              ))}
            </div>
            <div className="esp32-detail-card">
              <h6>{selectedPinInfo.name}</h6>
              <p><strong>Meaning:</strong> {selectedPinInfo.meaning}</p>
              <p><strong>Simple explanation:</strong> {selectedPinInfo.notes}</p>
              <p className="mb-0"><strong>Highlighted examples:</strong> {selectedPinInfo.highlight.join(', ')}</p>
            </div>
          </div>
        );
      case 5:
        return (
          <div className="esp32-panel-grid">
            <pre className="esp32-code-window">{`void setup() {
  pinMode(2, OUTPUT);
}

void loop() {
  digitalWrite(2, HIGH);
  delay(1000);
  digitalWrite(2, LOW);
  delay(1000);
}`}</pre>
            <div className="esp32-detail-card">
              <h6>Code Explanation</h6>
              <p><strong>setup()</strong>: runs once at the beginning.</p>
              <p><strong>loop()</strong>: repeats forever.</p>
              <p><strong>pinMode</strong>: defines whether a pin is input or output.</p>
              <p><strong>digitalWrite</strong>: sends HIGH or LOW to a digital pin.</p>
              <p className="mb-0"><strong>delay</strong>: pauses the program for a number of milliseconds.</p>
              <div className="esp32-action-row mt-3">
                <button className="btn btn-primary btn-sm" onClick={handleUpload}>Upload</button>
                <button className="btn btn-success btn-sm" onClick={handleRun}>Run</button>
              </div>
            </div>
          </div>
        );
      case 6:
        return (
          <div className="esp32-panel-grid">
            <div className="esp32-detail-card">
              <h6>Compiler Pipeline</h6>
              <p>The process is shown step by step, not randomly. Each stage becomes active in order so the learner can follow what the compiler is doing.</p>
              <div className="esp32-stage-grid">
                {[
                  ['1', 'Source Code', 'The original text instructions written by the programmer.'],
                  ['2', 'Compiler', 'The compiler translates the code into machine instructions.'],
                  ['3', 'Machine Code', 'The translated instruction set prepared for the CPU.'],
                  ['4', 'Binary', 'The final 0 and 1 representation stored and uploaded.'],
                ].map(([num, title, desc], index) => (
                  <button key={title} type="button" className={`esp32-stage-card ${compileStep === index ? 'active' : ''} ${compileStep > index ? 'done' : ''}`} onClick={() => setCompileStep(index)}>
                    <span className="esp32-stage-num">{num}</span>
                    <strong>{title}</strong>
                    <small>{desc}</small>
                  </button>
                ))}
              </div>
              <div className="esp32-compile-caption">
                {compileStep === 0 && 'Executing now: reading the source code text.'}
                {compileStep === 1 && 'Executing now: the compiler is translating the source code into instructions.'}
                {compileStep === 2 && 'Executing now: machine instructions are being assembled for the processor.'}
                {compileStep === 3 && 'Executing now: the final binary representation is ready for upload.'}
              </div>
              <div className="esp32-binary-columns">
                {[
                  { label: 'Opcode A', bits: [1,0,1,0,1,0,1,0] },
                  { label: 'Opcode B', bits: [1,1,0,0,1,1,0,0] },
                  { label: 'Opcode C', bits: [0,0,0,1,1,1,0,1] },
                ].map((column, index) => (
                  <button key={column.label} type="button" className={`esp32-binary-column ${compileStep === 3 && index === 1 ? 'focus' : ''}`} onClick={() => setCompileStep(3)}>
                    <div className="esp32-binary-column-title">{column.label}</div>
                    <div className="esp32-binary-grid esp32-binary-grid-column">
                      {column.bits.map((bit, bitIndex) => (
                        <span key={bitIndex} className={`esp32-bit-cell ${bit ? 'on' : 'off'} ${compileStep >= 3 ? 'compiled' : ''}`}>{bit}</span>
                      ))}
                    </div>
                  </button>
                ))}
              </div>
              <div className="esp32-bit-legend">
                <span className="on">1 = Lit square</span>
                <span className="off">0 = Dark square</span>
              </div>
            </div>
            <div className="esp32-detail-card">
              <h6>Interactive Action</h6>
              <p>Press Compile to replay the process from the beginning. You can also tap any stage card or binary column to focus it.</p>
              <div className="esp32-action-row">
                <button className="btn btn-primary btn-sm" onClick={handleCompile}>Compile</button>
              </div>
              <p className="mt-3 mb-0"><strong>Current step:</strong> {['Source Code','Compiler','Machine Code','Binary'][compileStep]}</p>
            </div>
          </div>
        );
      case 7:
        return (
          <div className="esp32-detail-card">
            <h6>Upload Transport</h6>
            <p><strong>Upload</strong>: sending the compiled program to the board.</p>
            <p><strong>USB</strong>: carries both power and data.</p>
            <p><strong>Serial / UART</strong>: the communication path used during upload.</p>
            <div className="esp32-stage-grid esp32-stage-grid-tight">
              {[
                'Preparing binary packets on the computer.',
                'Sending packets through the USB cable.',
                'Bootloader receives the packets.',
                'Program is written into Flash memory.',
              ].map((label, index) => (
                <button key={label} type="button" className={`esp32-stage-card ${uploadStep === index ? 'active' : ''} ${uploadStep > index ? 'done' : ''}`} onClick={() => setUploadStep(index)}>
                  <strong>Step {index + 1}</strong>
                  <small>{label}</small>
                </button>
              ))}
            </div>
            <div className="esp32-upload-rail">
              <div className="esp32-upload-end">Laptop</div>
              <div className={`esp32-upload-track ${uploadDone ? 'active' : ''}`}>
                <span className={`esp32-upload-packet ${uploadDone ? 'active' : ''}`} style={{ left: uploadStep === 0 ? '6px' : uploadStep === 1 ? '28%' : uploadStep === 2 ? '62%' : 'calc(100% - 60px)' }}>1010</span>
              </div>
              <div className="esp32-upload-end">ESP32</div>
            </div>
            <div className="esp32-compile-caption">
              {['Now executing: packet preparation on the laptop.','Now executing: transmission through USB / UART.','Now executing: bootloader reception inside ESP32.','Now executing: writing the program into Flash memory.'][uploadStep]}
            </div>
            <div className="esp32-action-row">
              <button className="btn btn-primary btn-sm" onClick={handleUpload}>Upload</button>
            </div>
          </div>
        );
      case 8:
        return (
          <div className="esp32-detail-card">
            <h6>Bootloader</h6>
            <p>A small internal program inside the chip.</p>
            <p>It receives the uploaded program, organizes it, and writes it into Flash memory.</p>
            <p className="mb-0">Tap Bootloader in the lesson to explain why uploads work even before your own program starts.</p>
          </div>
        );
      case 9:
        return (
          <div className="esp32-panel-grid">
            <div className="esp32-detail-card memory-card">
              <h6>Flash Memory</h6>
              <p>Stores the uploaded program.</p>
              <p className="mb-0">Remains saved after power is removed.</p>
            </div>
            <div className="esp32-detail-card ram-card">
              <h6>RAM</h6>
              <p>Stores temporary data during execution.</p>
              <p className="mb-0">Clears when power is removed.</p>
            </div>
            <div className="esp32-action-row">
              <button className={`btn btn-sm ${powerOn ? 'btn-outline-danger' : 'btn-outline-success'}`} onClick={() => {
                setPowerOn((v) => !v);
                setStatus(powerOn ? 'Power OFF: RAM is cleared while Flash remains.' : 'Power ON: RAM is available again.');
              }}>
                {powerOn ? 'Power OFF' : 'Power ON'}
              </button>
            </div>
          </div>
        );
      case 11:
        return (
          <div className="esp32-panel-grid">
            <div className="esp32-detail-card">
              <h6>Full Execution Chain</h6>
              <div className="esp32-stage-grid">
                {[
                  '1. Code line selected: digitalWrite(2, HIGH);',
                  '2. The line is represented as binary instructions.',
                  '3. The binary is uploaded to the board.',
                  '4. The CPU fetches the instruction from memory.',
                  '5. GPIO 2 is set to HIGH.',
                  '6. The LED turns ON as the final result.',
                ].map((label, index) => (
                  <button key={label} type="button" className={`esp32-stage-card ${runStep === index ? 'active' : ''} ${runStep > index ? 'done' : ''}`} onClick={() => setRunStep(index)}>
                    <small>{label}</small>
                  </button>
                ))}
              </div>
              <div className="esp32-execution-rail">
                <div className={`esp32-flow-node ${runStep >= 0 ? 'active' : ''}`}>Code</div>
                <div className={`esp32-flow-arrow ${runStep >= 1 ? 'active' : ''}`}>→</div>
                <div className={`esp32-flow-node ${runStep >= 1 ? 'active' : ''}`}>Binary</div>
                <div className={`esp32-flow-arrow ${runStep >= 2 ? 'active' : ''}`}>→</div>
                <div className={`esp32-flow-node ${runStep >= 3 ? 'active' : ''}`}>CPU</div>
                <div className={`esp32-flow-arrow ${runStep >= 4 ? 'active' : ''}`}>→</div>
                <div className={`esp32-flow-node ${runStep >= 4 ? 'active' : ''}`}>GPIO 2</div>
                <div className={`esp32-flow-arrow ${runStep >= 5 ? 'active' : ''}`}>→</div>
                <div className={`esp32-led-demo ${runStep >= 5 ? 'on' : ''}`}></div>
              </div>
              <div className="esp32-compile-caption">
                {['Executing now: selecting the source code line.','Executing now: translating the line into binary.','Executing now: sending the binary to the board.','Executing now: CPU fetch and decode.','Executing now: GPIO 2 output goes HIGH.','Executing now: the LED is ON.'][runStep]}
              </div>
            </div>
            <div className="esp32-detail-card">
              <h6>Run Control</h6>
              <p>Press Run to replay the full chain from code to physical result in order.</p>
              <div className="esp32-action-row">
                <button className="btn btn-success btn-sm" onClick={handleRun}>Run</button>
              </div>
              <p className="mt-3 mb-0"><strong>Current execution:</strong> {['Code selected','Binary prepared','Binary uploaded','CPU fetches instruction','GPIO 2 set HIGH','LED ON'][runStep]}</p>
            </div>
          </div>
        );
      case 12:
        return (
          <div className="esp32-panel-grid">
            <div className="esp32-chip-row">
              {[['binary','Binary View'], ['signal','Voltage View'], ['code','ON / OFF View']].map(([mode,label]) => (
                <button
                  key={mode}
                  type="button"
                  className={`esp32-chip ${displayMode === mode ? 'active' : ''}`}
                  onClick={() => {
                    setDisplayMode(mode);
                    setStatus(`${label} selected.`);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="esp32-detail-card">
              <div className="esp32-signal-demo">
                <div className={`esp32-wave ${displayMode === 'signal' ? 'active' : ''}`}></div>
                <div className={`esp32-led-demo ${displayMode === 'code' ? 'on' : ''}`}></div>
                <div className="esp32-binary-mini">{displayMode === 'binary' ? '1 0 1 0 1' : displayMode === 'signal' ? '3.3V / 0V' : 'ON / OFF'}</div>
              </div>
              {displayMode === 'binary' ? (
                <p className="mb-0"><strong>Binary View:</strong> 1 means HIGH and 0 means LOW.</p>
              ) : displayMode === 'signal' ? (
                <p className="mb-0"><strong>Voltage View:</strong> HIGH is a high electrical level and LOW is a low electrical level.</p>
              ) : (
                <p className="mb-0"><strong>ON / OFF View:</strong> HIGH can turn a device on, while LOW can turn it off.</p>
              )}
            </div>
          </div>
        );
      case 13:
        return (
          <div className="esp32-panel-grid">
            <div className="esp32-chip-row">
              <button className={`esp32-chip ${wirelessMode === 'wifi' ? 'active' : ''}`} onClick={() => setWirelessMode('wifi')}>Wi-Fi Mode</button>
              <button className={`esp32-chip ${wirelessMode === 'bluetooth' ? 'active' : ''}`} onClick={() => setWirelessMode('bluetooth')}>Bluetooth Mode</button>
            </div>
            <div className="esp32-detail-card">
              {wirelessMode === 'wifi' ? (
                <p className="mb-0">Wi-Fi mode is ideal for sensor-to-router-to-cloud communication and remote dashboards.</p>
              ) : (
                <p className="mb-0">Bluetooth mode is ideal for short-range communication such as controlling an LED from a phone app.</p>
              )}
            </div>
          </div>
        );
      case 14:
        return (
          <div className="esp32-panel-grid">
            <div className="esp32-chip-row">
              {PROJECT_CARDS.map((item, index) => (
                <button key={item.name} className={`esp32-chip ${selectedProject === index ? 'active' : ''}`} onClick={() => setSelectedProject(index)}>
                  {item.name}
                </button>
              ))}
            </div>
            <div className="esp32-detail-card">
              <h6>{project.name}</h6>
              <p><strong>Idea:</strong> {project.idea}</p>
              <p><strong>Components:</strong> {project.components}</p>
              <p><strong>Connection:</strong> {project.connection}</p>
              <p><strong>Code:</strong> <code>{project.code}</code></p>
              <p className="mb-0"><strong>Result:</strong> {project.result}</p>
            </div>
          </div>
        );
      case 15:
        return (
          <div className="esp32-panel-grid">
            {QUIZ_ITEMS.map((item, index) => (
              <div key={item.q} className="esp32-detail-card">
                <button className="btn btn-link p-0 text-start fw-semibold" onClick={() => setRevealedQuiz(revealedQuiz === index ? null : index)}>
                  {item.q}
                </button>
                {revealedQuiz === index ? <p className="mb-0 mt-2">{item.a}</p> : null}
              </div>
            ))}
          </div>
        );
      default:
        return (
          <div className="esp32-detail-card">
            <p className="mb-0">This scene stays focused on the tracked AR board only. The explanation, steps, and controls are intentionally kept below the camera view for a cleaner professional AR presentation.</p>
          </div>
        );
    }
  };

  return (
    <div className="card shadow-sm border-0 esp32-ar-card">
      <div className="card-body p-4">
        <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-3">
          <div>
            <h4 className="fw-bold mb-1">{pageTitle}</h4>
            <div className="text-muted small">
              Course ID: <code>{courseKey}</code>
              {courseTitle ? <> · Course: <span className="fw-semibold">{courseTitle}</span></> : null}
            </div>
            <div className="text-muted small mt-1">Status: {status}</div>
            {isArduinoApkCourse ? (
              <div className="text-muted small mt-1">
                Android AR app: {apkAvailable ? 'ready to download' : apkChecked ? 'APK not added yet' : 'checking APK file...'}
              </div>
            ) : null}
            {fatalError ? <div className="text-danger small mt-2" style={{ whiteSpace: 'pre-line' }}>{fatalError}</div> : null}
          </div>
          <div className="d-flex flex-wrap gap-2">
            <button className="btn btn-primary" onClick={startAR} disabled={started}>{started ? 'AR Running' : 'Start AR'}</button>
            <button className="btn btn-success" onClick={handlePlayStory}>{isStoryPlaying ? 'Stop Animation' : 'Start Animation'}</button>
            <button className="btn btn-outline-primary" onClick={handleCompile}>Compile</button>
            <button className="btn btn-outline-secondary" onClick={handleUpload}>Upload</button>
            <button className="btn btn-outline-success" onClick={handleRun}>Run</button>
          </div>
        </div>

        <div
          ref={containerRef}
          className="mindar-container"
          style={{ width: '100%', height: '62vh', position: 'relative', overflow: 'hidden', background: '#05080d', borderRadius: 16, touchAction: 'none' }}
        />


        {isArduinoApkCourse ? (
          <div className="esp32-apk-card mt-4">
            <div className="esp32-apk-card__content">
              <div className="esp32-apk-card__copy">
                <div className="esp32-apk-card__badge">ANDROID AR APP</div>
                <h5 className="mb-2 esp32-apk-card__title">Open the Arduino AR app from your phone</h5>
                <p className="mb-3 text-muted esp32-apk-card__description">
                  The QR code first tries to open the installed Android app directly. If the app is not installed yet, the learner sees a clear download message and can install the APK before scanning again.
                </p>
                <div className="esp32-apk-card__actions">
                  <button
                    type="button"
                    className="btn btn-dark esp32-apk-btn esp32-apk-btn--primary"
                    onClick={handleDownloadApk}
                    disabled={!apkAvailable}
                  >
                    Download APK
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-secondary esp32-apk-btn"
                    onClick={handleCopyApkLink}
                    disabled={!apkAvailable}
                  >
                    Copy APK Link
                  </button>
                </div>
                <div className="esp32-apk-card__meta">
                  <span className={`esp32-apk-state ${apkAvailable ? 'ready' : 'pending'}`}>
                    {apkAvailable ? 'APK file is ready' : apkChecked ? 'Add the APK file first' : 'Checking the APK file...'}
                  </span>
                  {apkCopyState === 'copied' ? (
                    <span className="text-success small fw-semibold">APK link copied</span>
                  ) : apkCopyState === 'failed' ? (
                    <span className="text-danger small fw-semibold">Could not copy the APK link</span>
                  ) : null}
                  <span className="text-muted small">The QR code opens the installed app through this deep link: <span className="text-break">{resolvedAppDeepLink}</span></span>
                </div>
              </div>
              <div className="esp32-apk-card__qr-wrap">
                <div className="esp32-apk-card__qr-frame">
                  {apkAvailable && apkQrUrl ? (
                    <img src={apkQrUrl} alt="QR code to open the installed Arduino AR app or guide the learner to the APK download page" className="esp32-apk-card__qr" />
                  ) : (
                    <div className="esp32-apk-card__qr-placeholder">
                      The QR code appears here after you add the APK file.
                    </div>
                  )}
                </div>
                <div className="esp32-apk-card__qr-caption">Scan to open the installed app. If it is missing, the learner is guided to download the APK first.</div>
              </div>
            </div>
          </div>
        ) : null}

        <div className="esp32-toolbar mt-3">
          <div className="esp32-chip-row mb-2">
            {SCENE_DETAILS.map((scene) => (
              <button
                key={scene.id}
                type="button"
                className={`esp32-scene-btn ${sceneId === scene.id ? 'active' : ''}`}
                onClick={() => {
                  setSceneId(scene.id);
                  setStatus(`${scene.title} selected.`);
                }}
              >
                {scene.id}
              </button>
            ))}
          </div>
          <div className="small text-muted">Tap a scene number to switch the educational stage. The AR space now stays visually clean. All explanation and controls are placed below the camera view, while the tracked board remains the focus inside AR.</div>
        </div>

        <div className="row g-4 mt-1">
          <div className="col-xl-8">
            <div className="card h-100 border-0 bg-light">
              <div className="card-body">
                <div className="d-flex flex-wrap justify-content-between gap-3 align-items-start mb-3">
                  <div>
                    <h5 className="fw-bold mb-1">{activeScene.title}</h5>
                    <div className="text-muted small">{activeScene.objective}</div>
                  </div>
                  <div className="d-flex flex-wrap gap-2">
                    {['code', 'binary', 'memory', 'signal'].map((mode) => (
                      <button
                        key={mode}
                        className={`btn btn-sm ${displayMode === mode ? 'btn-dark' : 'btn-outline-dark'}`}
                        onClick={() => setDisplayMode(mode)}
                      >
                        {mode === 'code' ? 'Code View' : mode === 'binary' ? 'Binary View' : mode === 'memory' ? 'Memory View' : 'Signal View'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="esp32-focus-stack">
                  <section className="esp32-info-card esp32-primary-card">
                    <div className="esp32-info-label">Now Showing · {currentViewLabel}</div>
                    <h6 className="mb-2">{getViewContent().title}</h6>
                    <p className="mb-0">{getViewContent().body}</p>
                  </section>
                  <div className="esp32-four-panel">
                    <section className="esp32-info-card">
                      <div className="esp32-info-label">1. Short Text</div>
                      <p>{activeScene.summary}</p>
                    </section>
                    <section className="esp32-info-card">
                      <div className="esp32-info-label">2. Visual Form</div>
                      <p>{activeScene.visual}</p>
                    </section>
                    <section className="esp32-info-card">
                      <div className="esp32-info-label">3. Animation</div>
                      <p>{activeScene.animation}</p>
                    </section>
                    <section className="esp32-info-card">
                      <div className="esp32-info-label">4. Practical Example</div>
                      <p>{activeScene.practical}</p>
                    </section>
                  </div>
                </div>

                <div className="esp32-legend-row mt-3 mb-3">
                  <span style={{ color: scenePalette.binary }}>Binary / Data</span>
                  <span style={{ color: scenePalette.signal }}>Electric Signal</span>
                  <span style={{ color: scenePalette.execution }}>Execution</span>
                  <span style={{ color: scenePalette.error }}>Errors</span>
                  <span style={{ color: scenePalette.memory }}>Memory</span>
                  <span style={{ color: scenePalette.interactive }}>Interactive Parts</span>
                </div>

                {renderSceneSpecificPanel()}
              </div>
            </div>
          </div>

          <div className="col-xl-4">
            <div className="card border-0 bg-light mb-4">
              <div className="card-body">
                <h5 className="fw-bold mb-3">Scene-linked AR Modes</h5>
                <ul className="small text-muted ps-3 mb-0">
                  <li className="mb-2">Level 1 focuses on the external board and introduction.</li>
                  <li className="mb-2">Level 2 exposes internal educational blocks for concept explanations.</li>
                  <li className="mb-2">Level 3 shows animation and movement for flow-based scenes.</li>
                  <li className="mb-2">Level 4 highlights memory/register-oriented explanations and technical layers.</li>
                  <li className="mb-2">Single finger rotates, pinch zooms, and double tap resets the board transform.</li>
                </ul>
              </div>
            </div>

            <div className="card border-0 bg-light mb-4">
              <div className="card-body">
                <h5 className="fw-bold mb-3">Learning State</h5>
                <div className="small mb-2"><strong>Current level:</strong> {activeLevel.title}</div>
                <div className="small mb-2"><strong>Current flow:</strong> {activeStory.title}</div>
                <div className="small mb-2"><strong>Power state:</strong> {powerOn ? 'ON' : 'OFF'}</div>
                <div className="small mb-2"><strong>Display mode:</strong> {displayMode}</div>
                <div className="small mb-0"><strong>Wireless mode:</strong> {wirelessMode}</div>
              </div>
            </div>

            <div className="card border-0 bg-light">
              <div className="card-body">
                <h5 className="fw-bold mb-3">Required Files</h5>
                <div className="small text-muted mb-2"><code>{`public/ar/courses/${courseKey}/targets.mind`}</code></div>
                <div className="small text-muted mb-3"><code>{`public/ar/courses/${courseKey}/model.glb`}</code> (optional)</div>
                <span className={`badge ${targetFound || frozenRef.current ? 'bg-success' : 'bg-secondary'}`}>
                  {targetFound || frozenRef.current ? 'Target detected' : 'Waiting for target'}
                </span>
                <div className="small text-muted mt-3">Compile done: {compileDone ? 'Yes' : 'No'} · Upload done: {uploadDone ? 'Yes' : 'No'} · Run done: {runDone ? 'Yes' : 'No'}</div>
                <div className="small text-muted mt-2">Core AR stays active: the board remains image-tracked, movable, zoomable, and surrounded by floating lesson cards inside the AR space.</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
