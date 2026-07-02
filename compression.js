/**
 * Semantic Compression Engine
 * Distills DOM structures and computed styles into a highly compressed JSON format optimized for LLM token limits.
(function() {
  if (window.SemanticCompressor) return;

  class SemanticCompressor {
  constructor() {
    this.criticalStyles = [
      'display', 'position', 'flexDirection', 'justifyContent', 'alignItems',
      'padding', 'margin', 'width', 'height', 'backgroundColor', 'color',
      'fontFamily', 'fontSize', 'fontWeight', 'borderRadius', 'border',
      'boxShadow', 'opacity'
    ];
    this.styleDict = {};
    this.styleCounter = 0;
  }

  compress(elements) {
    if (!Array.isArray(elements)) {
      elements = [elements];
    }
    const tree = elements.map(el => this._compressNode(el));
    return {
      version: "1.0",
      type: "Anisee Semantic Compression",
      styles: this.styleDict,
      tree: tree
    };
  }

  _extractStyles(el) {
    if (!(el instanceof HTMLElement || el instanceof SVGElement)) return null;
    const computed = window.getComputedStyle(el);
    const styles = {};
    let hasSignificantStyle = false;

    for (const prop of this.criticalStyles) {
      const val = computed[prop];
      if (!val || val === 'none' || val === 'auto' || val === '0px' || val === 'rgba(0, 0, 0, 0)' || val === 'normal') continue;
      if (prop === 'display' && (val === 'block' || val === 'inline')) continue;
      if (prop === 'position' && val === 'static') continue;
      styles[prop] = val;
      hasSignificantStyle = true;
    }

    if (!hasSignificantStyle) return null;
    const styleHash = JSON.stringify(styles);
    for (const [id, dictStyle] of Object.entries(this.styleDict)) {
      if (JSON.stringify(dictStyle) === styleHash) return id;
    }

    const newId = `s${this.styleCounter++}`;
    this.styleDict[newId] = styles;
    return newId;
  }

  _compressNode(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent.trim();
      return text ? text : null;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return null;

    const tag = node.tagName.toLowerCase();
    if (['script', 'style', 'noscript', 'meta', 'link'].includes(tag)) return null;
    
    const computed = window.getComputedStyle(node);
    if (computed.display === 'none' || computed.visibility === 'hidden') return null;

    const compressed = { tag };
    if (node.id) compressed.id = node.id;
    if (tag === 'img' && node.src) compressed.src = node.src;
    if (tag === 'a' && node.href) compressed.href = node.href;
    if (tag === 'input' && node.type) compressed.type = node.type;
    if (tag === 'input' && node.placeholder) compressed.placeholder = node.placeholder;
    if (tag === 'svg') compressed.svg = true;

    const role = node.getAttribute('role');
    if (role) compressed.role = role;

    const styleId = this._extractStyles(node);
    if (styleId) compressed.s = styleId;

    const children = [];
    for (const child of node.childNodes) {
      const childData = this._compressNode(child);
      if (childData) children.push(childData);
    }

    if (children.length > 0) {
      compressed.c = children.length === 1 && typeof children[0] === 'string' 
        ? children[0] 
        : children;
    }
    return compressed;
  }
}
window.SemanticCompressor = SemanticCompressor;
})();
