import React, { useRef, useState } from "react";
import { motion } from "framer-motion";
import { flushSync } from "react-dom";
import { useToast } from "@/context/ToastContext";

import { Button } from "@/components/ui/button";
import {
  ArrowRight,
  Database,
  Mail,
  Plus,
  Settings,
  Webhook,
  Zap,
} from "lucide-react";

// Constants
const NODE_WIDTH = 200;
const NODE_HEIGHT = 100;

const nodeTemplates = [
  {
    type: "trigger",
    title: "Client Action",
    description: "User submits chat or completes quiz",
    icon: Webhook,
    color: "emerald",
  },
  {
    type: "action",
    title: "Audit DB Query",
    description: "Fetch XP history and verify integrity",
    icon: Database,
    color: "blue",
  },
  {
    type: "condition",
    title: "Rate Limit / Spam",
    description: "Validate anti-spam thresholds",
    icon: Settings,
    color: "amber",
  },
  {
    type: "action",
    title: "Worker Cleanup",
    description: "Execute GC worker for chatroom prune",
    icon: Zap,
    color: "purple",
  },
  {
    type: "action",
    title: "Award User XP",
    description: "Update streak counter and user rank",
    icon: Mail,
    color: "indigo",
  },
];

const initialNodes = [
  {
    id: "node-1",
    type: "trigger",
    title: "Client Action",
    description: "User submits chat or completes quiz",
    icon: Webhook,
    color: "emerald",
    position: { x: 50, y: 100 },
  },
  {
    id: "node-2",
    type: "action",
    title: "Audit DB Query",
    description: "Fetch XP history and verify integrity",
    icon: Database,
    color: "blue",
    position: { x: 300, y: 100 },
  },
  {
    id: "node-3",
    type: "condition",
    title: "Rate Limit / Spam",
    description: "Validate anti-spam thresholds",
    icon: Settings,
    color: "amber",
    position: { x: 550, y: 100 },
  },
];

const initialConnections = [
  { from: "node-1", to: "node-2" },
  { from: "node-2", to: "node-3" },
];

const colorClasses = {
  emerald: "border-emerald-500/30 bg-emerald-500/5 text-emerald-400",
  blue: "border-blue-500/30 bg-blue-500/5 text-blue-400",
  amber: "border-amber-500/30 bg-amber-500/5 text-amber-400",
  purple: "border-purple-500/30 bg-purple-500/5 text-purple-400",
  indigo: "border-indigo-500/30 bg-indigo-500/5 text-indigo-400",
};

// Connection Line Component
function WorkflowConnectionLine({ from, to, nodes }) {
  const fromNode = nodes.find((n) => n.id === from);
  const toNode = nodes.find((n) => n.id === to);
  if (!fromNode || !toNode) return null;

  const startX = fromNode.position.x + NODE_WIDTH;
  const startY = fromNode.position.y + NODE_HEIGHT / 2;
  const endX = toNode.position.x;
  const endY = toNode.position.y + NODE_HEIGHT / 2;

  const cp1X = startX + (endX - startX) * 0.5;
  const cp2X = endX - (endX - startX) * 0.5;

  const path = `M${startX},${startY} C${cp1X},${startY} ${cp2X},${endY} ${endX},${endY}`;

  return (
    <path
      d={path}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeDasharray="8,6"
      strokeLinecap="round"
      opacity={0.35}
      className="text-white/40"
    />
  );
}

