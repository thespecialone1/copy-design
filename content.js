/**
 * Copy Design — Content Script
 * Injects a floating iframe UI and provides Continuous Timeline & Inspect Engine.
 */

(function() {
if (window.aniseeExtensionLoaded) return;
window.aniseeExtensionLoaded = true;

let uiIframe = null;
let uiVisible = false;

// Inject Dostoevsky Network Interceptor
const script = document.createElement('script');
script.src = chrome.runtime.getURL('injected.js');
(document.head || document.documentElement).appendChild(script);
script.onload = () => script.remove();

window.addEventListener('message', function(event) {
  if (event.data && event.data.type === 'DOSTOEVSKY_NETWORK' && typeof isRecording !== 'undefined' && isRecording) {
    let msg = `[NETWORK] ${event.data.event}: ${event.data.method} ${event.data.url}`;
    if (event.data.status) msg += ` (Status: ${event.data.status})`;
    if (event.data.error) msg += ` (Error: ${event.data.error})`;
    logEvent(msg);
  }
});

// Drag state
let isDragging = false;
let dragStartX = 0;
let dragStartY = 0;
let iframeStartLeft = 0;
let iframeStartTop = 0;
let iframeX = 20;
let iframeY = 20;

// Handle dragging from the parent window

window.addEventListener('mousemove', (e) => {
  if (!isDragging || !uiIframe) return;
  
  iframeStartLeft += e.movementX;
  iframeStartTop += e.movementY;
  
  uiIframe.style.left = `${iframeStartLeft}px`;
  uiIframe.style.top = `${iframeStartTop}px`;
  uiIframe.style.right = 'auto'; // Disable right anchoring
});

window.addEventListener('mouseup', () => {
  if (isDragging) {
    isDragging = false;
    const overlay = document.getElementById('copy-design-drag-overlay');
    if (overlay) overlay.remove();
  }
});

/* ============================================================================
 * INSPECTOR ENGINE
 * ========================================================================= */

let isInspecting = false;
let staticBaselineData = '';
// Overlay removed to see the website as it is

function onInspectMouseMove(e) {
  // Overlay logic removed so we see the whole website as it is.
}

function extractStyles(el, depth = 0) {
  if (!el || depth > 2) return ''; // Slightly deeper to catch SVGs
  if (el.tagName.toLowerCase() === 'svg') return `SVG Path: ${el.outerHTML}`;

  const styles = window.getComputedStyle(el);
  const relevant = {
    fontFamily: styles.fontFamily,
    fontSize: styles.fontSize,
    fontWeight: styles.fontWeight,
    color: styles.color,
    backgroundColor: styles.backgroundColor,
    borderRadius: styles.borderRadius,
    boxShadow: styles.boxShadow !== 'none' ? styles.boxShadow : undefined
  };

  let str = `[${getDescriptor(el)}]\n`;
  for (const [key, val] of Object.entries(relevant)) {
    if (val && val !== 'rgba(0, 0, 0, 0)') str += `  ${key}: ${val}\n`;
  }

  // Attempt to find SVG within
  const svg = el.querySelector('svg');
  if (svg && depth === 0) {
    str += `  [Contains SVG Icon]: ${svg.outerHTML}\n`;
  }

  // Check immediate children
  Array.from(el.children).forEach(child => {
    if (child.tagName.toLowerCase() !== 'svg') {
      const childStr = extractStyles(child, depth + 1);
      if (childStr) str += childStr + '\n';
    }
  });

  return str.trim();
}

function onInspectClick(e) {
  if (!isInspecting) return;
  if (e.target === uiIframe) return;
  
  e.preventDefault();
  e.stopPropagation();

  // Hide iframe from hit test to get the actual element under cursor
  if (uiIframe) uiIframe.style.pointerEvents = 'none';
  const el = document.elementFromPoint(e.clientX, e.clientY);
  if (uiIframe) uiIframe.style.pointerEvents = 'auto';

  if (el) {
    staticBaselineData = `--- STATIC BASELINE DATA (Inspected Element) ---\n`;
    staticBaselineData += extractStyles(el) + `\n-----------------------------------------------\n`;
  }

  stopInspect();
}

function startInspect() {
  if (isInspecting) return;
  isInspecting = true;
  document.addEventListener('mousemove', onInspectMouseMove, { capture: true, passive: true });
  document.addEventListener('click', onInspectClick, { capture: true });
}

function stopInspect() {
  if (!isInspecting) return;
  isInspecting = false;
  document.removeEventListener('mousemove', onInspectMouseMove, { capture: true });
  document.removeEventListener('click', onInspectClick, { capture: true });
  
  if (uiIframe && uiIframe.contentWindow) {
    uiIframe.contentWindow.postMessage({ type: 'INSPECT_COMPLETE' }, '*');
  }
}

/* ============================================================================
 * MAGIC WAND ENGINE (Auto-Diff)
 * ========================================================================= */
let isMagicWandActive = false;
let magicWandTarget = null;
let magicWandBaseState = null;

const trackableProps = ['backgroundColor', 'color', 'borderColor', 'opacity', 'transform', 'width', 'height'];

function captureElementState(el) {
  const styles = window.getComputedStyle(el);
  const state = {};
  for (const prop of trackableProps) {
    state[prop] = styles[prop];
  }
  return state;
}

function computeStateDiff(stateA, stateB) {
  let diffs = [];
  for (const prop of trackableProps) {
    if (stateA[prop] !== stateB[prop]) {
      diffs.push(`${prop} changed from '${stateA[prop]}' to '${stateB[prop]}'`);
    }
  }
  return diffs;
}

function onMagicWandSelect(e) {
  if (!isMagicWandActive) return;
  if (e.target === uiIframe || (e.target && e.target.id === 'copy-design-drag-overlay')) return;
  
  e.preventDefault();
  e.stopPropagation();

  magicWandTarget = e.target;
  magicWandBaseState = captureElementState(magicWandTarget);
  
  staticBaselineData += `--- MAGIC WAND BASELINE ---\nTarget: ${getDescriptor(magicWandTarget)}\nState: ${JSON.stringify(magicWandBaseState)}\n---------------------------\n`;
  
  isMagicWandActive = false;
  if (uiIframe && uiIframe.contentWindow) {
    uiIframe.contentWindow.postMessage({ type: 'MAGIC_WAND_COMPLETE' }, '*');
  }
}

function startMagicWand() {
  if (isMagicWandActive) return;
  isMagicWandActive = true;
  document.addEventListener('click', onMagicWandSelect, { capture: true });
}

function stopMagicWand() {
  if (!isMagicWandActive) return;
  isMagicWandActive = false;
  document.removeEventListener('click', onMagicWandSelect, { capture: true });
  if (uiIframe && uiIframe.contentWindow) {
    uiIframe.contentWindow.postMessage({ type: 'MAGIC_WAND_COMPLETE' }, '*');
  }
}

function handleMagicWandInteraction(eventName) {
  if (!magicWandTarget) return;
  logEvent(`[MAGIC WAND] Detected interaction: ${eventName}. Computing diff in 300ms...`);
  
  // Wait for transitions
  setTimeout(() => {
    if (!magicWandTarget) return;
    const newState = captureElementState(magicWandTarget);
    const diffs = computeStateDiff(magicWandBaseState, newState);
    
    if (diffs.length > 0) {
      logEvent(`[MAGIC WAND DIFF] After ${eventName}:\n  - ${diffs.join('\n  - ')}`);
      // Update baseline to new state to catch subsequent changes
      magicWandBaseState = newState;
    } else {
      logEvent(`[MAGIC WAND DIFF] No visual changes detected for tracked properties.`);
    }
  }, 300);
}



/* ============================================================================
 * TIMELINE RECORDING ENGINE
 * ========================================================================= */

let isRecording = false;
let recordingStartTime = 0;
let timeline = [];
let activeObserver = null;
let lastHoveredElementDesc = null;

let lastMouseMoveTime = 0;
const MOUSE_THROTTLE_MS = 100;

function getElementText(el) {
  if (!el) return '';
  let text = el.innerText || el.getAttribute('aria-label') || el.value || '';
  text = text.trim().replace(/\s+/g, ' ');
  return text.length > 40 ? text.substring(0, 37) + '...' : text;
}

function getDescriptor(el) {
  if (!el || !(el instanceof HTMLElement) && !(el instanceof SVGElement)) return 'unknown';
  
  let path = [];
  let current = el;
  let semanticTag = '';
  
  // Semantic extraction
  const tag = el.tagName.toLowerCase();
  const role = el.getAttribute('role');
  if (['nav', 'main', 'aside', 'header', 'footer', 'form', 'article', 'section'].includes(tag)) {
    semanticTag = `[${tag.charAt(0).toUpperCase() + tag.slice(1)}] `;
  } else if (role) {
    semanticTag = `[${role.charAt(0).toUpperCase() + role.slice(1)}] `;
  } else if (tag === 'button' || tag === 'a' || el.onclick) {
    semanticTag = `[Interactive] `;
  }

  while (current && current.tagName && current.tagName.toLowerCase() !== 'html' && path.length < 3) {
    let desc = current.tagName.toLowerCase();
    if (current.id) desc += `#${current.id}`;
    if (current.className && typeof current.className === 'string') {
      desc += `.${current.className.trim().replace(/\s+/g, '.')}`;
    }
    path.unshift(desc);
    current = current.parentElement;
  }
  
  let fullDesc = semanticTag + path.join(' > ').substring(0, 150);
  const text = getElementText(el);
  if (text) {
    fullDesc += ` [Text: "${text}"]`;
  }
  return fullDesc;
}

function getRelTime() {
  const diff = Date.now() - recordingStartTime;
  return `T+${String(diff).padStart(4, '0')}ms`;
}

function logEvent(msg) {
  if (!isRecording) return;
  timeline.push(`${getRelTime()}: ${msg}`);
  
  if (uiIframe && uiIframe.contentWindow) {
    uiIframe.contentWindow.postMessage({
      type: 'LIVE_RECORDING_UPDATE',
      eventsCount: timeline.length,
      lastEvent: msg
    }, '*');
  }
}

let mouseHoverStartTime = 0;

function onMouseMove(e) {
  if (!isRecording) return;
  const now = Date.now();
  if (now - lastMouseMoveTime < MOUSE_THROTTLE_MS) return;
  lastMouseMoveTime = now;

  if (uiIframe) uiIframe.style.pointerEvents = 'none';
  const el = document.elementFromPoint(e.clientX, e.clientY);
  if (uiIframe) uiIframe.style.pointerEvents = 'auto';

  if (el && el.id === 'copy-design-drag-overlay') return;

  const desc = getDescriptor(el);
  if (desc !== lastHoveredElementDesc) {
    lastHoveredElementDesc = desc;
    mouseHoverStartTime = now;
    logEvent(`Mouse entered ${desc} (Viewport: ${window.innerWidth}x${window.innerHeight}, ScrollY: ${window.scrollY}px)`);
    
    if (magicWandTarget && (el === magicWandTarget || magicWandTarget.contains(el))) {
      handleMagicWandInteraction('Hover');
    }
  }
}

function onMouseDown(e) {
  if (e.target === uiIframe || (e.target && e.target.id === 'copy-design-drag-overlay')) return;
  const hesitation = Date.now() - mouseHoverStartTime;
  logEvent(`Mouse Click (Down) on ${getDescriptor(e.target)} [Hesitation: ${hesitation}ms]`);
}

function onMouseUp(e) {
  if (e.target === uiIframe || (e.target && e.target.id === 'copy-design-drag-overlay')) return;
  logEvent(`Mouse Click (Up) on ${getDescriptor(e.target)}`);
  
  if (magicWandTarget && (e.target === magicWandTarget || magicWandTarget.contains(e.target))) {
    handleMagicWandInteraction('Click');
  }
}

function onRecordClick(e) {
  if (e.target === uiIframe || (e.target && e.target.id === 'copy-design-drag-overlay')) return;
  // Prevent native link navigation and form submissions so user can capture interactive states safely
  e.preventDefault();
  // We do not stop propagation so JS event listeners (like React onClick) still fire to show active states!
}

function onTransitionStart(e) {
  if (!isRecording) return;
  logEvent(`Transition started on ${getDescriptor(e.target)} (Property: ${e.propertyName}, Duration: ${e.elapsedTime}s)`);
}

function onTransitionEnd(e) {
  if (!isRecording) return;
  logEvent(`Transition ended on ${getDescriptor(e.target)} (Property: ${e.propertyName})`);
}

function onAnimationStart(e) {
  if (!isRecording) return;
  logEvent(`Animation started on ${getDescriptor(e.target)} (Name: ${e.animationName})`);
}

function onAnimationEnd(e) {
  if (!isRecording) return;
  logEvent(`Animation ended on ${getDescriptor(e.target)} (Name: ${e.animationName})`);
}

function onFocus(e) {
  if (!isRecording) return;
  logEvent(`Focused on ${getDescriptor(e.target)}`);
  if (magicWandTarget && (e.target === magicWandTarget || magicWandTarget.contains(e.target))) {
    handleMagicWandInteraction('Focus');
  }
}

function onBlur(e) {
  if (!isRecording) return;
  logEvent(`Blurred ${getDescriptor(e.target)}`);
  if (magicWandTarget && (e.target === magicWandTarget || magicWandTarget.contains(e.target))) {
    handleMagicWandInteraction('Blur');
  }
}

let recordingScope = null;

function startRecording(targetScope = document.body) {
  if (isRecording) return;
  isRecording = true;
  recordingScope = targetScope;
  recordingStartTime = Date.now();
  timeline = [];
  lastHoveredElementDesc = null;

  if (staticBaselineData) {
    timeline.push(`T+0000ms: Recording started. Static Baseline Attached:\n${staticBaselineData}`);
  } else {
    logEvent('Recording started');
  }

  document.addEventListener('mousemove', onMouseMove, { capture: true, passive: true });
  document.addEventListener('mousedown', onMouseDown, { capture: true, passive: true });
  document.addEventListener('mouseup', onMouseUp, { capture: true, passive: true });
  document.addEventListener('click', onRecordClick, { capture: true });
  document.addEventListener('transitionstart', onTransitionStart, { capture: true, passive: true });
  document.addEventListener('transitionend', onTransitionEnd, { capture: true, passive: true });
  document.addEventListener('animationstart', onAnimationStart, { capture: true, passive: true });
  document.addEventListener('animationend', onAnimationEnd, { capture: true, passive: true });
  document.addEventListener('focus', onFocus, { capture: true, passive: true });
  document.addEventListener('blur', onBlur, { capture: true, passive: true });

  let pendingMutations = {};
  let mutationDebounceTimer = null;

  activeObserver = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      const el = mutation.target;
      if (!(el instanceof HTMLElement || el instanceof SVGElement) || el.id === 'copy-design-iframe') continue;

      const desc = getDescriptor(el);
      if (!pendingMutations[desc]) pendingMutations[desc] = { classes: false, styles: false, added: false };

      if (mutation.type === 'attributes') {
        if (mutation.attributeName === 'class') pendingMutations[desc].classes = el.getAttribute('class');
        else if (mutation.attributeName === 'style') pendingMutations[desc].styles = el.getAttribute('style');
      } else if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
        const node = mutation.addedNodes[0];
        if ((node instanceof HTMLElement || node instanceof SVGElement) && node.id !== 'copy-design-iframe') {
          const childDesc = getDescriptor(node);
          if (!pendingMutations[childDesc]) pendingMutations[childDesc] = { classes: false, styles: false, added: true };
          else pendingMutations[childDesc].added = true;
        }
      }
    }

    if (mutationDebounceTimer) clearTimeout(mutationDebounceTimer);
    mutationDebounceTimer = setTimeout(() => {
      let batchedLog = [];
      for (const [desc, changes] of Object.entries(pendingMutations)) {
        if (changes.added) batchedLog.push(`Node Added -> ${desc}`);
        if (changes.classes !== false) batchedLog.push(`Class Snapshot -> ${desc} = "${changes.classes}"`);
        if (changes.styles !== false) batchedLog.push(`Style Snapshot -> ${desc} = "${changes.styles}"`);
      }
      if (batchedLog.length > 0) {
        logEvent(`[STATE SNAPSHOT] ${batchedLog.length} DOM changes:\n    - ` + batchedLog.join('\n    - '));
      }
      pendingMutations = {};
    }, 50); // Debounce extremely rapid mutations
  });

  activeObserver.observe(recordingScope, { attributes: true, attributeFilter: ['class', 'style'], childList: true, subtree: true });
}

