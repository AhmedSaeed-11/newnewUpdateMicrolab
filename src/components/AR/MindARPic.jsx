import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { MindARThree } from "mind-ar/dist/mindar-image-three.prod.js";

/**
 * MindAR (image tracking) camera-based AR scene for the PIC course.
 *
 * Required setup:
 * 1) Place public/ar/targets.mind from the MindAR Image Compiler output.
 * 2) Optional: place public/ar/pic-overlay.png as a transparent full-PIC overlay.
 */
export default function MindARPic({ onFirstTargetFound }) {
  const containerRef = useRef(null);
  const mindarRef = useRef(null);
  const cleanupRef = useRef({ removePointer: null });
  const [started, setStarted] = useState(false);
  const [status, setStatus] = useState("Ready");
  const [targetFound, setTargetFound] = useState(false);
  const [fatalError, setFatalError] = useState("");

  useEffect(() => {
    return () => {
      // Clean up event listeners and the renderer on unmount.
      try {
        if (cleanupRef.current.removePointer) cleanupRef.current.removePointer();
      } catch {}

      if (mindarRef.current) {
        try {
          mindarRef.current.stop();
          mindarRef.current.renderer?.setAnimationLoop(null);
          mindarRef.current.renderer?.dispose?.();
        } catch {}
        mindarRef.current = null;
      }
    };
  }, []);

  async function checkTargetsExists() {
    try {
      const res = await fetch("/ar/targets.mind", { method: "GET" });
      if (!res.ok) return false;
      const buf = await res.arrayBuffer();
      // A tiny placeholder file should be treated as missing.
      if (buf.byteLength < 1000) return false;
      return true;
    } catch {
      return false;
    }
  }

  const startAR = async () => {
    if (started) return;

    setFatalError("");
    setStatus("Preparing camera...");

    const ok = await checkTargetsExists();
    if (!ok) {
      setFatalError(
        "targets.mind is missing or invalid. Put the real file in public/ar/targets.mind (MindAR Image Compiler output)."
      );
      setStatus("Failed");
      return;
    }

    setStarted(true);

    try {
      const mindarThree = new MindARThree({
        container: containerRef.current,
        imageTargetSrc: "/ar/targets.mind",
        maxTrack: 1,
        uiScanning: true,
        uiLoading: true,
      });

      mindarRef.current = mindarThree;

      const { renderer, scene, camera } = mindarThree;

      // Simple light. MeshBasicMaterial does not require it, but it helps if the material changes later.
      const light = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
      scene.add(light);

      // Use target anchor 0.
      const anchor = mindarThree.addAnchor(0);

      // Full PIC overlay.
      const plane = new THREE.Mesh(
        new THREE.PlaneGeometry(1.2, 0.7),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.95 })
      );
      plane.position.set(0, 0, 0);
      anchor.group.add(plane);

      // Try to load the overlay PNG if it exists.
      const loader = new THREE.TextureLoader();
      loader.load(
        "/ar/pic-overlay.png",
        (tex) => {
          plane.material.map = tex;
          plane.material.needsUpdate = true;
          setStatus("Point the camera at the marker image...");
        },
        undefined,
        () => {
          // If the overlay is missing, keep a nearly transparent plane.
          plane.material.opacity = 0.15;
          setStatus("Point the camera at the marker image... (overlay is optional)");
        }
      );

      // Hotspots (add more as needed).
      const hotspotGeo = new THREE.SphereGeometry(0.025, 16, 16);
      const hotspotMat = new THREE.MeshBasicMaterial({ color: 0xff0000 });

      const mkHotspot = (name, x, y) => {
        const s = new THREE.Mesh(hotspotGeo, hotspotMat.clone());
        s.name = name;
        s.position.set(x, y, 0.02);
        anchor.group.add(s);
        return s;
      };

      const hsVdd = mkHotspot("VDD", 0.35, 0.14);
      const hsGnd = mkHotspot("GND", 0.35, -0.14);
      const hsPortb = mkHotspot("PORTB", -0.2, 0.0);

      // Raycaster for hotspot clicks.
      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();

      const onPointerDown = (event) => {
        const rect = renderer.domElement.getBoundingClientRect();
        const x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        const y = -(((event.clientY - rect.top) / rect.height) * 2 - 1);
        pointer.set(x, y);

        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(anchor.group.children, true);

        if (hits.length) {
          const obj = hits[0].object;
          if (obj?.name) alert(`Selected: ${obj.name}`);
        }
      };

      renderer.domElement.addEventListener("pointerdown", onPointerDown);
      cleanupRef.current.removePointer = () =>
        renderer.domElement.removeEventListener("pointerdown", onPointerDown);

      // Target found / lost callbacks.
      anchor.onTargetFound = () => {
        if (!targetFound) {
          setTargetFound(true);
          setStatus("Target detected. You can now interact with the PIC overlay.");
          try {
            onFirstTargetFound?.();
          } catch {}
        }
      };

      anchor.onTargetLost = () => {
        setStatus("Target lost. Point the camera back to the marker.");
      };

      setStatus("Starting...");

      await mindarThree.start();
      setStatus("Point the camera at the marker image...");

      renderer.setAnimationLoop(() => {
        renderer.render(scene, camera);
      });
    } catch (e) {
      console.error(e);
      setFatalError(
        "AR failed to start. Open the site on HTTPS (or localhost) and allow camera access."
      );
      setStatus("Failed");
      setStarted(false);
    }
  };

  return (
    <div className="card shadow-sm">
      <div className="card-body">
        <div className="d-flex flex-wrap gap-2 align-items-center justify-content-between mb-3">
          <div>
            <div className="fw-bold">MindAR (PIC)</div>
            <div className="text-muted small">Status: {status}</div>
            {fatalError ? <div className="text-danger small mt-2">{fatalError}</div> : null}
          </div>
          <div className="d-flex gap-2">
            <button className="btn btn-primary" onClick={startAR} disabled={started}>
              {started ? "Running" : "Start AR"}
            </button>
          </div>
        </div>

        <div
          ref={containerRef}
          style={{
            width: "100%",
            height: "70vh",
            borderRadius: 12,
            overflow: "hidden",
            background: "#000",
          }}
        />

        <div className="mt-3 small text-muted">
          <div className="fw-semibold mb-1">Quick notes:</div>
          <ul className="mb-0">
            <li>MindAR requires HTTPS or localhost to access the camera.</li>
            <li>Place the real targets.mind file in <code>public/ar/targets.mind</code>.</li>
            <li>If you add <code>public/ar/pic-overlay.png</code>, it will appear above the marker.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
