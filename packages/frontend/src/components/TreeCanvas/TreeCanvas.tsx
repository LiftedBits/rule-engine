import { useMemo, useCallback, useRef, useEffect, useState } from 'react';
import { Box, Paper, Typography, useTheme } from '@mui/material';
import type { TreeNode, NodeType } from '@rule-engine/shared';
import { TreeNodeBlock } from './TreeNodeBlock';
import { AddNodeDialog } from './AddNodeDialog';

export interface NodePosition { nodeId: string; x: number; y: number; width: number; height: number; }

export interface TreeCanvasProps {
  nodes: Record<string, TreeNode>;
  rootNodeId: string | null;
  selectedNodeId: string | null;
  onNodeSelect: (nodeId: string) => void;
  onNodeAdd?: (parentId: string, type: NodeType, branch: 'true' | 'false' | 'next') => void;
  onNodeConnect?: (sourceId: string, targetId: string, branch: 'true' | 'false' | 'next') => void;
}

const NODE_WIDTH = 180, NODE_HEIGHT = 120, HORIZONTAL_GAP = 60, VERTICAL_GAP = 80;

interface LayoutNode { nodeId: string; x: number; y: number; children: LayoutNode[]; branch?: 'true' | 'false' | 'next'; }

function computeLayout(nodes: Record<string, TreeNode>, rootNodeId: string, visited: Set<string> = new Set()): LayoutNode | null {
  if (!rootNodeId || visited.has(rootNodeId)) return null;
  const node = nodes[rootNodeId];
  if (!node) return null;
  visited.add(rootNodeId);
  const children: LayoutNode[] = [];
  if (node.type === 'condition') {
    if (node.trueChildId) { const c = computeLayout(nodes, node.trueChildId, visited); if (c) { c.branch = 'true'; children.push(c); } }
    if (node.falseChildId) { const c = computeLayout(nodes, node.falseChildId, visited); if (c) { c.branch = 'false'; children.push(c); } }
  } else if (node.type === 'transformation' && node.nextNodeId) {
    const c = computeLayout(nodes, node.nextNodeId, visited); if (c) { c.branch = 'next'; children.push(c); }
  }
  return { nodeId: rootNodeId, x: 0, y: 0, children };
}

function assignPositions(ln: LayoutNode, depth = 0, xOffset = 0): { width: number; positions: NodePosition[] } {
  const positions: NodePosition[] = [];
  if (ln.children.length === 0) {
    ln.x = xOffset; ln.y = depth * (NODE_HEIGHT + VERTICAL_GAP);
    positions.push({ nodeId: ln.nodeId, x: ln.x, y: ln.y, width: NODE_WIDTH, height: NODE_HEIGHT });
    return { width: NODE_WIDTH, positions };
  }
  let tw = 0; const cr: { width: number; positions: NodePosition[] }[] = [];
  for (let i = 0; i < ln.children.length; i++) { const r = assignPositions(ln.children[i], depth + 1, xOffset + tw + (i > 0 ? HORIZONTAL_GAP : 0)); cr.push(r); tw += r.width + (i > 0 ? HORIZONTAL_GAP : 0); }
  ln.x = (ln.children[0].x + ln.children[ln.children.length - 1].x) / 2; ln.y = depth * (NODE_HEIGHT + VERTICAL_GAP);
  positions.push({ nodeId: ln.nodeId, x: ln.x, y: ln.y, width: NODE_WIDTH, height: NODE_HEIGHT });
  for (const r of cr) positions.push(...r.positions);
  return { width: Math.max(NODE_WIDTH, tw), positions };
}

interface Connection { fromId: string; toId: string; fromX: number; fromY: number; toX: number; toY: number; branch: 'true' | 'false' | 'next'; }

function computeConnections(ln: LayoutNode, pm: Map<string, NodePosition>): Connection[] {
  const conns: Connection[] = []; const fp = pm.get(ln.nodeId); if (!fp) return conns;
  for (const c of ln.children) { const tp = pm.get(c.nodeId); if (tp && c.branch) conns.push({ fromId: ln.nodeId, toId: c.nodeId, fromX: fp.x + NODE_WIDTH / 2, fromY: fp.y + NODE_HEIGHT, toX: tp.x + NODE_WIDTH / 2, toY: tp.y, branch: c.branch }); conns.push(...computeConnections(c, pm)); }
  return conns;
}

