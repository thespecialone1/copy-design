(function() {
  const XHR = XMLHttpRequest.prototype;
  const open = XHR.open;
  const send = XHR.send;

  XHR.open = function(method, url) {
      this._method = method;
      this._url = url;
      return open.apply(this, arguments);
  };

  XHR.send = function(postData) {
      this.addEventListener('load', function() {
          window.postMessage({
              type: 'DOSTOEVSKY_NETWORK',
              event: 'XHR_LOAD',
              method: this._method,
              url: this._url,
              status: this.status
          }, '*');
      });
      window.postMessage({
          type: 'DOSTOEVSKY_NETWORK',
          event: 'XHR_START',
          method: this._method,
          url: this._url
      }, '*');
      return send.apply(this, arguments);
  };

  const originalFetch = window.fetch;
  window.fetch = async function() {
      let url = '';
      let method = 'GET';
      if (typeof arguments[0] === 'string') url = arguments[0];
      else if (arguments[0] instanceof Request) {
        url = arguments[0].url;
        method = arguments[0].method;
      }
      
      if (arguments[1] && arguments[1].method) {
        method = arguments[1].method;
      }

      window.postMessage({
          type: 'DOSTOEVSKY_NETWORK',
          event: 'FETCH_START',
          method: method,
          url: url
      }, '*');

      try {
          const response = await originalFetch.apply(this, arguments);
          window.postMessage({
              type: 'DOSTOEVSKY_NETWORK',
              event: 'FETCH_LOAD',
              method: method,
              url: url,
              status: response.status
          }, '*');
          return response;
      } catch (e) {
          window.postMessage({
              type: 'DOSTOEVSKY_NETWORK',
              event: 'FETCH_ERROR',
              method: method,
              url: url,
              error: e.message
          }, '*');
          throw e;
      }
  };
})();