function getElementDescriptor(el) {
  if (!el) return 'Unknown';
  const tag = el.tagName.toLowerCase();
  const id = el.id ? `#${el.id}` : '';
  const classes = el.className && typeof el.className === 'string' ? 
    `.${el.className.trim().split(/\s+/).join('.')}` : '';
  return `${tag}${id}${classes}`.substring(0, 50);
}

function stopRecording() {
  if (!isRecording) return;
  const targetScope = recordingScope;
  isRecording = false;
  recordingScope = null;
  
  logEvent('Recording stopped');

  document.removeEventListener('mousemove', onMouseMove, { capture: true });
  document.removeEventListener('mousedown', onMouseDown, { capture: true });
  document.removeEventListener('mouseup', onMouseUp, { capture: true });
  document.removeEventListener('click', onRecordClick, { capture: true });
  document.removeEventListener('transitionstart', onTransitionStart, { capture: true });
  document.removeEventListener('transitionend', onTransitionEnd, { capture: true });
  document.removeEventListener('animationstart', onAnimationStart, { capture: true });
  document.removeEventListener('animationend', onAnimationEnd, { capture: true });
  document.removeEventListener('focus', onFocus, { capture: true });
  document.removeEventListener('blur', onBlur, { capture: true });

  if (activeObserver) {
    activeObserver.disconnect();
    activeObserver = null;
  }

  const skeletonHTML = targetScope ? extractDOMSkeleton(targetScope) : '';
  const rawTrace = timeline.join('\n');

  if (uiIframe && uiIframe.contentWindow) {
    uiIframe.contentWindow.postMessage({
      type: 'RECORDING_DATA',
      data: rawTrace,
      skeleton: skeletonHTML,
      targetName: targetScope ? getElementDescriptor(targetScope) : 'Document',
      stackContext: window.globalStackContext
    }, '*');
  }
}

