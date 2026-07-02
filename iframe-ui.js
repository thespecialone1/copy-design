import { CONFIG } from './config.js';

const closeBtn = document.getElementById('close-btn');
const themeToggle = document.getElementById('theme-toggle');
const inspectBtn = document.getElementById('inspect-btn');
const recordBtn = document.getElementById('record-btn');
const recordText = recordBtn.querySelector('.record-text');
const resetBtn = document.getElementById('reset-btn');
const copyAllBtn = document.getElementById('copy-all-btn');
const feedContainer = document.getElementById('feed-container');
const dragHandle = document.getElementById('drag-handle');

let isRecording = false;
let isInspecting = false;
let recordedBlocks = [];
let blockCounter = 0;

const AI_INSTRUCTIONS_FALLBACK = `You are an expert frontend engineer and UI/UX motion designer. I have captured the exact HTML/CSS skeleton and an interaction trace from a highly polished web application.

Please reverse-engineer this into a clean, reusable React component using TailwindCSS.

=== YOUR DIRECTIVES ===
1. COMPONENT RECONSTRUCTION: Analyze the DOM skeleton to extract colors, typography, layout, and structure perfectly.
2. RESPONSIVENESS: Ensure the component is fully responsive. Adapt hardcoded pixel values from the skeleton into fluid Tailwind classes (e.g., flexbox, grids, media queries) so it looks impeccable on mobile, tablet, and desktop.
3. TECH STACK: Infer the frontend stack (e.g. React, Vue, Next.js, etc.) from the provided DOM/classes and generate code in that framework if possible. If uncertain, default to React and TailwindCSS.
4. STATE & MEMORY: The interaction trace is not static; it has memory. Carefully calculate the timeline of events. Use mathematical expressions or staggered state logic to handle complex animations, hesitation timings, and sequential state changes perfectly.
5. SVG & MEDIA HANDLING: If the skeleton contains SVGs or Lottie paths, decode and reconstruct them flawlessly. Do NOT output broken or truncated SVGs.
6. PHYSICS & TIMINGS: Map exact CSS transitions, keyframes, and timing functions (cubic-beziers) from the trace.`;

// ── Dragging logic to parent ────────────────────────

let isDraggingUI = false;

dragHandle.addEventListener('mousedown', (e) => {
  isDraggingUI = true;
  window.parent.postMessage({ type: 'DRAG_START' }, '*');
});

window.addEventListener('mousemove', (e) => {
  if (isDraggingUI) {
    window.parent.postMessage({ type: 'DRAG_MOVE', dx: e.movementX, dy: e.movementY }, '*');
  }
});

window.addEventListener('mouseup', () => {
  if (isDraggingUI) {
    isDraggingUI = false;
    window.parent.postMessage({ type: 'DRAG_END' }, '*');
  }
});

// ── UI Controls ────────────────────────────────────

closeBtn.addEventListener('click', () => {
  window.parent.postMessage({ type: 'CLOSE_UI' }, '*');
});

themeToggle.addEventListener('click', () => {
  const body = document.body;
  const isDark = body.classList.toggle('dark-mode');
  body.classList.toggle('light-mode', !isDark);
  
  themeToggle.querySelector('.sun-icon').style.display = isDark ? 'none' : 'block';
  themeToggle.querySelector('.moon-icon').style.display = isDark ? 'block' : 'none';
});

inspectBtn.addEventListener('click', () => {
  isInspecting = !isInspecting;
  if (isInspecting) {
    inspectBtn.classList.add('active');
    window.parent.postMessage({ type: 'START_INSPECT' }, '*');
  } else {
    inspectBtn.classList.remove('active');
    window.parent.postMessage({ type: 'STOP_INSPECT' }, '*');
  }
});

resetBtn.addEventListener('click', () => {
  isRecording = false;
  isInspecting = false;
  recordBtn.classList.remove('recording');
  recordBtn.style.backgroundColor = '';
  recordBtn.style.color = '';
  
  const rText = recordBtn.querySelector('.record-text');
  if (rText) rText.textContent = 'Start Recording';
  
  inspectBtn.classList.remove('active');
  const mwBtn = document.getElementById('magic-wand-btn');
  if (mwBtn) mwBtn.classList.remove('active');
  
  recordedBlocks = [];
  blockCounter = 0;
  copyAllBtn.style.display = 'none';
  feedContainer.innerHTML = '';
  
  const feedCont = document.getElementById('live-feed-container');
  if (feedCont) feedCont.style.display = 'none';
  
  window.parent.postMessage({ type: 'RESET_RECORDING' }, '*');
});

