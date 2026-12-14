/** Repite una tarea que falla por un corte momentáneo, esperando cada vez más. */
export async function retry<T>(task: () => Promise<T>, waits = [250, 1000]): Promise<T> {
  for (const wait of waits) {
    try {
      return await task();
    } catch {
      await new Promise((done) => setTimeout(done, wait));
    }
  }
  return task();
}