function extractDOMSkeleton(element) {
  if (!element) return '';
  
  try {
    const clone = element.cloneNode(true);
    const originalNodes = [element, ...element.querySelectorAll('*')];
    const clonedNodes = [clone, ...clone.querySelectorAll('*')];
    
    for (let i = 0; i < originalNodes.length; i++) {
      const orig = originalNodes[i];
      const cl = clonedNodes[i];
      
      if (!cl) continue;

      if (cl.tagName && cl.tagName.toLowerCase() === 'script') {
        cl.remove();
        continue;
      }
      
      if (!(orig instanceof HTMLElement || orig instanceof SVGElement)) continue;
      
      const styles = window.getComputedStyle(orig);
      const relevantStyles = [
        'display', 'position', 'flex-direction', 'justify-content', 'align-items',
        'gap', 'width', 'height', 'padding', 'margin', 'background-color', 'color',
        'font-family', 'font-size', 'font-weight', 'border-radius', 'border', 'box-shadow',
        'opacity', 'transform'
      ];
      
      let inlineStyle = '';
      relevantStyles.forEach(prop => {
        const val = styles.getPropertyValue(prop);
        if (val && val !== 'rgba(0, 0, 0, 0)' && val !== 'none' && val !== 'auto' && val !== '0px' && val !== 'normal' && val !== '1') {
          inlineStyle += `${prop}: ${val}; `;
        }
      });
      
      if (inlineStyle) {
        cl.setAttribute('style', inlineStyle.trim());
      }
    }
    return clone.outerHTML;
  } catch (e) {
    console.error('Copy Design: Failed to extract skeleton', e);
    return '<!-- Error extracting DOM skeleton -->';
  }
}

