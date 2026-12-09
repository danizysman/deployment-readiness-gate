# UI Declutter & UX Polish Backlog

Goal: Reduce visual density by ~60% while keeping `src/engine/` untouched and maintaining 375px mobile compatibility.

- [ ] **Layout Split:** Move `GateAccordion`, `SensitivityControls`, and `TriadInputs` into a collapsible `380px` left configuration drawer so the right stage focuses strictly on the verdict and charts.
- [ ] **Compact Gate Strip:** Replace the vertically stacked 6-gate accordion with a horizontal status pill bar (`G1`–`G6`) that expands one gate panel at a time on click.
- [ ] **Progressive Slider Disclosure:** Show the 4 primary levers (`arrivalRatePerWeek`, `reviewerCount`, `provenanceCoverage`, `batchSize`) by default and collapse `arrivalScv`, `serviceScv`, `weeklySmeEvalHours`, and `annualModelChurnPct` under *Advanced Physics*.
- [ ] **Tabbed Chart Stage:** Consolidate `CycleWaterfallChart`, `TcoScalingChart`, and `TriadMatrixCard` into a single segmented tab card with a dynamic 1-line diagnostic takeaway above the active SVG.
- [ ] **Slim Sticky Header:** Compress `VerdictHeader` into a `56px` sticky bar displaying the verdict badge, `X / 6 Gates`, AI-Bridged cycle time, and primary export action.