export function TreeCanvas({ nodes, rootNodeId, selectedNodeId, onNodeSelect, onNodeAdd, onNodeConnect }: TreeCanvasProps) {
  const theme = useTheme(); const containerRef = useRef<HTMLDivElement>(null);
  const [canvasSize, setCanvasSize] = useState({ width: 800, height: 600 });
  const [dialogOpen, setDialogOpen] = useState(false); const [dialogParentId, setDialogParentId] = useState(''); const [dialogBranch, setDialogBranch] = useState<'true' | 'false' | 'next'>('next');
  const { positions, connections } = useMemo(() => { if (!rootNodeId || Object.keys(nodes).length === 0) return { positions: [], connections: [] }; const lr = computeLayout(nodes, rootNodeId); if (!lr) return { positions: [], connections: [] }; const { positions } = assignPositions(lr, 0, 50); const pm = new Map<string, NodePosition>(); for (const p of positions) pm.set(p.nodeId, p); return { positions, connections: computeConnections(lr, pm) }; }, [nodes, rootNodeId]);
  useEffect(() => { if (positions.length === 0) return; setCanvasSize({ width: Math.max(800, Math.max(...positions.map(p => p.x + p.width)) + 100), height: Math.max(600, Math.max(...positions.map(p => p.y + p.height)) + 100) }); }, [positions]);
  const handleOpenAddDialog = useCallback((parentId: string, branch: 'true' | 'false' | 'next') => { setDialogParentId(parentId); setDialogBranch(branch); setDialogOpen(true); }, []);
  const handleAddNewNode = useCallback((type: NodeType) => { if (onNodeAdd) onNodeAdd(dialogParentId, type, dialogBranch); setDialogOpen(false); }, [onNodeAdd, dialogParentId, dialogBranch]);
  const handleConnectExisting = useCallback((targetNodeId: string) => { if (onNodeConnect) onNodeConnect(dialogParentId, targetNodeId, dialogBranch); setDialogOpen(false); }, [onNodeConnect, dialogParentId, dialogBranch]);
  const getBranchColor = useCallback((b: 'true' | 'false' | 'next') => b === 'true' ? theme.palette.success.main : b === 'false' ? theme.palette.error.main : theme.palette.secondary.main, [theme]);
  const existingNodesList = useMemo(() => Object.values(nodes), [nodes]);
  if (!rootNodeId || Object.keys(nodes).length === 0) return <Paper sx={{ p: 4, textAlign: 'center', bgcolor: 'background.default', minHeight: 400, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Typography color="text.secondary">No decision tree configured. Add a root node to get started.</Typography></Paper>;
  return (<><Box ref={containerRef} sx={{ width: '100%', height: '100%', overflow: 'auto', bgcolor: 'background.default', position: 'relative' }}><Box sx={{ position: 'relative', width: canvasSize.width, height: canvasSize.height, minWidth: '100%', minHeight: '100%' }}><svg style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', pointerEvents: 'none' }}><defs><marker id="arrow-true" markerWidth="10" markerHeight="10" refX="9" refY="3" orient="auto" markerUnits="strokeWidth"><path d="M0,0 L0,6 L9,3 z" fill={theme.palette.success.main} /></marker><marker id="arrow-false" markerWidth="10" markerHeight="10" refX="9" refY="3" orient="auto" markerUnits="strokeWidth"><path d="M0,0 L0,6 L9,3 z" fill={theme.palette.error.main} /></marker><marker id="arrow-next" markerWidth="10" markerHeight="10" refX="9" refY="3" orient="auto" markerUnits="strokeWidth"><path d="M0,0 L0,6 L9,3 z" fill={theme.palette.secondary.main} /></marker></defs>{connections.map((c, i) => { const col = getBranchColor(c.branch); const my = (c.fromY + c.toY) / 2; return (<g key={`${c.fromId}-${c.toId}-${i}`}><path d={`M ${c.fromX} ${c.fromY} C ${c.fromX} ${my}, ${c.toX} ${my}, ${c.toX} ${c.toY}`} fill="none" stroke={col} strokeWidth={2} markerEnd={`url(#arrow-${c.branch})`} /><text x={(c.fromX + c.toX) / 2 + (c.branch === 'true' ? -20 : c.branch === 'false' ? 20 : 0)} y={my} fill={col} fontSize={12} fontWeight="bold" textAnchor="middle">{c.branch === 'true' ? 'T' : c.branch === 'false' ? 'F' : '→'}</text></g>); })}</svg>{positions.map((p) => { const n = nodes[p.nodeId]; if (!n) return null; return (<Box key={p.nodeId} sx={{ position: 'absolute', left: p.x, top: p.y }}><TreeNodeBlock node={n} isSelected={selectedNodeId === p.nodeId} isRoot={p.nodeId === rootNodeId} onClick={() => onNodeSelect(p.nodeId)} onAddChild={(onNodeAdd || onNodeConnect) ? (b) => handleOpenAddDialog(p.nodeId, b) : undefined} /></Box>); })}</Box></Box><AddNodeDialog open={dialogOpen} onClose={() => setDialogOpen(false)} onAddNew={handleAddNewNode} onConnectExisting={handleConnectExisting} existingNodes={existingNodesList} branch={dialogBranch} parentNodeId={dialogParentId} /></>);
}

export default TreeCanvas;