function resetRecording() {
  if (isRecording) {
    isRecording = false;
    recordingScope = null;
    document.removeEventListener('mousemove', onMouseMove, { capture: true });
    document.removeEventListener('mousedown', onMouseDown, { capture: true });
    document.removeEventListener('mouseup', onMouseUp, { capture: true });
    document.removeEventListener('click', onRecordClick, { capture: true });
    document.removeEventListener('transitionstart', onTransitionStart, { capture: true });
    document.removeEventListener('transitionend', onTransitionEnd, { capture: true });
    document.removeEventListener('animationstart', onAnimationStart, { capture: true });
    document.removeEventListener('animationend', onAnimationEnd, { capture: true });
    document.removeEventListener('focus', onFocus, { capture: true });
    document.removeEventListener('blur', onBlur, { capture: true });
    if (activeObserver) {
      activeObserver.disconnect();
      activeObserver = null;
    }
  }
  if (isInspecting) stopInspect();
  timeline = [];
  staticBaselineData = '';
}


/* ============================================================================
 * IFRAME UI MANAGEMENT
 * ========================================================================= */

function toggleUI() {
  if (uiVisible) {
    if (uiIframe) uiIframe.style.display = 'none';
    uiVisible = false;
    resetRecording();
  } else {
    if (!uiIframe) {
      createIframe();
    }
    uiIframe.style.display = 'block';
    uiVisible = true;
  }
}

