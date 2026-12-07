import { useState, useEffect, useRef, useMemo } from "react";
import { riskBadgeClasses, riskDotColor } from "../utils/riskColors";

const NODE_COLORS = {
  document: { bg: "#f59e0b", border: "#fbbf24", glow: "rgba(245, 158, 11, 0.5)", text: "#0f172a" },
  category: { bg: "#0284c7", border: "#38bdf8", glow: "rgba(56, 189, 248, 0.4)", text: "#ffffff" },
  impact: { bg: "#7c3aed", border: "#c084fc", glow: "rgba(192, 132, 252, 0.4)", text: "#ffffff" },
  High: { bg: "#dc2626", border: "#f87171", glow: "rgba(239, 68, 68, 0.6)", text: "#ffffff" },
  Medium: { bg: "#d97706", border: "#fbbf24", glow: "rgba(245, 158, 11, 0.5)", text: "#ffffff" },
  Low: { bg: "#059669", border: "#34d399", glow: "rgba(16, 185, 129, 0.5)", text: "#ffffff" },
};

const KnowledgeGraph = ({ document: docData, onNegotiateClause }) => {
  const containerRef = useRef(null);
  const [dimensions, setDimensions] = useState({ width: 960, height: 640 });
  const [filterMode, setFilterMode] = useState("all"); // 'all' | 'high' | 'compounds'
  const [labelMode, setLabelMode] = useState("all"); // 'all' | 'smart'
  const [selectedNode, setSelectedNode] = useState(null);
  const [hoveredNode, setHoveredNode] = useState(null);
  const [zoom, setZoom] = useState(0.92);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });
  const [draggedNode, setDraggedNode] = useState(null);
  const [customPositions, setCustomPositions] = useState({});

  const analysis = docData?.analysisResult || {};
  const clauses = analysis.clauses || [];
  const riskDimensions = analysis.riskScore?.dimensions || [];
  const docType = analysis.documentType || "Contract Agreement";

  // Measure container dimensions dynamically
  useEffect(() => {
    const updateSize = () => {
      if (containerRef.current) {
        const { clientWidth, clientHeight } = containerRef.current;
        setDimensions({
          width: clientWidth || 960,
          height: Math.max(clientHeight || 640, 580),
        });
      }
    };
    updateSize();
    window.addEventListener("resize", updateSize);
    return () => window.removeEventListener("resize", updateSize);
  }, []);

  // Compute 100% Circular Radial Network Layout
  // 1. Central Document at (0, 0)
  // 2. Category Nodes arranged in Inner Circle (r = 160px)
  // 3. ALL Clauses distributed in a full 360-degree Outer Circle (r = 310px)
  // 4. Impact Dimensions positioned at 4 outer compass quadrants (r = 430px)
  const baseGraph = useMemo(() => {
    const nodes = [];
    const links = [];

    // 1. Central Document Node
    nodes.push({
      id: "node-doc",
      type: "document",
      label: docType,
      sublabel: docData?.fileName ? (docData.fileName.length > 22 ? docData.fileName.slice(0, 20) + "…" : docData.fileName) : "Agreement",
      radius: 34,
      baseX: 0,
      baseY: 0,
      fixed: true,
    });

    // 2. Categories in Inner Circle (r = 160px)
    const rawCategories = [...new Set(clauses.map((c) => c.category || "General"))];
    const categories = rawCategories.sort(); // Deterministic ordering
    const catCount = Math.max(categories.length, 1);
    const R_CAT = 160;

    categories.forEach((cat, idx) => {
      const angle = -Math.PI / 2 + (idx / catCount) * 2 * Math.PI;
      const catId = `cat-${cat}`;
      const catClauseCount = clauses.filter((c) => (c.category || "General") === cat).length;

      nodes.push({
        id: catId,
        type: "category",
        label: cat,
        sublabel: `${catClauseCount} ${catClauseCount === 1 ? "clause" : "clauses"}`,
        radius: 24,
        baseX: Math.round(R_CAT * Math.cos(angle)),
        baseY: Math.round(R_CAT * Math.sin(angle)),
        angle,
      });

      links.push({
        id: `link-doc-${catId}`,
        source: "node-doc",
        target: catId,
        type: "CONTAINS",
        color: "rgba(148, 163, 184, 0.4)",
        width: 2,
      });
    });

    // 3. ALL CLAUSES in a Full 360-Degree Outer Circle (r = 310px)
    // Sort clauses by category first so clauses of the same category are grouped together on the ring
    const sortedClauses = [...clauses].sort((a, b) => {
      const catComp = (a.category || "").localeCompare(b.category || "");
      if (catComp !== 0) return catComp;
      return (b.riskLevel === "High" ? 3 : b.riskLevel === "Medium" ? 2 : 1) -
             (a.riskLevel === "High" ? 3 : a.riskLevel === "Medium" ? 2 : 1);
    });

    const clauseCount = Math.max(sortedClauses.length, 1);
    const R_CLAUSE = 310;

    sortedClauses.forEach((clause, idx) => {
      const originalIdx = clauses.indexOf(clause);
      const clauseId = `clause-${originalIdx}`;
      const riskLevel = clause.riskLevel || "Low";
      const cat = clause.category || "General";
      const catId = `cat-${cat}`;

      // Distribute evenly around the entire 360-degree circle
      const angle = -Math.PI / 2 + (idx / clauseCount) * 2 * Math.PI;

      nodes.push({
        id: clauseId,
        type: "clause",
        label: clause.title || `Clause ${originalIdx + 1}`,
        shortLabel: clause.title
          ? (clause.title.length > 18 ? clause.title.slice(0, 17) + "…" : clause.title)
          : `Clause ${originalIdx + 1}`,
        riskLevel,
        category: cat,
        radius: riskLevel === "High" ? 20 : riskLevel === "Medium" ? 17 : 14,
        baseX: Math.round(R_CLAUSE * Math.cos(angle)),
        baseY: Math.round(R_CLAUSE * Math.sin(angle)),
        angle,
        data: clause,
      });

      // Link from category to clause
      links.push({
        id: `link-${catId}-${clauseId}`,
        source: catId,
        target: clauseId,
        type: "HAS_CLAUSE",
        color:
          riskLevel === "High"
            ? "rgba(239, 68, 68, 0.7)"
            : riskLevel === "Medium"
            ? "rgba(245, 158, 11, 0.6)"
            : "rgba(16, 185, 129, 0.5)",
        width: riskLevel === "High" ? 2.2 : 1.3,
      });
    });

    // 4. Impact Dimensions positioned in Outer Ring (r = 435px)
    const R_IMPACT = 435;
    const impactCount = Math.max(riskDimensions.length, 1);

    riskDimensions.forEach((dim, idx) => {
      // Symmetrically spaced at diagonal angles
      const angle = -Math.PI / 4 + (idx / impactCount) * 2 * Math.PI;
      const impactId = `impact-${dim.label}`;

      nodes.push({
        id: impactId,
        type: "impact",
        label: dim.label,
        sublabel: `Risk: ${dim.score}/100`,
        score: dim.score,
        radius: 25,
        baseX: Math.round(R_IMPACT * Math.cos(angle)),
        baseY: Math.round(R_IMPACT * Math.sin(angle)),
        angle,
      });

      // Connect each impact dimension to its related category
      categories.forEach((cat) => {
        const catL = cat.toLowerCase();
        const dimL = dim.label.toLowerCase();
        let shouldConnect = false;
        if (dimL.includes("financial") && (catL.includes("financial") || catL.includes("refund") || catL.includes("payment") || catL.includes("subscription") || catL.includes("warranty"))) shouldConnect = true;
        if (dimL.includes("termination") && (catL.includes("termination") || catL.includes("cancel"))) shouldConnect = true;
        if (dimL.includes("privacy") && (catL.includes("privacy") || catL.includes("data"))) shouldConnect = true;
        if (dimL.includes("security") && (catL.includes("privacy") || catL.includes("data") || catL.includes("liability"))) shouldConnect = true;
        if (dimL.includes("liability") && (catL.includes("liability") || catL.includes("property") || catL.includes("dispute") || catL.includes("arbitration"))) shouldConnect = true;
        if (dimL.includes("legal") && (catL.includes("liability") || catL.includes("arbitration") || catL.includes("termination") || catL.includes("dispute") || catL.includes("intellectual"))) shouldConnect = true;
        if (dimL.includes("flexibility") && (catL.includes("cancel") || catL.includes("refund") || catL.includes("subscription") || catL.includes("arbitration"))) shouldConnect = true;
        if (dimL.includes("time") && (catL.includes("cancel") || catL.includes("termination"))) shouldConnect = true;
        if (dimL.includes("transparency") && (catL.includes("general") || catL.includes("subscription") || catL.includes("payment") || catL.includes("warranty"))) shouldConnect = true;

        if (shouldConnect) {
          links.push({
            id: `link-impact-${cat}-${dim.label}`,
            source: `cat-${cat}`,
            target: impactId,
            type: "AFFECTS",
            dashed: true,
            color: "rgba(192, 132, 252, 0.55)",
            width: 1.6,
          });
        }
      });
    });

    // 5. Compound Risk Interior Chords (Prefer real backend compoundRisks from MCISF/Neo4j)
    const compoundPairs = [];
    const backendCompounds = analysis.compoundRisks || [];
    if (backendCompounds.length > 0) {
      backendCompounds.forEach((cr) => {
        const titles = cr.clauses || [];
        const c1 = clauses.findIndex((c) => c.title === titles[0]);
        const c2 = clauses.findIndex((c, i) => c.title === titles[1] && i !== c1);
        if (c1 !== -1 && c2 !== -1) {
          compoundPairs.push({
            c1,
            c2,
            desc: `${cr.dimension} (+${cr.boost}): ${cr.explanation}`,
          });
        }
      });
    }

    if (compoundPairs.length === 0) {
      const highRiskTerm = clauses.find((c) => c.category === "Termination" && c.riskLevel !== "Low");
      const highRiskFin = clauses.find((c) => c.category === "Financial" && c.riskLevel !== "Low");
      if (highRiskTerm && highRiskFin) {
        compoundPairs.push({
          c1: clauses.indexOf(highRiskTerm),
          c2: clauses.indexOf(highRiskFin),
          desc: "Early Exit Penalty + Payment Obligation Lock",
        });
      }

      const highRiskLiab = clauses.find((c) => c.category === "Liability" && c.riskLevel !== "Low");
      const highRiskDispute = clauses.find((c) => c.category === "Dispute Resolution" && c.riskLevel !== "Low");
      if (highRiskLiab && highRiskDispute) {
        compoundPairs.push({
          c1: clauses.indexOf(highRiskLiab),
          c2: clauses.indexOf(highRiskDispute),
          desc: "Uncapped Indemnity + Mandatory Foreign Arbitration",
        });
      }
    }

    // Default general compound pair if document has high/medium clauses
    if (compoundPairs.length === 0 && clauses.length >= 2) {
      const topRisks = clauses.filter((c) => c.riskLevel === "High" || c.riskLevel === "Medium");
      if (topRisks.length >= 2) {
        compoundPairs.push({
          c1: clauses.indexOf(topRisks[0]),
          c2: clauses.indexOf(topRisks[1]),
          desc: "Compound Liability Multiplier",
        });
      }
    }

    compoundPairs.forEach((pair, pIdx) => {
      links.push({
        id: `compound-${pIdx}`,
        source: `clause-${pair.c1}`,
        target: `clause-${pair.c2}`,
        type: "COMPOUNDS_WITH",
        compound: true,
        desc: pair.desc,
        dashed: true,
        color: "rgba(239, 68, 68, 0.95)",
        width: 2.5,
      });
    });

    return { nodes, links };
  }, [clauses, riskDimensions, docType, docData, analysis.compoundRisks]);

  // Compute final node positions
  const resolvedNodes = useMemo(() => {
    return baseGraph.nodes.map((node) => {
      const custom = customPositions[node.id];
      return {
        ...node,
        x: custom ? custom.x : node.baseX,
        y: custom ? custom.y : node.baseY,
      };
    });
  }, [baseGraph.nodes, customPositions]);

  // Position lookup map
  const nodeMap = useMemo(() => {
    const map = new Map();
    resolvedNodes.forEach((n) => map.set(n.id, n));
    return map;
  }, [resolvedNodes]);

  // Filtered elements
  const displayedNodes = useMemo(() => {
    if (filterMode === "high") {
      const highClauseIds = new Set(
        resolvedNodes.filter((n) => n.type === "clause" && n.riskLevel === "High").map((n) => n.id)
      );
      return resolvedNodes.filter(
        (n) => n.type === "document" || highClauseIds.has(n.id) || n.type === "impact" || n.type === "category"
      );
    }
    if (filterMode === "compounds") {
      const compoundLinks = baseGraph.links.filter((l) => l.compound);
      const compoundNodeIds = new Set();
      compoundLinks.forEach((l) => {
        compoundNodeIds.add(l.source);
        compoundNodeIds.add(l.target);
      });
      return resolvedNodes.filter(
        (n) => n.type === "document" || compoundNodeIds.has(n.id) || n.type === "category"
      );
    }
    return resolvedNodes;
  }, [resolvedNodes, filterMode, baseGraph.links]);

  const displayedNodeIds = useMemo(
    () => new Set(displayedNodes.map((n) => n.id)),
    [displayedNodes]
  );

  const displayedLinks = useMemo(() => {
    return baseGraph.links.filter(
      (l) => displayedNodeIds.has(l.source) && displayedNodeIds.has(l.target)
    );
  }, [baseGraph.links, displayedNodeIds]);

  // Interactive Focus Set: when hovering or selecting a node, highlight its direct neighborhood
  const focusNeighbors = useMemo(() => {
    const activeId = hoveredNode || selectedNode?.id;
    if (!activeId) return null;

    const neighborIds = new Set([activeId]);
    const linkIds = new Set();

    displayedLinks.forEach((link) => {
      if (link.source === activeId || link.target === activeId) {
        neighborIds.add(link.source);
        neighborIds.add(link.target);
        linkIds.add(link.id);
      }
    });

    return { nodeIds: neighborIds, linkIds };
  }, [hoveredNode, selectedNode, displayedLinks]);

  // Handle Dragging
  const handleNodeMouseDown = (e, nodeId) => {
    e.stopPropagation();
    setDraggedNode(nodeId);
  };

  const handleMouseMove = (e) => {
    if (draggedNode && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const centerX = rect.width / 2;
      const centerY = rect.height / 2;
      const graphX = (e.clientX - rect.left - centerX - pan.x) / zoom;
      const graphY = (e.clientY - rect.top - centerY - pan.y) / zoom;

      setCustomPositions((prev) => ({
        ...prev,
        [draggedNode]: { x: Math.round(graphX), y: Math.round(graphY) },
      }));
    } else if (isPanning) {
      setPan({
        x: e.clientX - panStart.x,
        y: e.clientY - panStart.y,
      });
    }
  };

  const handleMouseUp = () => {
    setDraggedNode(null);
    setIsPanning(false);
  };

  const handleWheel = (e) => {
    e.preventDefault();
    const zoomFactor = e.deltaY < 0 ? 1.08 : 0.92;
    setZoom((prev) => Math.min(Math.max(prev * zoomFactor, 0.45), 2.2));
  };

  const handleReset = () => {
    setCustomPositions({});
    setZoom(0.92);
    setPan({ x: 0, y: 0 });
    setSelectedNode(null);
    setHoveredNode(null);
  };

  return (
    <div className="relative w-full rounded-3xl overflow-hidden glass-panel border border-slate-800 bg-slate-950/85 shadow-2xl flex flex-col min-h-[640px]">
      {/* Top Header & Interactive Controls */}
      <div className="p-4 sm:p-5 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-3 bg-slate-900/60 backdrop-blur-md z-10">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse" />
            <h3 className="text-white font-extrabold text-base sm:text-lg tracking-tight">
              Circular Contract Knowledge Graph
            </h3>
            <span className="px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-400 border border-amber-500/20 text-[10px] font-bold">
              360° Radial Network
            </span>
          </div>
          <p className="text-slate-400 text-xs mt-0.5">
            Full 360° circular chord network showing contract categories, risk exposure, and compound liabilities.
          </p>
        </div>

        {/* Action Controls & Filter Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Label Display Mode */}
          <div className="inline-flex rounded-xl bg-slate-900 border border-slate-800 p-0.5">
            <button
              onClick={() => setLabelMode("all")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                labelMode === "all"
                  ? "bg-slate-700 text-amber-400 shadow-sm font-bold"
                  : "text-slate-400 hover:text-white"
              }`}
              title="Display all labels clearly"
            >
              All Labels
            </button>
            <button
              onClick={() => setLabelMode("smart")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                labelMode === "smart"
                  ? "bg-slate-700 text-amber-400 shadow-sm font-bold"
                  : "text-slate-400 hover:text-white"
              }`}
              title="Show compact labels with full detail on hover"
            >
              Compact Labels
            </button>
          </div>

          {/* Filtering buttons */}
          <div className="inline-flex rounded-xl bg-slate-900 border border-slate-800 p-0.5">
            {[
              { id: "all", label: "Full Network" },
              { id: "high", label: "High Risk Only" },
              { id: "compounds", label: "Compound Traps" },
            ].map((btn) => (
              <button
                key={btn.id}
                onClick={() => setFilterMode(btn.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  filterMode === btn.id
                    ? "bg-amber-500 text-slate-950 shadow-sm font-bold"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>

          {/* Zoom controls */}
          <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 rounded-xl p-0.5">
            <button
              onClick={() => setZoom((z) => Math.min(z + 0.15, 2.2))}
              title="Zoom In"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-300 hover:text-white hover:bg-slate-800 text-sm font-bold transition cursor-pointer"
            >
              +
            </button>
            <button
              onClick={() => setZoom((z) => Math.max(z - 0.15, 0.45))}
              title="Zoom Out"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-300 hover:text-white hover:bg-slate-800 text-sm font-bold transition cursor-pointer"
            >
              -
            </button>
            <button
              onClick={handleReset}
              title="Reset View & Node Layout"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-300 hover:text-white hover:bg-slate-800 text-xs font-semibold transition cursor-pointer"
            >
              ⟲
            </button>
          </div>
        </div>
      </div>

      {/* SVG Canvas Area */}
      <div
        ref={containerRef}
        onMouseDown={(e) => {
          setIsPanning(true);
          setPanStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
        }}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onWheel={handleWheel}
        className="relative flex-1 cursor-grab active:cursor-grabbing overflow-hidden min-h-[560px] select-none"
      >
        <svg
          width="100%"
          height="100%"
          className="absolute inset-0"
        >
          <defs>
            {/* Pulsating Filter for Compound Risk Edges */}
            <filter id="glow-compound" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="3.5" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
          </defs>

          {/* Root Centered Group: All graph coordinates are relative to (0, 0) */}
          <g
            transform={`translate(${dimensions.width / 2 + pan.x}, ${dimensions.height / 2 + pan.y}) scale(${zoom})`}
            style={{
              transition: draggedNode || isPanning ? "none" : "transform 0.15s ease-out",
            }}
          >
            {/* Elegant Concentric Orbit Guide Rings */}
            <circle r={160} fill="none" stroke="#334155" strokeWidth="1" strokeDasharray="4,6" opacity="0.45" pointerEvents="none" />
            <circle r={310} fill="none" stroke="#334155" strokeWidth="1" strokeDasharray="4,8" opacity="0.35" pointerEvents="none" />
            <circle r={435} fill="none" stroke="#334155" strokeWidth="1" strokeDasharray="4,10" opacity="0.22" pointerEvents="none" />

            {/* Render Graph Edges */}
            <g className="links">
              {displayedLinks.map((link) => {
                const srcNode = nodeMap.get(link.source);
                const tgtNode = nodeMap.get(link.target);
                if (!srcNode || !tgtNode) return null;

                const isCompound = link.compound;
                const isFocused = !focusNeighbors || focusNeighbors.linkIds.has(link.id);
                const linkOpacity = focusNeighbors ? (isFocused ? 0.95 : 0.05) : 0.65;

                // Interior Curved Chord for Compound Risks
                if (isCompound) {
                  const mx = (srcNode.x + tgtNode.x) / 2;
                  const my = (srcNode.y + tgtNode.y) / 2;
                  // Curve inward towards origin (0, 0) to form a true interior chord
                  const cx = mx * 0.42;
                  const cy = my * 0.42;
                  const pathD = `M ${srcNode.x} ${srcNode.y} Q ${cx} ${cy} ${tgtNode.x} ${tgtNode.y}`;

                  return (
                    <g key={link.id} opacity={linkOpacity} className="transition-opacity duration-200">
                      <path
                        d={pathD}
                        fill="none"
                        stroke="#ef4444"
                        strokeWidth={isFocused ? 3.2 : 2.2}
                        strokeDasharray="6,4"
                        filter="url(#glow-compound)"
                        className="animate-pulse"
                      />
                      {/* Floating Compound Risk Tag */}
                      {(isFocused && (hoveredNode || selectedNode)) && (
                        <g transform={`translate(${cx}, ${cy})`}>
                          <rect
                            x="-70"
                            y="-11"
                            width="140"
                            height="22"
                            rx="11"
                            fill="#450a0a"
                            stroke="#ef4444"
                            strokeWidth="1.2"
                            filter="drop-shadow(0 2px 8px rgba(0,0,0,0.85))"
                          />
                          <text
                            textAnchor="middle"
                            dy="3.5"
                            fill="#fecaca"
                            fontSize="9"
                            fontWeight="800"
                            className="uppercase tracking-wider select-none"
                          >
                            ⚡ Compound Trap
                          </text>
                        </g>
                      )}
                    </g>
                  );
                }

                // Standard Straight Edge
                return (
                  <line
                    key={link.id}
                    x1={srcNode.x}
                    y1={srcNode.y}
                    x2={tgtNode.x}
                    y2={tgtNode.y}
                    stroke={link.color}
                    strokeWidth={isFocused ? link.width * 1.3 : link.width}
                    strokeDasharray={link.dashed ? "4,4" : "none"}
                    opacity={linkOpacity}
                    className="transition-opacity duration-200"
                  />
                );
              })}
            </g>

            {/* Render Graph Nodes */}
            <g className="nodes">
              {displayedNodes.map((node) => {
                const isSelected = selectedNode?.id === node.id;
                const isHovered = hoveredNode === node.id;
                const isFocused = !focusNeighbors || focusNeighbors.nodeIds.has(node.id);
                const nodeOpacity = focusNeighbors ? (isFocused ? 1 : 0.2) : 1;

                const colorConfig =
                  node.type === "clause"
                    ? NODE_COLORS[node.riskLevel] || NODE_COLORS.Low
                    : NODE_COLORS[node.type] || NODE_COLORS.document;

                // Smart vs All Label Logic
                const shouldShowFullLabel =
                  labelMode === "all" ||
                  node.type !== "clause" ||
                  isSelected ||
                  isHovered ||
                  node.riskLevel === "High";

                const labelText = shouldShowFullLabel
                  ? node.label.length > 22
                    ? `${node.label.slice(0, 20)}…`
                    : node.label
                  : node.shortLabel || `Cl.`;

                return (
                  <g
                    key={node.id}
                    transform={`translate(${node.x}, ${node.y})`}
                    opacity={nodeOpacity}
                    onMouseDown={(e) => handleNodeMouseDown(e, node.id)}
                    onMouseEnter={() => setHoveredNode(node.id)}
                    onMouseLeave={() => setHoveredNode(null)}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedNode(node);
                    }}
                    className="cursor-pointer group transition-opacity duration-200"
                  >
                    {/* Outer Pulsing Aura for Selected, Hovered or High Risk Nodes */}
                    {(isSelected || isHovered || node.riskLevel === "High") && (
                      <circle
                        r={node.radius + 8}
                        fill="none"
                        stroke={colorConfig.border}
                        strokeWidth="2"
                        opacity="0.7"
                        className="animate-ping"
                      />
                    )}

                    {/* Main Node Circle */}
                    <circle
                      r={node.radius}
                      fill={colorConfig.bg}
                      stroke={isSelected || isHovered ? "#ffffff" : colorConfig.border}
                      strokeWidth={isSelected || isHovered ? 3.5 : 2}
                      filter="drop-shadow(0 4px 14px rgba(0,0,0,0.75))"
                      className="transition-transform duration-150 group-hover:scale-110"
                    />

                    {/* Inner Glyphs */}
                    <text
                      textAnchor="middle"
                      dy=".35em"
                      fill={colorConfig.text}
                      fontSize={node.radius * 0.52}
                      fontWeight="800"
                      pointerEvents="none"
                    >
                      {node.type === "document"
                        ? "DOC"
                        : node.type === "category"
                        ? node.label.charAt(0)
                        : node.type === "impact"
                        ? "⚡"
                        : node.riskLevel === "High"
                        ? "!"
                        : node.riskLevel === "Medium"
                        ? "▲"
                        : "✓"}
                    </text>

                    {/* Node Label Pill (Shields text from background edge lines) */}
                    <g transform={`translate(0, ${node.radius + 13})`} pointerEvents="none">
                      <rect
                        x={-(labelText.length * 3.6 + 9)}
                        y="-8.5"
                        width={labelText.length * 7.2 + 18}
                        height="18"
                        rx="9"
                        fill="#0b1120"
                        fillOpacity="0.9"
                        stroke={isHovered || isSelected ? colorConfig.border : "#334155"}
                        strokeWidth="1"
                        filter="drop-shadow(0 2px 5px rgba(0,0,0,0.8))"
                      />
                      <text
                        textAnchor="middle"
                        dy="3.5"
                        fill="#f8fafc"
                        fontSize="9.5"
                        fontWeight="700"
                      >
                        {labelText}
                      </text>
                    </g>

                    {/* Sublabel for Category and Impact Nodes */}
                    {node.sublabel && (node.type === "category" || node.type === "impact" || isHovered || isSelected) && (
                      <text
                        y={node.radius + 32}
                        textAnchor="middle"
                        fill="#94a3b8"
                        fontSize="9"
                        fontWeight="600"
                        pointerEvents="none"
                        className="drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]"
                      >
                        {node.sublabel}
                      </text>
                    )}
                  </g>
                );
              })}
            </g>
          </g>
        </svg>

        {/* Legend Overlay in Bottom Left */}
        <div className="absolute bottom-4 left-4 p-3.5 rounded-2xl bg-slate-900/90 backdrop-blur-md border border-slate-800 text-[11px] space-y-1.5 shadow-xl select-none z-10">
          <div className="font-bold text-slate-300 text-xs mb-1">Graph Legend</div>
          <div className="flex items-center gap-2">
            <span className="w-3.5 h-3.5 rounded-full bg-amber-500 shadow-sm" />
            <span className="text-slate-300 font-medium">Central Document</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3.5 h-3.5 rounded-full bg-sky-500 shadow-sm" />
            <span className="text-slate-300 font-medium">Inner Orbit: Categories</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3.5 h-3.5 rounded-full bg-purple-500 shadow-sm" />
            <span className="text-slate-300 font-medium">Outer Orbit: Impact Scores</span>
          </div>
          <div className="flex items-center gap-2 pt-1 border-t border-slate-800">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            <span className="text-slate-400">Low Risk</span>
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 ml-1" />
            <span className="text-slate-400">Med</span>
            <span className="w-2.5 h-2.5 rounded-full bg-red-500 ml-1" />
            <span className="text-slate-400">High</span>
          </div>
          <div className="flex items-center gap-2 pt-1">
            <span className="w-4 h-0.5 border-t-2 border-dashed border-red-500" />
            <span className="text-red-400 font-semibold">Compounds Risk Chord</span>
          </div>
        </div>

        {/* Slide-in Node Detail Drawer */}
        {selectedNode && (
          <div className="absolute top-4 right-4 w-80 sm:w-96 max-h-[85%] overflow-y-auto rounded-2xl bg-slate-900/95 backdrop-blur-xl border border-slate-700/80 p-5 shadow-2xl z-20 animate-in fade-in slide-in-from-right-4 duration-200">
            <div className="flex items-start justify-between gap-3 mb-3">
              <div>
                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
                  {selectedNode.type} Node
                </span>
                <h4 className="text-white font-extrabold text-base leading-snug">
                  {selectedNode.label}
                </h4>
              </div>
              <button
                onClick={() => setSelectedNode(null)}
                className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center text-xs font-bold transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Clause Node Details */}
            {selectedNode.type === "clause" && selectedNode.data && (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border ${riskBadgeClasses(
                      selectedNode.data.riskLevel
                    )}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${riskDotColor(selectedNode.data.riskLevel)}`} />
                    {selectedNode.data.riskLevel} Risk
                  </span>
                  <span className="text-xs text-slate-400 bg-slate-800 px-2 py-0.5 rounded-md border border-slate-700 font-medium">
                    {selectedNode.data.category}
                  </span>
                </div>

                <div>
                  <h5 className="text-xs font-bold text-amber-400 uppercase tracking-wider mb-1">
                    Plain-English Translation
                  </h5>
                  <p className="text-xs text-slate-300 leading-relaxed bg-slate-950/60 p-3 rounded-xl border border-slate-800">
                    {selectedNode.data.plainExplanation}
                  </p>
                </div>

                <div>
                  <h5 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Verbatim Document Language
                  </h5>
                  <blockquote className="text-[11px] text-slate-400 font-mono leading-relaxed bg-slate-950/80 p-3 rounded-xl border border-slate-800/80 italic max-h-36 overflow-y-auto">
                    "{selectedNode.data.originalText}"
                  </blockquote>
                </div>

                {onNegotiateClause && (
                  <button
                    onClick={() => onNegotiateClause(selectedNode.data)}
                    className="w-full mt-2 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 transition cursor-pointer"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3" />
                    </svg>
                    Draft Counter-Offer & Redline
                  </button>
                )}
              </div>
            )}

            {/* Impact Node Details */}
            {selectedNode.type === "impact" && (
              <div className="space-y-3">
                <div className="p-3 rounded-xl bg-purple-500/10 border border-purple-500/20">
                  <div className="text-xs text-purple-300 font-medium">Dimension Exposure Score</div>
                  <div className="text-2xl font-black text-white mt-0.5">{selectedNode.score} / 100</div>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  This impact dimension aggregates all contractual covenants affecting consumer liability, financial locks, or privacy rights under this agreement.
                </p>
              </div>
            )}

            {/* Document Node Details */}
            {selectedNode.type === "document" && (
              <div className="space-y-2 text-xs text-slate-300">
                <p>
                  <strong>Overall Agreement:</strong> {docType}
                </p>
                <p>
                  <strong>Total Extracted Clauses:</strong> {clauses.length}
                </p>
                <p className="text-slate-400 italic">
                  Drag any connected node to explore relationships, or click individual clauses to inspect verbatim terms and counter-proposals.
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default KnowledgeGraph;
