/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { EmotionAnalysis } from '../types';
import { BarChart2, Activity, Percent, Crosshair, Sparkles } from 'lucide-react';

interface D3AnalyticsProps {
  analysis: EmotionAnalysis | null;
}

export default function D3Analytics({ analysis }: D3AnalyticsProps) {
  const [activeTab, setActiveTab] = useState<'valence' | 'breakdown'>('valence');
  const valenceSvgRef = useRef<SVGSVGElement>(null);
  const breakdownSvgRef = useRef<SVGSVGElement>(null);

  // 1. Render Valence-Arousal Coordinate Grid
  useEffect(() => {
    if (!valenceSvgRef.current) return;

    // Clear old elements
    const svgElement = d3.select(valenceSvgRef.current);
    svgElement.selectAll('*').remove();

    const width = 320;
    const height = 320;
    const margin = 30;

    // Outer framing
    const svg = svgElement
      .attr('width', '100%')
      .attr('height', '100%')
      .attr('viewBox', `0 0 ${width} ${height}`)
      .append('g')
      .attr('transform', `translate(0, 0)`);

    // Coordinate Scales
    const xScale = d3.scaleLinear().domain([-1.1, 1.1]).range([margin, width - margin]);
    const yScale = d3.scaleLinear().domain([-1.1, 1.1]).range([height - margin, margin]);

    // Draw grid rings
    const circles = [0.4, 0.8, 1.0];
    svg.selectAll('.grid-circle')
      .data(circles)
      .enter()
      .append('circle')
      .attr('cx', xScale(0))
      .attr('cy', yScale(0))
      .attr('r', d => xScale(d) - xScale(0))
      .attr('fill', 'none')
      .attr('stroke', '#374151')
      .attr('stroke-dasharray', '3,3')
      .attr('opacity', 0.6);

    // X and Y Axes (Zero center lines)
    svg.append('line')
      .attr('x1', xScale(-1))
      .attr('y1', yScale(0))
      .attr('x2', xScale(1))
      .attr('y2', yScale(0))
      .attr('stroke', '#374151')
      .attr('stroke-width', 1.5);

    svg.append('line')
      .attr('x1', xScale(0))
      .attr('y1', yScale(-1))
      .attr('x2', xScale(0))
      .attr('y2', yScale(1))
      .attr('stroke', '#374151')
      .attr('stroke-width', 1.5);

    // Outer Axis Labels
    const labels = [
      { text: 'HIGH AROUSAL (Activated)', x: xScale(0), y: yScale(1) - 8, anchor: 'middle', fill: '#f43f5e' },
      { text: 'LOW AROUSAL (Deactivated)', x: xScale(0), y: yScale(-1) + 16, anchor: 'middle', fill: '#3b82f6' },
      { text: 'POSITIVE VALENCE', x: xScale(1) - 4, y: yScale(0) - 6, anchor: 'end', fill: '#10b981' },
      { text: 'NEGATIVE VALENCE', x: xScale(-1) + 4, y: yScale(0) - 6, anchor: 'start', fill: '#f59e0b' }
    ];

    svg.selectAll('.axis-label')
      .data(labels)
      .enter()
      .append('text')
      .attr('x', d => d.x)
      .attr('y', d => d.y)
      .attr('text-anchor', d => d.anchor)
      .attr('fill', d => d.fill)
      .attr('font-size', '8px')
      .attr('font-family', 'monospace')
      .attr('font-weight', 'bold')
      .text(d => d.text);

    // Quad quadrant labels
    const quadrants = [
      { name: 'ANXIOUS / STRESSED', x: xScale(-0.7), y: yScale(0.7), fill: '#ef4444' },
      { name: 'HAPPY / VIGOR', x: xScale(0.7), y: yScale(0.7), fill: '#10b981' },
      { name: 'SAD / REFLECTIVE', x: xScale(-0.7), y: yScale(-0.7), fill: '#3b82f6' },
      { name: 'CALM / SERENE', x: xScale(0.7), y: yScale(-0.7), fill: '#6366f1' }
    ];

    svg.selectAll('.quadrant-label')
      .data(quadrants)
      .enter()
      .append('text')
      .attr('x', d => d.x)
      .attr('y', d => d.y)
      .attr('text-anchor', 'middle')
      .attr('fill', d => d.fill)
      .attr('font-size', '8px')
      .attr('font-family', 'sans-serif')
      .attr('opacity', 0.25)
      .attr('font-weight', '900')
      .text(d => d.name);

    // Target Emotion Node
    const targetValence = analysis ? analysis.valence : 0;
    const targetArousal = analysis ? analysis.arousal : 0;
    const colorTheme = analysis ? getEmotionColor(analysis.primaryEmotion) : '#6366f1';

    // Highlight radial glow filter
    const defs = svg.append('defs');
    const filter = defs.append('filter')
      .attr('id', 'glow-filter')
      .attr('x', '-50%')
      .attr('y', '-50%')
      .attr('width', '200%')
      .attr('height', '200%');

    filter.append('feGaussianBlur')
      .attr('stdDeviation', 6)
      .attr('result', 'coloredBlur');

    const merge = filter.append('feMerge');
    merge.append('feMergeNode').attr('in', 'coloredBlur');
    merge.append('feMergeNode').attr('in', 'SourceGraphic');

    // Pulse Ring around current state
    svg.append('circle')
      .attr('cx', xScale(targetValence))
      .attr('cy', yScale(targetArousal))
      .attr('r', 16)
      .attr('fill', 'none')
      .attr('stroke', colorTheme)
      .attr('stroke-width', 2)
      .attr('opacity', 0.4)
      .append('animate')
      .attr('attributeName', 'r')
      .attr('values', '10;24;10')
      .attr('dur', '3s')
      .attr('repeatCount', 'indefinite');

    // Core coordinates point
    svg.append('circle')
      .attr('cx', xScale(targetValence))
      .attr('cy', yScale(targetArousal))
      .attr('r', 8)
      .attr('fill', colorTheme)
      .attr('filter', 'url(#glow-filter)')
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 1.5)
      .attr('id', 'emotional-focus-point');

    // Direction line pointing to coordinates from center
    svg.append('line')
      .attr('x1', xScale(0))
      .attr('y1', yScale(0))
      .attr('x2', xScale(targetValence))
      .attr('y2', yScale(targetArousal))
      .attr('stroke', colorTheme)
      .attr('stroke-width', 1.5)
      .attr('stroke-dasharray', '2,2')
      .attr('opacity', 0.8);

    // Coords text popup
    svg.append('text')
      .attr('x', xScale(targetValence))
      .attr('y', yScale(targetArousal) - 16)
      .attr('text-anchor', 'middle')
      .attr('fill', '#ffffff')
      .attr('font-size', '9px')
      .attr('font-family', 'monospace')
      .attr('font-weight', 'bold')
      .attr('background-color', '#111827')
      .text(`(${targetValence.toFixed(2)}, ${targetArousal.toFixed(2)})`);

  }, [analysis, activeTab]);

  // 2. Render Emotion Breakdown Bar Chart
  useEffect(() => {
    if (!breakdownSvgRef.current || activeTab !== 'breakdown') return;

    const svgElement = d3.select(breakdownSvgRef.current);
    svgElement.selectAll('*').remove();

    const width = 340;
    const height = 240;
    const margin = { top: 15, right: 20, bottom: 30, left: 60 };

    const svg = svgElement
      .attr('width', '100%')
      .attr('height', '100%')
      .attr('viewBox', `0 0 ${width} ${height}`)
      .append('g')
      .attr('transform', `translate(0,0)`);

    // Extract breakdown data
    const rawBreakdown = analysis?.breakdown || { calm: 40, happy: 20, sad: 10, anxious: 10, energetic: 10, focused: 10 };
    const chartData = Object.entries(rawBreakdown).map(([key, val]) => ({
      emotion: key.charAt(0).toUpperCase() + key.slice(1),
      value: val,
      color: getEmotionColor(key)
    }));

    // Scales
    const xScale = d3.scaleLinear()
      .domain([0, 100])
      .range([margin.left, width - margin.right]);

    const yScale = d3.scaleBand()
      .domain(chartData.map(d => d.emotion))
      .range([margin.top, height - margin.bottom])
      .padding(0.25);

    // Draw horizontal grid lines
    svg.selectAll('.grid-line')
      .data([25, 50, 75, 100])
      .enter()
      .append('line')
      .attr('x1', d => xScale(d))
      .attr('y1', margin.top)
      .attr('x2', d => xScale(d))
      .attr('y2', height - margin.bottom)
      .attr('stroke', '#1f2937')
      .attr('stroke-width', 1);

    // Render bars
    svg.selectAll('.bar')
      .data(chartData)
      .enter()
      .append('rect')
      .attr('class', 'bar')
      .attr('x', margin.left)
      .attr('y', d => yScale(d.emotion) || 0)
      .attr('width', 0) // start at 0 for entrance animation
      .attr('height', yScale.bandwidth())
      .attr('fill', d => d.color)
      .attr('rx', 4)
      .transition()
      .duration(800)
      .attr('width', d => xScale(d.value) - margin.left);

    // Labels for bars (Percentage Values)
    svg.selectAll('.value-label')
      .data(chartData)
      .enter()
      .append('text')
      .attr('x', d => Math.max(margin.left + 5, xScale(d.value) - 25))
      .attr('y', d => (yScale(d.emotion) || 0) + yScale.bandwidth() / 2 + 4)
      .attr('fill', '#ffffff')
      .attr('font-size', '9px')
      .attr('font-family', 'monospace')
      .attr('font-weight', 'bold')
      .text(d => `${d.value.toFixed(0)}%`);

    // Axis Rendering (Left Labels)
    svg.selectAll('.axis-label')
      .data(chartData)
      .enter()
      .append('text')
      .attr('x', margin.left - 8)
      .attr('y', d => (yScale(d.emotion) || 0) + yScale.bandwidth() / 2 + 4)
      .attr('text-anchor', 'end')
      .attr('fill', '#9ca3af')
      .attr('font-size', '10px')
      .attr('font-weight', '600')
      .attr('font-family', 'sans-serif')
      .text(d => d.emotion);

    // Horizontal bottom axis label line
    svg.append('line')
      .attr('x1', margin.left)
      .attr('y1', height - margin.bottom + 2)
      .attr('x2', width - margin.right)
      .attr('y2', height - margin.bottom + 2)
      .attr('stroke', '#374151');

    // Bottom scale numbers
    svg.selectAll('.scale-number')
      .data([0, 25, 50, 75, 100])
      .enter()
      .append('text')
      .attr('x', d => xScale(d))
      .attr('y', height - margin.bottom + 14)
      .attr('text-anchor', 'middle')
      .attr('fill', '#6b7280')
      .attr('font-size', '8px')
      .attr('font-family', 'monospace')
      .text(d => `${d}%`);

  }, [analysis, activeTab]);

  function getEmotionColor(emotion: string): string {
    const map: Record<string, string> = {
      calm: '#10b981',      // Emerald
      happy: '#fbbf24',     // Amber
      sad: '#3b82f6',       // Blue
      anxious: '#ef4444',   // Red
      energetic: '#f97316', // Orange
      focused: '#a855f7',   // Purple
      mysterious: '#06b6d4' // Cyan
    };
    return map[emotion.toLowerCase()] || '#6366f1';
  }

  return (
    <div id="analytics-d3-chart-card" className="bg-[#111827] border border-gray-800 rounded-2xl overflow-hidden shadow-2xl flex flex-col h-full">
      {/* Tab Selectors */}
      <div className="px-6 py-4 bg-[#1f2937] border-b border-gray-800 flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <Activity className="w-5 h-5 text-indigo-400" />
          <h2 className="text-sm font-semibold text-gray-200 tracking-wide uppercase font-sans">
            Cognitive Diagnostics
          </h2>
        </div>
        
        {/* Toggle tabs */}
        <div className="flex bg-gray-950 p-1 rounded-lg border border-gray-800">
          <button
            onClick={() => setActiveTab('valence')}
            className={`px-3 py-1 text-xs rounded-md transition-all flex items-center space-x-1 font-mono cursor-pointer ${
              activeTab === 'valence' ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30' : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            <Crosshair className="w-3 h-3" />
            <span>Russell Grid</span>
          </button>
          <button
            onClick={() => setActiveTab('breakdown')}
            className={`px-3 py-1 text-xs rounded-md transition-all flex items-center space-x-1 font-mono cursor-pointer ${
              activeTab === 'breakdown' ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30' : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            <Percent className="w-3 h-3" />
            <span>Percentages</span>
          </button>
        </div>
      </div>

      {/* Analytics Content Viewport */}
      <div className="p-6 flex-1 flex flex-col justify-center items-center">
        
        {activeTab === 'valence' ? (
          <div className="w-full flex flex-col items-center">
            <div className="w-[300px] h-[300px] flex items-center justify-center">
              <svg ref={valenceSvgRef} className="w-full h-full max-w-full max-h-full" id="valence-arousal-svg" />
            </div>
            <div className="mt-4 text-center">
              <p className="text-[10px] uppercase font-mono text-gray-500 tracking-wider">Russell Circumplex Theory of Affect</p>
              <p className="text-xs text-gray-400 mt-1 max-w-xs leading-relaxed font-sans">
                Maps detected mood along independent vectors: pleasure (Valence) and neurological activation (Arousal).
              </p>
            </div>
          </div>
        ) : (
          <div className="w-full flex flex-col items-center justify-center">
            <div className="w-[320px] h-[240px] flex items-center justify-center">
              <svg ref={breakdownSvgRef} className="w-full h-full max-w-full max-h-full" id="breakdown-chart-svg" />
            </div>
            <div className="mt-4 text-center">
              <p className="text-[10px] uppercase font-mono text-gray-500 tracking-wider">Sub-cognitive Emotional Ratios</p>
              <p className="text-xs text-gray-400 mt-1 max-w-xs leading-relaxed font-sans">
                Visualizes the simultaneous overlay of micro-mood markers compiled from eye, lip and forehead telemetry.
              </p>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