let isSelectionMode = false;
let selectionPill = null;
let hoveredSelectionElement = null;
let selectedElements = [];

function startSelectionMode() {
  if (isSelectionMode) return;
  isSelectionMode = true;
  selectedElements = [];
  
  selectionPill = document.createElement('div');
  selectionPill.id = 'copy-design-selection-pill';
  selectionPill.innerText = 'Record (Shift+Click for Multi)';
  Object.assign(selectionPill.style, {
    position: 'fixed',
    pointerEvents: 'none',
    zIndex: '2147483647',
    background: '#e11d48',
    color: 'white',
    padding: '6px 14px',
    borderRadius: '100px',
    fontSize: '13px',
    fontWeight: '600',
    boxShadow: '0 4px 12px rgba(225, 29, 72, 0.4)',
    fontFamily: 'sans-serif',
    transform: 'translate(12px, 12px)'
  });
  document.body.appendChild(selectionPill);
  
  document.addEventListener('mousemove', onSelectionMouseMove, { capture: true });
  document.addEventListener('click', onSelectionClick, { capture: true });
  document.addEventListener('keydown', onSelectionKeyDown, { capture: true });
}

function stopSelectionMode() {
  if (!isSelectionMode) return;
  isSelectionMode = false;
  if (selectionPill && selectionPill.parentNode) {
    selectionPill.parentNode.removeChild(selectionPill);
  }
  selectionPill = null;
  document.removeEventListener('mousemove', onSelectionMouseMove, { capture: true });
  document.removeEventListener('click', onSelectionClick, { capture: true });
  document.removeEventListener('keydown', onSelectionKeyDown, { capture: true });
}