// Main Component
export function N8nWorkflowBlock() {
  const { showSuccess } = useToast();
  const [nodes, setNodes] = useState(initialNodes);
  const [connections, setConnections] = useState(initialConnections);
  const canvasRef = useRef(null);
  const dragStartPosition = useRef(null);
  const [draggingNodeId, setDraggingNodeId] = useState(null);
  const [isActive, setIsActive] = useState(true);

  const handleRunDiagnostics = () => {
    showSuccess("Running system diagnostics...");
    setTimeout(() => {
      showSuccess("All automated pipelines online. Appwrite latency: 14ms");
    }, 1200);
  };
  
  const [contentSize, setContentSize] = useState(() => {
    const maxX = Math.max(...initialNodes.map((n) => n.position.x + NODE_WIDTH));
    const maxY = Math.max(...initialNodes.map((n) => n.position.y + NODE_HEIGHT));
    return { width: maxX + 50, height: maxY + 50 };
  });

  // Drag Handlers
  const handleDragStart = (nodeId) => {
    setDraggingNodeId(nodeId);
    const node = nodes.find((n) => n.id === nodeId);
    if (node) {
      dragStartPosition.current = { x: node.position.x, y: node.position.y };
    }
  };

  const handleDrag = (nodeId, info) => {
    if (draggingNodeId !== nodeId || !dragStartPosition.current) return;
    const { offset } = info;
    const newX = dragStartPosition.current.x + offset.x;
    const newY = dragStartPosition.current.y + offset.y;

    const constrainedX = Math.max(0, newX);
    const constrainedY = Math.max(0, newY);

    flushSync(() => {
      setNodes((prev) =>
        prev.map((node) =>
          node.id === nodeId
            ? { ...node, position: { x: constrainedX, y: constrainedY } }
            : node
        )
      );
    });

    setContentSize((prev) => ({
      width: Math.max(prev.width, constrainedX + NODE_WIDTH + 50),
      height: Math.max(prev.height, constrainedY + NODE_HEIGHT + 50),
    }));
  };

  const handleDragEnd = () => {
    setDraggingNodeId(null);
    dragStartPosition.current = null;
  };

  // Add Node Handler
  const addNode = () => {
    const template = nodeTemplates[Math.floor(Math.random() * nodeTemplates.length)];
    const lastNode = nodes[nodes.length - 1];
    const newPosition = lastNode
      ? { x: lastNode.position.x + 250, y: lastNode.position.y }
      : { x: 50, y: 100 };

    const newNode = {
      id: `node-${Date.now()}`,
      ...template,
      position: newPosition,
    };

    flushSync(() => {
      setNodes((prev) => [...prev, newNode]);
      if (lastNode) {
        setConnections((prev) => [...prev, { from: lastNode.id, to: newNode.id }]);
      }
    });

    setContentSize((prev) => ({
      width: Math.max(prev.width, newPosition.x + NODE_WIDTH + 50),
      height: Math.max(prev.height, newPosition.y + NODE_HEIGHT + 50),
    }));

    // Scroll to new node
    const canvas = canvasRef.current;
    if (canvas) {
      canvas.scrollTo({
        left: newPosition.x + NODE_WIDTH - canvas.clientWidth + 100,
        behavior: "smooth",
      });
    }
  };

  return (
    <div className="relative w-full overflow-hidden rounded-2xl border border-white/5 bg-white/[0.015] backdrop-blur p-4 sm:p-6">
      {/* Header */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 select-none">
          <span
            onClick={() => setIsActive(!isActive)}
            className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-[0.25em] cursor-pointer transition-all duration-200 ${
              isActive
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20"
                : "border-red-500/40 bg-red-500/10 text-red-500 hover:bg-red-500/20"
            }`}
            title="Click to toggle status"
          >
            {isActive ? "Active" : "Paused"}
          </span>
          <span
            onClick={handleRunDiagnostics}
            className="text-xs sm:text-sm uppercase tracking-[0.25em] text-white/50 hover:text-white/80 cursor-pointer transition-colors font-mono"
            title="Click to run diagnostics"
          >
            System Automation Pipelines
          </span>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={addNode}
          className="h-8 gap-2 rounded-lg text-xs uppercase tracking-[0.2em] border-white/10 hover:bg-white/5 text-white/70 hover:text-white"
          aria-label="Add new node"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Add Node</span>
        </Button>
      </div>

      {/* Canvas */}
      <div
        ref={canvasRef}
        className={`relative h-[300px] w-full overflow-auto rounded-xl border border-white/5 bg-black/45 sm:h-[400px] transition-all duration-300 ${
          !isActive ? "opacity-40 saturate-50 pointer-events-none" : ""
        }`}
        style={{ minHeight: "300px" }}
        role="region"
        aria-label="Workflow canvas"
        tabIndex={0}
      >
        {/* Content Wrapper */}
        <div
          className="relative"
          style={{
            minWidth: contentSize.width,
            minHeight: contentSize.height,
          }}
        >
          {/* SVG Connections */}
          <svg
            className="absolute top-0 left-0 pointer-events-none"
            width={contentSize.width}
            height={contentSize.height}
            style={{ overflow: "visible" }}
            aria-hidden="true"
          >
            {connections.map((c) => (
              <WorkflowConnectionLine
                key={`${c.from}-${c.to}`}
                from={c.from}
                to={c.to}
                nodes={nodes}
              />
            ))}
          </svg>

          {/* Nodes */}
          {nodes.map((node) => {
            const Icon = node.icon;
            const isDragging = draggingNodeId === node.id;

            return (
              <motion.div
                key={node.id}
                drag
                dragMomentum={false}
                dragConstraints={{
                  left: 0,
                  top: 0,
                  right: 100000,
                  bottom: 100000,
                }}
                onDragStart={() => handleDragStart(node.id)}
                onDrag={(_, info) => handleDrag(node.id, info)}
                onDragEnd={handleDragEnd}
                style={{
                  x: node.position.x,
                  y: node.position.y,
                  width: NODE_WIDTH,
                  transformOrigin: "0 0",
                }}
                className="absolute cursor-grab"
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.2 }}
                whileHover={{ scale: 1.02 }}
                whileDrag={{ scale: 1.05, zIndex: 50, cursor: "grabbing" }}
                aria-grabbed={isDragging}
              >
                <div
                  className={`group/node relative w-full overflow-hidden rounded-xl border ${colorClasses[node.color]} bg-black/60 p-3 backdrop-blur transition-all hover:shadow-lg ${isDragging ? "shadow-xl ring-2 ring-[#E8B84B]/50" : ""}`}
                  role="article"
                  aria-label={`${node.type} node: ${node.title}`}
                >
                  <div className="absolute inset-0 bg-gradient-to-br from-white/[0.02] via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover/node:opacity-100" />

                  <div className="relative space-y-2">
                    <div className="flex items-center gap-2">
                      <div
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${colorClasses[node.color]} bg-black/80 backdrop-blur`}
                        aria-hidden="true"
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="mb-0.5 inline-block rounded-full border border-white/5 bg-white/5 px-1.5 py-0 text-[8px] uppercase tracking-[0.15em] text-white/50 font-mono">
                          {node.type}
                        </span>
                        <h3 className="truncate text-xs font-semibold tracking-tight text-white font-sans">
                          {node.title}
                        </h3>
                      </div>
                    </div>
                    <p className="line-clamp-2 text-[10px] leading-relaxed text-white/40 font-light font-sans">
                      {node.description}
                    </p>
                    <div className="flex items-center gap-1.5 text-[9px] text-white/30">
                      <ArrowRight className="h-2.5 w-2.5" aria-hidden="true" />
                      <span className="uppercase tracking-[0.15em] font-mono">
                        Connected
                      </span>
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Footer Stats */}
      <div
        className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/5 bg-white/[0.01] px-4 py-2.5 backdrop-blur-sm"
        role="status"
        aria-live="polite"
      >
        <div className="flex flex-wrap items-center gap-4 text-xs text-white/50 font-mono">
          <div className="flex items-center gap-2">
            <div
              className="h-1.5 w-1.5 rounded-full bg-emerald-500"
              aria-hidden="true"
            />
            <span className="uppercase tracking-[0.15em]">
              {nodes.length} {nodes.length === 1 ? "Node" : "Nodes"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div
              className="h-1.5 w-1.5 rounded-full bg-[#E8B84B]"
              aria-hidden="true"
            />
            <span className="uppercase tracking-[0.15em]">
              {connections.length}{" "}
              {connections.length === 1 ? "Connection" : "Connections"}
            </span>
          </div>
        </div>
        <p className="text-[9px] uppercase tracking-[0.2em] text-white/30 font-mono">
          Drag nodes to reposition
        </p>
      </div>
    </div>
  );
}