copyAllBtn.addEventListener('click', () => {
  if (recordedBlocks.length === 0) return;
  
  let finalBundle = '';
  recordedBlocks.forEach((block, index) => {
    // The tech stack and structural context are provided in block.stackContext (injected by content.js)
    const contextStr = block.stackContext || '';
    const instruction = contextStr + '\n' + AI_INSTRUCTIONS_FALLBACK;
    
    finalBundle += `====== CAPTURE BLOCK ${index + 1}: ${block.targetName} ======\n\n`;
    finalBundle += `=== AI INSTRUCTIONS ===\n${instruction}\n\n`;
    
    if (block.skeleton) {
      finalBundle += `=== DOM SKELETON ===\n${block.skeleton}\n\n`;
    }
    finalBundle += `=== INTERACTION TRACE ===\n${block.trace}\n\n\n`;
  });

  window.parent.postMessage({ type: 'COPY_TEXT', text: finalBundle }, '*');
  const originalText = copyAllBtn.textContent;
  copyAllBtn.textContent = 'Copied All!';
  copyAllBtn.classList.add('copied');
  setTimeout(() => {
    copyAllBtn.textContent = originalText;
    copyAllBtn.classList.remove('copied');
  }, 2000);
});

recordBtn.addEventListener('click', () => {
  if (isRecording) {
    // FINISH RECORDING
    isRecording = false;
    recordBtn.classList.remove('recording');
    recordBtn.style.backgroundColor = '';
    recordBtn.style.color = '';
    recordText.textContent = 'Record New Element';
    const hint = document.getElementById('record-hint');
    if (hint) hint.textContent = 'Awaiting capture...';
    
    // Hide live feed container
    const feedContainer = document.getElementById('live-feed-container');
    if (feedContainer) feedContainer.style.display = 'none';

    window.parent.postMessage({ type: 'STOP_RECORDING' }, '*');
  } else if (isInspecting) {
    // CANCEL INSPECT
    isInspecting = false;
    inspectBtn.classList.remove('active');
    recordText.textContent = 'Record Element';
    window.parent.postMessage({ type: 'STOP_INSPECT' }, '*');
  } else {
    // START SELECTION AUTOMATICALLY
    window.parent.postMessage({ type: 'START_SELECTION' }, '*');
  }
});

// ── Message Listener ───────────────────────────────

window.addEventListener('message', (event) => {
  if (event.source !== window.parent) return;

  const msg = event.data;
  if (msg.type === 'SELECTION_MODE_COMPLETE') {
    isRecording = true;
    recordBtn.classList.add('recording');
    recordText.textContent = 'FINISH & GENERATE TRACE';
    recordBtn.style.backgroundColor = 'var(--status-error)';
    recordBtn.style.color = '#ffffff';
    const hint = document.getElementById('record-hint');
    if (hint) hint.textContent = `Recording target: ${msg.target.substring(0, 40)}...`;
    
    // Show live feed
    const feedContainer = document.getElementById('live-feed-container');
    const feedCount = document.getElementById('live-feed-count');
    const feedLast = document.getElementById('live-feed-last-event');
    if (feedContainer) feedContainer.style.display = 'block';
    if (feedCount) feedCount.textContent = '0 Events Captured';
    if (feedLast) feedLast.textContent = 'Listening for interactions...';
    
  } else if (msg.type === 'LIVE_RECORDING_UPDATE') {
    const feedCount = document.getElementById('live-feed-count');
    const feedLast = document.getElementById('live-feed-last-event');
    if (feedCount) feedCount.textContent = `${msg.eventsCount} Events Captured`;
    if (feedLast) feedLast.textContent = msg.lastEvent;
  } else if (msg.type === 'RECORDING_DATA') {
    const trace = msg.data;
    const skeleton = msg.skeleton || '';
    const targetName = msg.targetName || 'Document';
    
    blockCounter++;
    const blockId = blockCounter;
    
    recordedBlocks.push({
      id: blockId,
      trace,
      skeleton,
      targetName,
      stackContext: msg.stackContext // Capture tech stack/structure context sent by content.js
    });
    
    copyAllBtn.style.display = 'inline-flex';
    
    const blockEl = document.createElement('div');
    blockEl.className = 'capture-block';
    blockEl.innerHTML = `
      <div class="capture-header">
        <span class="capture-target" title="${targetName}">${targetName}</span>
        <button class="copy-btn copy-block-btn" id="copy-block-${blockId}">Copy</button>
      </div>
      <textarea class="raw-trace-text" readonly>${trace}</textarea>
    `;
    
    feedContainer.appendChild(blockEl);
    
    const copyBlockBtn = blockEl.querySelector(`#copy-block-${blockId}`);
    copyBlockBtn.addEventListener('click', () => {
      // If it's a multi-select, offer to download the JSON instead of copying to avoid clipboard limits
      if (msg.multiple && msg.compressedTree) {
        window.parent.postMessage({
          type: 'DOWNLOAD_JSON',
          filename: `wireframe_multi_${blockId}.json`,
          data: JSON.stringify(msg.compressedTree, null, 2)
        }, '*');
        
        const orig = copyBlockBtn.textContent;
        copyBlockBtn.textContent = 'Downloaded JSON!';
        setTimeout(() => copyBlockBtn.textContent = orig, 2000);
        return;
      }
      
      const contextStr = msg.stackContext || '';
      const instruction = contextStr + '\n' + AI_INSTRUCTIONS_FALLBACK;
      
      let bundle = '';
      bundle += `=== AI INSTRUCTIONS ===\n${instruction}\n\n`;
      if (skeleton) bundle += `=== DOM SKELETON ===\n${skeleton}\n\n`;
      bundle += `=== INTERACTION TRACE ===\n${trace}`;
      
      window.parent.postMessage({ type: 'COPY_TEXT', text: bundle }, '*');
      
      const orig = copyBlockBtn.textContent;
      copyBlockBtn.textContent = 'Copied!';
      setTimeout(() => copyBlockBtn.textContent = orig, 2000);
    });
    
  } else if (msg.type === 'INSPECT_COMPLETE') {
    isInspecting = false;
    if (inspectBtn) inspectBtn.classList.remove('active');
  }
});