function onSelectionKeyDown(e) {
  if (!isSelectionMode) return;
  if ((e.ctrlKey || e.metaKey) && e.key === 'a') {
    e.preventDefault();
    e.stopPropagation();
    
    if (hoveredSelectionElement && hoveredSelectionElement.parentElement && hoveredSelectionElement.parentElement.tagName.toLowerCase() !== 'html') {
      // Expand to parent
      if (hoveredSelectionElement.dataset) {
        hoveredSelectionElement.style.outline = hoveredSelectionElement.dataset.originalOutline || '';
      }
      hoveredSelectionElement = hoveredSelectionElement.parentElement;
      if (hoveredSelectionElement.dataset) {
        hoveredSelectionElement.dataset.originalOutline = hoveredSelectionElement.style.outline;
        hoveredSelectionElement.style.outline = '3px dashed #3b82f6'; // Blue outline for expanded parent
        hoveredSelectionElement.style.outlineOffset = '2px';
      }
      if (selectionPill) {
        selectionPill.innerText = `Expanded to <${hoveredSelectionElement.tagName.toLowerCase()}>`;
      }
    } else {
      // Select full body
      hoveredSelectionElement = document.body;
      if (selectionPill) selectionPill.innerText = `Selected Full Page`;
    }
  } else if (e.key === 'Enter') {
    e.preventDefault();
    e.stopPropagation();
    finalizeSelection();
  } else if (e.key === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    // Cancel selection
    selectedElements.forEach(el => {
      if (el.dataset) el.style.outline = el.dataset.originalOutline || '';
    });
    if (hoveredSelectionElement && !selectedElements.includes(hoveredSelectionElement)) {
      hoveredSelectionElement.style.outline = hoveredSelectionElement.dataset.originalOutline || '';
    }
    stopSelectionMode();
  }
}

function onSelectionMouseMove(e) {
  if (!isSelectionMode) return;
  if (selectionPill) {
    selectionPill.style.left = e.clientX + 'px';
    selectionPill.style.top = e.clientY + 'px';
  }
  
  if (selectionPill) selectionPill.style.display = 'none';
  const el = document.elementFromPoint(e.clientX, e.clientY);
  if (selectionPill) selectionPill.style.display = 'block';
  
  // Skip if hovering over an already selected element
  if (selectedElements.includes(el)) return;
  
  if (hoveredSelectionElement !== el) {
    if (hoveredSelectionElement && hoveredSelectionElement.dataset && !selectedElements.includes(hoveredSelectionElement)) {
      hoveredSelectionElement.style.outline = hoveredSelectionElement.dataset.originalOutline || '';
    }
    hoveredSelectionElement = el;
    if (hoveredSelectionElement && hoveredSelectionElement.dataset) {
      hoveredSelectionElement.dataset.originalOutline = hoveredSelectionElement.style.outline;
      hoveredSelectionElement.style.outline = '2px dashed #e11d48';
      hoveredSelectionElement.style.outlineOffset = '2px';
    }
  }
}

