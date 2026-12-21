import { WebWorkerRpcClient } from '@lvce-editor/rpc'
import { commandMap } from './parts/CommandMap/CommandMap.ts'

export { commandMap } from './parts/CommandMap/CommandMap.ts'

const globalScope = globalThis as typeof globalThis & { rpc?: unknown }

const main = async (): Promise<void> => {
  if (!globalScope.rpc) {
    globalScope.rpc = await WebWorkerRpcClient.create({ commandMap })
  }
}

main()
