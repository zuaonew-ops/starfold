// JSX transform v pluginu míří sem: elementy vytváří hostitelův runtime.
const runtime = window.__dirwiseHost.jsxRuntime;

export const Fragment = runtime.Fragment;
export const jsx = runtime.jsx;
export const jsxs = runtime.jsxs;
export const jsxDEV = runtime.jsx;
export default runtime;