function onSelectionClick(e) {
  if (!isSelectionMode) return;
  e.preventDefault();
  e.stopPropagation();
  
  const target = hoveredSelectionElement || e.target;
  
  if (e.shiftKey) {
    // Multi-select mode
    if (selectedElements.includes(target)) {
      // Deselect
      selectedElements = selectedElements.filter(el => el !== target);
      target.style.outline = target.dataset.originalOutline || '';
    } else {
      // Select
      selectedElements.push(target);
      target.style.outline = '3px solid #e11d48';
      selectionPill.innerText = `Selected (${selectedElements.length}) - Enter to Confirm`;
    }
    return; // Don't stop selection mode yet
  }
  
  // Single select mode (or finalizing multi-select if clicking without shift and already have elements)
  if (selectedElements.length > 0 && !selectedElements.includes(target)) {
    // Finalize existing multi-selection
    finalizeSelection();
  } else {
    // Just select this one target
    selectedElements = [target];
    finalizeSelection();
  }
}

function detectSiteContext(el) {
  // 1. Map Site Structure & Dimensions
  const winW = window.innerWidth;
  const winH = window.innerHeight;
  const docW = document.documentElement.scrollWidth;
  const docH = document.documentElement.scrollHeight;
  const isInfiniteScroll = docH > winH * 3; // Basic heuristic
  
  let rectInfo = '';
  if (el && el.getBoundingClientRect) {
    const r = el.getBoundingClientRect();
    rectInfo = `Element Rect: [x: ${Math.round(r.x)}, y: ${Math.round(r.y)}, w: ${Math.round(r.width)}, h: ${Math.round(r.height)}]. `;
    if (r.y < winH * 0.2) rectInfo += "Positioned near top (Header/Nav area). ";
    else if (r.y > docH - winH * 0.5) rectInfo += "Positioned near bottom (Footer area). ";
  }

  // 2. Programmatic Tech Stack Detection
  let stack = [];
  const htmlStr = document.documentElement.outerHTML;
  
  if (document.querySelector('script[id="__NEXT_DATA__"]')) stack.push('Next.js');
  else if (window.__NEXT_DATA__) stack.push('Next.js');
  
  if (htmlStr.includes('data-reactroot') || htmlStr.includes('_reactRootContainer')) stack.push('React');
  else if (window.__REACT_DEVTOOLS_GLOBAL_HOOK__) stack.push('React');
  
  if (document.querySelector('[ng-version]')) stack.push('Angular');
  if (window.__VUE__ || document.querySelector('[data-v-]')) stack.push('Vue');
  
  // Basic Tailwind detection (check if typical utility classes are present)
  if (document.querySelector('[class*="flex "], [class*="text-"], [class*="w-full"]')) {
    stack.push('TailwindCSS');
  }

  const stackStr = stack.length > 0 ? stack.join(', ') : 'Vanilla / Unknown Framework';

  return `--- SITE CONTEXT ---
Viewport: ${winW}x${winH} | Document: ${docW}x${docH} ${isInfiniteScroll ? '(Likely Infinite Scroll)' : ''}
${rectInfo}
Detected Tech Stack: ${stackStr}
--------------------`;
}

function finalizeSelection() {
  if (selectedElements.length === 0) {
    stopSelectionMode();
    return;
  }

  // Clear outlines
  selectedElements.forEach(el => {
    if (el && el.dataset) el.style.outline = el.dataset.originalOutline || '';
  });
  if (hoveredSelectionElement && !selectedElements.includes(hoveredSelectionElement)) {
    hoveredSelectionElement.style.outline = hoveredSelectionElement.dataset.originalOutline || '';
  }
  
  stopSelectionMode();
  
  // Start recording on the first element (or wrapping them all)
  startRecording(selectedElements[0]);
  
  // Capture structure and tech stack context
  window.globalStackContext = detectSiteContext(selectedElements[0]);

  // Create compressed snapshot for AI
  let compressedData = null;
  if (window.SemanticCompressor) {
    const compressor = new window.SemanticCompressor();
    compressedData = compressor.compress(selectedElements);
  }
  
  // Show UI
  if (!uiIframe) createIframe();
  uiIframe.style.display = 'block';
  uiVisible = true;
  
  // Send message
  if (uiIframe.contentWindow) {
    uiIframe.contentWindow.postMessage({ 
      type: 'SELECTION_MODE_COMPLETE', 
      target: getDescriptor(selectedElements[0]),
      multiple: selectedElements.length > 1,
      compressedTree: compressedData,
      stackContext: window.globalStackContext
    }, '*');
  }
}

function stopSelectionMode() {
  isSelectionMode = false;
  if (selectionPill) {
    selectionPill.remove();
    selectionPill = null;
  }
  document.removeEventListener('mousemove', onSelectionMouseMove, { capture: true });
  document.removeEventListener('click', onSelectionClick, { capture: true });
}