// Capture Full Page logic
const capturePageBtn = document.getElementById('capture-page-btn');
if (capturePageBtn) {
  capturePageBtn.addEventListener('click', () => {
    window.parent.postMessage({ type: 'CAPTURE_FULL_PAGE' }, '*');
    capturePageBtn.innerHTML = '<span style="color:var(--status-positive)">Capturing...</span>';
    setTimeout(() => {
      capturePageBtn.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-right: 6px;"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>Capture Page';
    }, 2000);
  });
}

// ── DeepSeek Analysis ──────────────────────────────

analyzeBtn.addEventListener('click', async () => {
  if (!currentTraceData || currentTraceData.trim() === '') return;

  const item = document.createElement('div');
  item.className = 'feed-item';
  item.innerHTML = `
    <div class="feed-item-header">
      <div class="action-info">
        <div class="action-icon"></div>
        <span class="action-text">Timeline Analyzed</span>
      </div>
      <button class="copy-btn" title="Copy AI Analysis">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M16 1H4C2.9 1 2 1.9 2 3v14h2V3h12V1zm3 4H8C6.9 5 6 5.9 6 7v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z"/></svg>
        Copy
      </button>
    </div>
    <div class="feed-item-body">
      <div class="ai-explanation">
        <div class="ai-icon"></div>
        <div class="ai-text">
          <div class="ai-loading"><span></span><span></span><span></span></div>
        </div>
      </div>
    </div>
  `;

  let currentExplanationText = '';

  const copyBtn = item.querySelector('.copy-btn');
  copyBtn.addEventListener('click', () => {
    if (!currentExplanationText) return;
    const toCopy = `Raw Trace:\n${currentTraceData}\n\nUX Analysis:\n${currentExplanationText}`;
    window.parent.postMessage({ type: 'COPY_TEXT', text: toCopy }, '*');
    copyBtn.classList.add('copied');
    copyBtn.innerHTML = 'Copied!';
    setTimeout(() => {
      copyBtn.classList.remove('copied');
      copyBtn.innerHTML = `<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M16 1H4C2.9 1 2 1.9 2 3v14h2V3h12V1zm3 4H8C6.9 5 6 5.9 6 7v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z"/></svg> Copy`;
    }, 2000);
  });

  feedContainer.prepend(item);
  traceViewer.style.display = 'none';

  // 2. Call DeepSeek with Staggered Animation Logic
  let contextPrompt = '';
  if (promptSelect.value === 'react-tailwind') {
    contextPrompt = 'Reverse Engineer into a React/Tailwind Component. Output ONLY the React code snippet.';
  } else if (promptSelect.value === 'extract-svg') {
    contextPrompt = 'Extract SVG Code & Geometry Only. Ignore everything else.';
  } else if (promptSelect.value === 'animation-physics') {
    contextPrompt = 'Analyze Physics and Animation Timings deeply. Focus heavily on transition duration, staggering, delays, and exact pixel changes.';
  }

  const prompt = `You are a Motion and UX Engineer. Analyze the following raw chronological event trace from a web session.
Reverse engineer the interaction: explain exactly what the user did (mouse movements, clicks) and the resulting CSS animations, transitions, and state changes. 
Pay close attention to [MAGIC WAND] auto-diff tags which show exact programmatic style changes.

${contextPrompt ? `\nSPECIAL INSTRUCTION: ${contextPrompt}\n` : ''}

Timeline Data:
${currentTraceData}`;

  const aiTextContainer = item.querySelector('.ai-text');

  try {
    const explanation = await fetchDeepSeekExplanation(prompt);
    currentExplanationText = explanation;
    const escapedExplanation = explanation.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    aiTextContainer.innerHTML = escapedExplanation.replace(/\n/g, '<br>');
  } catch (error) {
    aiTextContainer.innerHTML = `<span style="color: var(--md-sys-color-error)">AI Analysis Failed: ${error.message}</span>`;
  }
});

async function fetchDeepSeekExplanation(prompt) {
  const url = `${CONFIG.DEEPSEEK_BASE_URL}/chat/completions`;
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${CONFIG.DEEPSEEK_API_KEY}`
    },
    body: JSON.stringify({
      model: 'deepseek-chat',
      messages: [
        { role: 'system', content: 'You are an expert UX and Frontend technical analyst.' },
        { role: 'user', content: prompt }
      ],
      max_tokens: 300,
      temperature: 0.2
    })
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.error?.message || response.statusText);
  }

  const data = await response.json();
  return data.choices[0].message.content;
}

window.parent.postMessage({ type: 'UI_READY' }, '*');
