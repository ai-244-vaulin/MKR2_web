import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';
import { setStoredDemoRole } from '../shared/config/demoRoleStorage';

// У jsdom під Node 24 AbortSignal не має внутрішнього бренду нативного undici Request
const OriginalRequest = globalThis.Request;

class JsdomCompatibleRequest extends OriginalRequest {
  constructor(input: RequestInfo | URL, init?: RequestInit) {
    if (init && 'signal' in init) {
      const { signal: _jsdomSignal, ...restInit } = init;
      void _jsdomSignal;
      super(input, restInit);
      return;
    }
    super(input, init);
  }
}

globalThis.Request = JsdomCompatibleRequest;
window.Request = JsdomCompatibleRequest;

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  setStoredDemoRole('viewer');
});