function createIframe() {
  uiIframe = document.createElement('iframe');
  uiIframe.id = 'copy-design-iframe';
  uiIframe.src = chrome.runtime.getURL('iframe-ui.html');
  
  Object.assign(uiIframe.style, {
    position: 'fixed',
    top: `${iframeY}px`,
    right: `${iframeX}px`,
    width: '280px',
    height: '380px',
    border: 'none',
    borderRadius: '16px', // Material 3 radius
    boxShadow: '0 8px 32px rgba(0, 0, 0, 0.15)',
    zIndex: '2147483647',
    display: 'none',
    backgroundColor: 'transparent',
    colorScheme: 'light dark' // Support OS level theming hints
  });

  document.body.appendChild(uiIframe);
}

chrome.runtime.onMessage.addListener((message) => {
  if (message.type === 'TOGGLE_UI') {
    if (!isSelectionMode && !uiVisible) {
      startSelectionMode();
    } else if (isSelectionMode) {
      stopSelectionMode();
    } else {
      toggleUI();
    }
  }
});

window.addEventListener('message', (event) => {
  if (uiIframe && event.source === uiIframe.contentWindow) {
    const msg = event.data;
    
    if (msg.type === 'CLOSE_UI') {
      toggleUI();
    } else if (msg.type === 'START_SELECTION') {
      if (uiIframe) uiIframe.style.display = 'none';
      uiVisible = false;
      startSelectionMode();
    } else if (msg.type === 'START_INSPECT') {
      startInspect();
    } else if (msg.type === 'STOP_INSPECT') {
      stopInspect();
    } else if (msg.type === 'START_MAGIC_WAND') {
      startMagicWand();
    } else if (msg.type === 'STOP_MAGIC_WAND') {
      stopMagicWand();
    } else if (msg.type === 'START_RECORDING') {
      startRecording();
    } else if (msg.type === 'STOP_RECORDING') {
      stopRecording();
    } else if (msg.type === 'RESET_RECORDING') {
      resetRecording();
      magicWandTarget = null;
      magicWandBaseState = null;
    } else if (msg.type === 'DRAG_START') {
      isDragging = true;
      const rect = uiIframe.getBoundingClientRect();
      
      iframeStartLeft = rect.left || 0;
      iframeStartTop = rect.top || 0;
      
      // Ensure we immediately anchor to left/top and release right/bottom
      uiIframe.style.left = `${iframeStartLeft}px`;
      uiIframe.style.top = `${iframeStartTop}px`;
      uiIframe.style.right = 'auto';
      uiIframe.style.bottom = 'auto';

      let overlay = document.getElementById('copy-design-drag-overlay');
      if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'copy-design-drag-overlay';
        Object.assign(overlay.style, {
          position: 'fixed', top: '0', left: '0', width: '100vw', height: '100vh',
          zIndex: '2147483646', cursor: 'grabbing', backgroundColor: 'transparent'
        });
        document.body.appendChild(overlay);
      }
    } else if (msg.type === 'DRAG_MOVE') {
      if (!isDragging || !uiIframe) return;
      iframeStartLeft += msg.dx;
      iframeStartTop += msg.dy;
      
      uiIframe.style.left = `${iframeStartLeft}px`;
      uiIframe.style.top = `${iframeStartTop}px`;
      uiIframe.style.right = 'auto';
    } else if (msg.type === 'COPY_TEXT') {
      navigator.clipboard.writeText(msg.text).catch(err => {
        const textarea = document.createElement('textarea');
        textarea.value = msg.text;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      });
    } else if (msg.type === 'DOWNLOAD_JSON') {
      const blob = new Blob([msg.data], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = msg.filename || 'anisee_capture.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } else if (msg.type === 'CAPTURE_FULL_PAGE') {
      if (window.SemanticCompressor) {
        const compressor = new window.SemanticCompressor();
        const compressedData = compressor.compress([document.documentElement]);
        const blob = new Blob([JSON.stringify(compressedData, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        const domain = window.location.hostname.replace(/[^a-z0-9]/gi, '_').toLowerCase();
        a.download = `anisee_fullsite_${domain}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }
    } else if (msg.type === 'DRAG_END') {
      isDragging = false;
      const overlay = document.getElementById('copy-design-drag-overlay');
      if (overlay) overlay.remove();
    }
  }
});

})();
