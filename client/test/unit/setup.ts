interface LocalStorageMock {
  getItem: (key: string) => string | undefined;
  setItem: (key: string, value?: {toString: () => string}) => string;
  clear: () => void;
}

let storage: Record<string, string> = {};

const localStorageMock: LocalStorageMock = {
  getItem: (key) => storage[key],
  setItem: (key, value) => (storage[key] = typeof value !== 'undefined' ? value.toString() : ''),
  clear: () => (storage = {})
};
Object.defineProperty(globalThis, 'localStorage', {value: localStorageMock, configurable: true});
