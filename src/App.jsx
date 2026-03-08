import React, { useState, useEffect, useCallback, useRef } from 'react';
import axios from 'axios';
import { 
  Play, 
  RotateCcw, 
  Map as MapIcon, 
  Info, 
  MousePointer2,
  Trophy,
  Zap,
  Grid3X3,
  Dices,
  Layers,
  Flag,
  Navigation,
  Eye,
  Eraser,
  BarChart3,
  Waves,
  LayoutGrid
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';
const ANIMATION_SPEED_FACTOR = 85; // Fixed high performance speed

const App = () => {
  const [gridSize, setGridSize] = useState({ rows: 15, cols: 25 });
  const [grid, setGrid] = useState([]);
  const [startPos, setStartPos] = useState(null);
  const [goalPos, setGoalPos] = useState(null);
  const [animatedPath, setAnimatedPath] = useState([]);
  const [animatedVisited, setAnimatedVisited] = useState([]);
  const [mode, setMode] = useState('obstacle');
  const [isFinding, setIsFinding] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const [allowDiagonal, setAllowDiagonal] = useState(true);
  const [status, setStatus] = useState('Configure your map and run the visualization.');
  const [stats, setStats] = useState({ length: 0, steps: 0, explored: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [isDragEraser, setIsDragEraser] = useState(false);
  
  const timerRef = useRef(null);

  // Initialize grid
  useEffect(() => {
    const newGrid = Array(gridSize.rows).fill(0).map(() => Array(gridSize.cols).fill(0));
    setGrid(newGrid);
    resetVis();
  }, [gridSize]);

  const resetVis = () => {
    setAnimatedPath([]);
    setAnimatedVisited([]);
    setStats({ length: 0, steps: 0, explored: 0 });
    if (timerRef.current) clearInterval(timerRef.current);
    setIsAnimating(false);
  };

  const updateCell = (r, c, forceMode = null) => {
    const activeMode = forceMode || mode;
    const newGrid = [...grid.map(row => [...row])];
    
    if (activeMode === 'start') {
      if (startPos) newGrid[startPos[0]][startPos[1]] = 0;
      setStartPos([r, c]);
      newGrid[r][c] = 0;
    } else if (activeMode === 'goal') {
      if (goalPos) newGrid[goalPos[0]][goalPos[1]] = 0;
      setGoalPos([r, c]);
      newGrid[r][c] = 0;
    } else if (activeMode === 'obstacle') {
      if ((startPos && startPos[0] === r && startPos[1] === c) || 
          (goalPos && goalPos[0] === r && goalPos[1] === c)) return;
      newGrid[r][c] = 1;
    } else if (activeMode === 'eraser') {
      newGrid[r][c] = 0;
    }

    setGrid(newGrid);
    resetVis();
  };

  const handleMouseDown = (r, c) => {
    if (isFinding || isAnimating) return;
    setIsDragging(true);
    const startAsEraser = mode === 'eraser' || (mode === 'obstacle' && grid[r][c] === 1);
    setIsDragEraser(startAsEraser);
    updateCell(r, c, startAsEraser ? 'eraser' : mode === 'start' ? 'start' : mode === 'goal' ? 'goal' : 'obstacle');
  };

  const handleMouseEnter = (r, c) => {
    if (isDragging && !isFinding && !isAnimating) {
      updateCell(r, c, isDragEraser ? 'eraser' : mode === 'obstacle' ? 'obstacle' : null);
    }
  };

  const handleMouseUp = () => setIsDragging(false);

  useEffect(() => {
    window.addEventListener('mouseup', handleMouseUp);
    return () => window.removeEventListener('mouseup', handleMouseUp);
  }, []);

  const animateResult = (fullPath, visitedNodes) => {
    setIsAnimating(true);
    let vIdx = 0;
    let pIdx = 0;
    
    if (timerRef.current) clearInterval(timerRef.current);
    
    // Phase 1: Exploration
    timerRef.current = setInterval(() => {
      if (vIdx <= visitedNodes.length) {
        setAnimatedVisited(visitedNodes.slice(0, vIdx));
        setStats(prev => ({ ...prev, explored: vIdx }));
        vIdx += Math.floor(ANIMATION_SPEED_FACTOR / 10) + 1; 
      } else {
        clearInterval(timerRef.current);
        
        // Phase 2: Path Tracer
        const pathInterval = 150 - (ANIMATION_SPEED_FACTOR * 0.8);
        timerRef.current = setInterval(() => {
          if (pIdx <= fullPath.length) {
            setAnimatedPath(fullPath.slice(0, pIdx));
            pIdx++;
          } else {
            clearInterval(timerRef.current);
            setIsAnimating(false);
            setStatus(`Path traced! Distance: ${fullPath.length} nodes. Verified by A* AI.`);
          }
        }, Math.max(20, pathInterval));
      }
    }, Math.max(1, 25 - (ANIMATION_SPEED_FACTOR / 10)));
  };

  const findPath = async () => {
    if (!startPos || !goalPos) {
      setStatus('Please set both start and goal targets.');
      return;
    }

    setIsFinding(true);
    resetVis();
    setStatus('A* Engine calculating optimal trajectory...');
    
    try {
      const resp = await axios.post(`${API_BASE_URL}/find-path`, {
        grid, start: startPos, goal: goalPos, allowDiagonal
      });
      const { path: resultPath, visited: resultVisited } = resp.data;
      if (resultPath) {
        setStats({ length: resultPath.length, steps: resultPath.length - 1, explored: 0 });
        animateResult(resultPath, resultVisited);
      } else {
        setStatus('Analysis complete: Target is unreachable.');
      }
    } catch (err) {
      setStatus('Network Error: Check if Flask Server is alive.');
    } finally {
      setIsFinding(false);
    }
  };

  const applyPreset = (type) => {
    const newGrid = Array(gridSize.rows).fill(0).map(() => Array(gridSize.cols).fill(0));
    if (type === 'random') {
      for (let r = 0; r < gridSize.rows; r++) 
        for (let c = 0; c < gridSize.cols; c++) 
          if (Math.random() > 0.75) newGrid[r][c] = 1;
    } else if (type === 'lattice') {
      for (let r = 0; r < gridSize.rows; r++) 
        for (let c = 0; c < gridSize.cols; c++) 
          if ((r % 2 === 0 && c % 2 === 0) || (r % 3 === 0 && c % 3 === 0)) newGrid[r][c] = 1;
    } else if (type === 'islands') {
       for (let r = 0; r < gridSize.rows; r++) 
        for (let c = 0; c < gridSize.cols; c++) 
          if ((r % 4 < 2 && c % 6 < 3) && Math.random() > 0.3) newGrid[r][c] = 1;
    }
    if (startPos) newGrid[startPos[0]][startPos[1]] = 0;
    if (goalPos) newGrid[goalPos[0]][goalPos[1]] = 0;
    setGrid(newGrid);
    resetVis();
    setStatus(`Map populated with '${type}' pattern.`);
  };

  return (
    <div className="app-container">
      <aside className="sidebar">
        <div className="logo-container">
          <div className="logo-icon"><Navigation size={22} color="white" fill="white" /></div>
          <div>
            <h1 className="logo-text">PathWise AI</h1>
            <p className="subtitle">PRO EDITION • v2.5</p>
          </div>
        </div>

        <div className="control-group">
          <span className="label">Map Tools</span>
          <div className="btn-container">
            <button className={mode === 'start' ? 'active' : ''} onClick={() => setMode('start')}><Navigation size={14} color="var(--primary)" fill="currentColor" /> Start</button>
            <button className={mode === 'goal' ? 'active' : ''} onClick={() => setMode('goal')}><Flag size={14} color="var(--danger)" fill="currentColor" /> Target</button>
          </div>
          <div className="btn-container">
            <button className={mode === 'obstacle' ? 'active' : ''} onClick={() => setMode('obstacle')}><MousePointer2 size={14} /> Wall</button>
            <button className={mode === 'eraser' ? 'active' : ''} onClick={() => setMode('eraser')}><Eraser size={14} /> Erase</button>
          </div>
        </div>

        <div className="control-group">
          <span className="label">Generator</span>
          <div className="btn-container">
            <button onClick={() => applyPreset('random')}><Dices size={14} /> Noise</button>
            <button onClick={() => applyPreset('islands')}><Waves size={14} /> Islands</button>
          </div>
          <button onClick={() => applyPreset('lattice')}><LayoutGrid size={14} /> Lattice Grid</button>
        </div>

        <div className="control-group">
          <span className="label">Simulation Settings</span>
          <div className="slider-group">
            <div className="slider-header"><span className="label">Resolution</span><span>{gridSize.cols}×{gridSize.rows}</span></div>
            <input type="range" min="8" max="22" className="input-slider" value={gridSize.rows} onChange={(e) => setGridSize({cols: Math.floor(e.target.value * 1.8), rows: parseInt(e.target.value)})} disabled={isAnimating} />
          </div>
          <label className="checkbox-label"><input type="checkbox" checked={allowDiagonal} onChange={(e) => setAllowDiagonal(e.target.checked)} disabled={isAnimating} /> 8-Way Movement</label>
        </div>

        <div className="control-group" style={{marginTop: 'auto'}}>
          <button className="primary" onClick={findPath} disabled={isFinding || isAnimating}><Play size={16} fill="white" /> {isAnimating ? 'Running...' : 'Start Viz'}</button>
          <button onClick={() => { setStartPos(null); setGoalPos(null); setGrid(grid.map(r => r.map(() => 0))); resetVis(); }}><RotateCcw size={16} /> Clear Map</button>
        </div>
      </aside>

      <main className="main-content">
        <header className="status-bar">
          <div className="status-info">
            <div className={`status-pulse ${isAnimating || isFinding ? 'active' : ''}`}></div>
            <p className="status-text">{status}</p>
          </div>
          <div className="stats-board">
            <div className="stat-card">
              <span className="label">Explored</span>
              <span className="stat-value">{stats.explored}</span>
              <Eye size={12} className="stat-icon" />
            </div>
            <div className="stat-card">
              <span className="label">Distance</span>
              <span className="stat-value">{stats.length}</span>
              <BarChart3 size={12} className="stat-icon" />
            </div>
            <div className="stat-card">
              <span className="label">Optimal</span>
              <span className="stat-value">{stats.explored > 0 ? Math.round((stats.length / stats.explored) * 100) : 0}%</span>
              <Zap size={12} className="stat-icon" />
            </div>
          </div>
        </header>

        <section className="grid-card">
          <div 
            className="path-grid" 
            onMouseLeave={() => setIsDragging(false)}
            style={{ 
              gridTemplateRows: `repeat(${gridSize.rows}, 1fr)`,
              gridTemplateColumns: `repeat(${gridSize.cols}, 1fr)`,
              width: '95%',
              height: '95%',
              aspectRatio: `${gridSize.cols} / ${gridSize.rows}`
            }}
          >
            {grid.map((row, r) => 
              row.map((cell, c) => {
                const isStart = startPos && startPos[0] === r && startPos[1] === c;
                const isGoal = goalPos && goalPos[0] === r && goalPos[1] === c;
                const pathIdx = animatedPath.findIndex(p => p[0] === r && p[1] === c);
                const isVisited = animatedVisited.some(p => p[0] === r && p[1] === c);
                const isObstacle = cell === 1;
                
                let cellClass = 'cell';
                if (isStart) cellClass += ' start';
                else if (isGoal) cellClass += ' goal';
                else if (isObstacle) cellClass += ' obstacle';
                else if (pathIdx !== -1) cellClass += ' path';
                else if (isVisited) cellClass += ' visited';

                return (
                  <div
                    key={`${r}-${c}`}
                    className={cellClass}
                    onMouseDown={() => handleMouseDown(r, c)}
                    onMouseEnter={() => handleMouseEnter(r, c)}
                  >
                    {isStart && <Navigation size={18} color="white" fill="white" className="entity-icon" />}
                    {isGoal && <Flag size={18} color="white" fill="white" className="entity-icon" />}
                    {pathIdx !== -1 && !isStart && !isGoal && (
                      <motion.div 
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        className="path-node"
                      />
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>
      </main>
    </div>
  );
};

export default App;
