/** onnxruntime-web ships types for its root entry only; the /wasm
 * subpath (CPU-only bundle used by the AI Upscaler) is declared here
 * with the small surface the tool uses. */
declare module 'onnxruntime-web/wasm' {
  export const env: { wasm: { numThreads: number; wasmPaths?: { wasm: string; mjs: string } } };
  export class Tensor {
    constructor(type: string, data: Float32Array, dims: number[]);
    data: Float32Array;
    dims: number[];
  }
  export const InferenceSession: {
    create: (
      data: ArrayBuffer,
      options: { executionProviders: string[] },
    ) => Promise<{
      run: (feeds: Record<string, Tensor>) => Promise<Record<string, Tensor>>;
      release?: () => Promise<void>;
    }>;
  };
}
