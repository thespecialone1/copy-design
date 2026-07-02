/* ============================================================================
 * Copy Design — Service Worker
 * Handles extension icon clicks and programmatic icon generation.
 * ========================================================================= */

chrome.action.onClicked.addListener(async (tab) => {
  if (tab.url.startsWith('chrome://') || tab.url.startsWith('chrome-extension://')) {
    return;
  }
  
  // Send message to content script to toggle the injected UI
  try {
    await chrome.tabs.sendMessage(tab.id, { type: 'TOGGLE_UI' });
  } catch (err) {
    // Content script might not be injected yet if the page was opened before extension installation
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['compression.js', 'content.js']
      });
      await chrome.tabs.sendMessage(tab.id, { type: 'TOGGLE_UI' });
    } catch (e) {
      console.error('Failed to inject or communicate with content script:', e);
    }
  }
});

/* ============================================================================
 * PROGRAMMATIC ICON GENERATION (No PNGs required)
 * ========================================================================= */

async function generateIcon() {
  if (!globalThis.OffscreenCanvas) return;

  const sizes = [16, 32, 48, 128];
  const imageDataDict = {};

  for (const size of sizes) {
    const canvas = new OffscreenCanvas(size, size);
    const ctx = canvas.getContext('2d');

    // Canvas cleared by default
    ctx.clearRect(0, 0, size, size);

    const pad = size * 0.15;
    const w = size - pad * 2;
    const h = size - pad * 2;

    // Background overlapping square (Dark Charcoal)
    ctx.fillStyle = '#202124';
    ctx.beginPath();
    ctx.roundRect(pad, pad * 1.5, w * 0.85, h * 0.85, size * 0.15);
    ctx.fill();

    // Foreground overlapping square (Blue/Primary)
    ctx.fillStyle = '#1A73E8';
    ctx.beginPath();
    ctx.roundRect(pad * 1.5, pad, w * 0.85, h * 0.85, size * 0.15);
    ctx.fill();

    // Eye motif (center cut-out)
    ctx.globalCompositeOperation = 'destination-out';
    const cx = pad * 1.5 + (w * 0.85) / 2;
    const cy = pad + (h * 0.85) / 2;
    
    ctx.beginPath();
    ctx.ellipse(cx, cy, size * 0.25, size * 0.15, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.08, 0, Math.PI * 2);
    ctx.fill();

    imageDataDict[size] = ctx.getImageData(0, 0, size, size);
  }

  try {
    await chrome.action.setIcon({ imageData: imageDataDict });
  } catch (err) {
    console.warn('Could not set programmatic icon:', err);
  }
}

// Generate icon when service worker installs/starts
generateIcon();
