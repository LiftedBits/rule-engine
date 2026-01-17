import { useMemo, useCallback, useRef, useEffect, useState } from 'react';
import { Box, Paper, Typography, useTheme } from '@mui/material';
import type { TreeNode, NodeType } from '@rule-engine/shared';
import { TreeNodeBlock } from './TreeNodeBlock';
import { AddNodeDialog } from './AddNodeDialog';

// ============================================================================
// Types
// ============================================================================

export interface NodePosition {
  nodeId: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface TreeCanvasProps {
  nodes: Record<string, TreeNode>;
  rootNodeId: string | null;
  selectedNodeId: string | null;
  onNodeSelect: (nodeId: string) => void;
  onNodeAdd?: (parentId: string, type: NodeType, branch: 'true' | 'false' | 'next') => void;
  onNodeConnect?: (sourceId: string, targetId: string, branch: 'true' | 'false' | 'next') => void;
}

interface LayoutNode {
  nodeId: string;
  x: number;
  y: number;
  children: LayoutNode[];
  branch?: 'true' | 'false' | 'next';
}

interface Connection {
  fromId: string;
  toId: string;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  branch: 'true' | 'false' | 'next';
}

// ============================================================================
// Constants
// ============================================================================

const NODE_WIDTH = 180;
const NODE_HEIGHT = 120;
const HORIZONTAL_GAP = 60;
const VERTICAL_GAP = 80;

// ============================================================================
// Layout Computation Functions
// ============================================================================

/**
 * Recursively builds a layout tree structure from the node graph
 */
function computeLayout(
  nodes: Record<string, TreeNode>,
  rootNodeId: string,
  visited: Set<string> = new Set()
): LayoutNode | null {
  if (!rootNodeId || visited.has(rootNodeId)) {
    return null;
  }

  const node = nodes[rootNodeId];
  if (!node) {
    return null;
  }

  visited.add(rootNodeId);
  const children: LayoutNode[] = [];

  if (node.type === 'condition') {
    if (node.trueChildId) {
      const child = computeLayout(nodes, node.trueChildId, visited);
      if (child) {
        child.branch = 'true';
        children.push(child);
      }
    }
    if (node.falseChildId) {
      const child = computeLayout(nodes, node.falseChildId, visited);
      if (child) {
        child.branch = 'false';
        children.push(child);
      }
    }
  } else if (node.type === 'transformation' && node.nextNodeId) {
    const child = computeLayout(nodes, node.nextNodeId, visited);
    if (child) {
      child.branch = 'next';
      children.push(child);
    }
  }

  return { nodeId: rootNodeId, x: 0, y: 0, children };
}

/**
 * Assigns x/y positions to each node in the layout tree
 */
function assignPositions(
  layoutNode: LayoutNode,
  depth = 0,
  xOffset = 0
): { width: number; positions: NodePosition[] } {
  const positions: NodePosition[] = [];

  // Leaf node - position directly
  if (layoutNode.children.length === 0) {
    layoutNode.x = xOffset;
    layoutNode.y = depth * (NODE_HEIGHT + VERTICAL_GAP);
    positions.push({
      nodeId: layoutNode.nodeId,
      x: layoutNode.x,
      y: layoutNode.y,
      width: NODE_WIDTH,
      height: NODE_HEIGHT,
    });
    return { width: NODE_WIDTH, positions };
  }

  // Process children and accumulate their widths
  let totalWidth = 0;
  const childResults: { width: number; positions: NodePosition[] }[] = [];

  for (let i = 0; i < layoutNode.children.length; i++) {
    const gap = i > 0 ? HORIZONTAL_GAP : 0;
    const result = assignPositions(
      layoutNode.children[i],
      depth + 1,
      xOffset + totalWidth + gap
    );
    childResults.push(result);
    totalWidth += result.width + gap;
  }

  // Center parent above children
  const firstChildX = layoutNode.children[0].x;
  const lastChildX = layoutNode.children[layoutNode.children.length - 1].x;
  layoutNode.x = (firstChildX + lastChildX) / 2;
  layoutNode.y = depth * (NODE_HEIGHT + VERTICAL_GAP);

  positions.push({
    nodeId: layoutNode.nodeId,
    x: layoutNode.x,
    y: layoutNode.y,
    width: NODE_WIDTH,
    height: NODE_HEIGHT,
  });

  // Collect all child positions
  for (const result of childResults) {
    positions.push(...result.positions);
  }

  return { width: Math.max(NODE_WIDTH, totalWidth), positions };
}

/**
 * Computes connection lines between parent and child nodes
 */
function computeConnections(
  layoutNode: LayoutNode,
  positionMap: Map<string, NodePosition>
): Connection[] {
  const connections: Connection[] = [];
  const fromPos = positionMap.get(layoutNode.nodeId);

  if (!fromPos) {
    return connections;
  }

  for (const child of layoutNode.children) {
    const toPos = positionMap.get(child.nodeId);

    if (toPos && child.branch) {
      connections.push({
        fromId: layoutNode.nodeId,
        toId: child.nodeId,
        fromX: fromPos.x + NODE_WIDTH / 2,
        fromY: fromPos.y + NODE_HEIGHT,
        toX: toPos.x + NODE_WIDTH / 2,
        toY: toPos.y,
        branch: child.branch,
      });
    }

    // Recursively get child connections
    connections.push(...computeConnections(child, positionMap));
  }

  return connections;
}

// ============================================================================
// Component
// ============================================================================

export function TreeCanvas({
  nodes,
  rootNodeId,
  selectedNodeId,
  onNodeSelect,
  onNodeAdd,
  onNodeConnect,
}: TreeCanvasProps) {
  const theme = useTheme();
  const containerRef = useRef<HTMLDivElement>(null);

  // Canvas dimensions
  const [canvasSize, setCanvasSize] = useState({ width: 800, height: 600 });

  // Add node dialog state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogParentId, setDialogParentId] = useState('');
  const [dialogBranch, setDialogBranch] = useState<'true' | 'false' | 'next'>('next');

  // Compute layout positions and connections
  const { positions, connections } = useMemo(() => {
    if (!rootNodeId || Object.keys(nodes).length === 0) {
      return { positions: [], connections: [] };
    }

    const layoutRoot = computeLayout(nodes, rootNodeId);
    if (!layoutRoot) {
      return { positions: [], connections: [] };
    }

    const { positions } = assignPositions(layoutRoot, 0, 50);

    // Build position map for connection computation
    const positionMap = new Map<string, NodePosition>();
    for (const pos of positions) {
      positionMap.set(pos.nodeId, pos);
    }

    return {
      positions,
      connections: computeConnections(layoutRoot, positionMap),
    };
  }, [nodes, rootNodeId]);

  // Update canvas size based on node positions
  useEffect(() => {
    if (positions.length === 0) return;

    const maxX = Math.max(...positions.map((p) => p.x + p.width));
    const maxY = Math.max(...positions.map((p) => p.y + p.height));

    setCanvasSize({
      width: Math.max(800, maxX + 100),
      height: Math.max(600, maxY + 100),
    });
  }, [positions]);

  // Dialog handlers
  const handleOpenAddDialog = useCallback(
    (parentId: string, branch: 'true' | 'false' | 'next') => {
      setDialogParentId(parentId);
      setDialogBranch(branch);
      setDialogOpen(true);
    },
    []
  );

  const handleAddNewNode = useCallback(
    (type: NodeType) => {
      if (onNodeAdd) {
        onNodeAdd(dialogParentId, type, dialogBranch);
      }
      setDialogOpen(false);
    },
    [onNodeAdd, dialogParentId, dialogBranch]
  );

  const handleConnectExisting = useCallback(
    (targetNodeId: string) => {
      if (onNodeConnect) {
        onNodeConnect(dialogParentId, targetNodeId, dialogBranch);
      }
      setDialogOpen(false);
    },
    [onNodeConnect, dialogParentId, dialogBranch]
  );

  // Get color for branch type
  const getBranchColor = useCallback(
    (branch: 'true' | 'false' | 'next') => {
      switch (branch) {
        case 'true':
          return theme.palette.success.main;
        case 'false':
          return theme.palette.error.main;
        default:
          return theme.palette.secondary.main;
      }
    },
    [theme]
  );

  // List of existing nodes for the dialog
  const existingNodesList = useMemo(() => Object.values(nodes), [nodes]);

  // Empty state
  if (!rootNodeId || Object.keys(nodes).length === 0) {
    return (
      <Paper
        sx={{
          p: 4,
          textAlign: 'center',
          bgcolor: 'background.default',
          minHeight: 400,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Typography color="text.secondary">
          No decision tree configured. Add a root node to get started.
        </Typography>
      </Paper>
    );
  }

  return (
    <>
      {/* Canvas container */}
      <Box
        ref={containerRef}
        sx={{
          width: '100%',
          height: '100%',
          overflow: 'auto',
          bgcolor: 'background.default',
          position: 'relative',
          padding: 2
        }}
      >
        <Box
          sx={{
            position: 'relative',
            width: canvasSize.width,
            height: canvasSize.height,
            minWidth: '100%',
            minHeight: '100%',
          }}
        >
          {/* SVG layer for connections */}
          <svg
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: '100%',
              pointerEvents: 'none',
            }}
          >
            {/* Arrow markers */}
            <defs>
              <marker
                id="arrow-true"
                markerWidth="10"
                markerHeight="10"
                refX="9"
                refY="3"
                orient="auto"
                markerUnits="strokeWidth"
              >
                <path d="M0,0 L0,6 L9,3 z" fill={theme.palette.success.main} />
              </marker>
              <marker
                id="arrow-false"
                markerWidth="10"
                markerHeight="10"
                refX="9"
                refY="3"
                orient="auto"
                markerUnits="strokeWidth"
              >
                <path d="M0,0 L0,6 L9,3 z" fill={theme.palette.error.main} />
              </marker>
              <marker
                id="arrow-next"
                markerWidth="10"
                markerHeight="10"
                refX="9"
                refY="3"
                orient="auto"
                markerUnits="strokeWidth"
              >
                <path d="M0,0 L0,6 L9,3 z" fill={theme.palette.secondary.main} />
              </marker>
            </defs>

            {/* Connection lines */}
            {connections.map((conn, index) => {
              const color = getBranchColor(conn.branch);
              const midY = (conn.fromY + conn.toY) / 2;
              const labelOffset = conn.branch === 'true' ? -20 : conn.branch === 'false' ? 20 : 0;
              const label = conn.branch === 'true' ? 'T' : conn.branch === 'false' ? 'F' : '→';

              return (
                <g key={`${conn.fromId}-${conn.toId}-${index}`}>
                  <path
                    d={`M ${conn.fromX} ${conn.fromY} C ${conn.fromX} ${midY}, ${conn.toX} ${midY}, ${conn.toX} ${conn.toY}`}
                    fill="none"
                    stroke={color}
                    strokeWidth={2}
                    markerEnd={`url(#arrow-${conn.branch})`}
                  />
                  <text
                    x={(conn.fromX + conn.toX) / 2 + labelOffset}
                    y={midY}
                    fill={color}
                    fontSize={12}
                    fontWeight="bold"
                    textAnchor="middle"
                  >
                    {label}
                  </text>
                </g>
              );
            })}
          </svg>

          {/* Node blocks */}
          {positions.map((pos) => {
            const node = nodes[pos.nodeId];
            if (!node) return null;

            return (
              <Box
                key={pos.nodeId}
                sx={{
                  position: 'absolute',
                  left: pos.x,
                  top: pos.y,
                }}
              >
                <TreeNodeBlock
                  node={node}
                  isSelected={selectedNodeId === pos.nodeId}
                  isRoot={pos.nodeId === rootNodeId}
                  onClick={() => onNodeSelect(pos.nodeId)}
                  onAddChild={
                    onNodeAdd || onNodeConnect
                      ? (branch) => handleOpenAddDialog(pos.nodeId, branch)
                      : undefined
                  }
                />
              </Box>
            );
          })}
        </Box>
      </Box>

      {/* Add node dialog */}
      <AddNodeDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onAddNew={handleAddNewNode}
        onConnectExisting={handleConnectExisting}
        existingNodes={existingNodesList}
        branch={dialogBranch}
        parentNodeId={dialogParentId}
      />
    </>
  );
}

export default TreeCanvas;
